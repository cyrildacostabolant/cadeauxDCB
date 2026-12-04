import React, {useEffect, useMemo, useRef, useState} from 'react';
import {
  Check,
  Gift,
  ImagePlus,
  Pencil,
  Plus,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import {useGiftData} from '../context/GiftDataProvider';
import {getSourcesForChild, type WishItemRecord} from '../types/gift';
import {
  centsToInputString,
  formatDateFR,
  formatEuros,
  parseEurosToCents,
  todayISO,
} from '../utils/format';

interface WishItemsTableProps {
  eventId: string;
  childId: string;
  childName: string;
  wishes: WishItemRecord[];
  totalReceivedCents: number;
  totalWishedCents: number;
}

export const WishItemsTable: React.FC<WishItemsTableProps> = ({
  eventId,
  childId,
  childName,
  wishes,
  totalReceivedCents,
  totalWishedCents,
}) => {
  const {addWishItem, updateWishItem, deleteWishItem, uploadWishImage} =
    useGiftData();
  const sources = useMemo(() => getSourcesForChild(childName), [childName]);

  const [newDate, setNewDate] = useState(todayISO);
  const [newTitle, setNewTitle] = useState('');
  const [newPrice, setNewPrice] = useState('');
  const [newPaidBy, setNewPaidBy] = useState('');
  const [pendingImageFile, setPendingImageFile] = useState<File | null>(null);
  const [pendingPreviewUrl, setPendingPreviewUrl] = useState<string | null>(
    null,
  );
  const [isDraggingAddZone, setIsDraggingAddZone] = useState(false);
  const [adding, setAdding] = useState(false);
  const [formError, setFormError] = useState('');

  const [editingId, setEditingId] = useState<string | null>(null);
  const [editDate, setEditDate] = useState('');
  const [editTitle, setEditTitle] = useState('');
  const [editPrice, setEditPrice] = useState('');
  const [editPaidPrice, setEditPaidPrice] = useState('');

  const [dragRowId, setDragRowId] = useState<string | null>(null);
  const [uploadingRowId, setUploadingRowId] = useState<string | null>(null);
  const [lightboxWish, setLightboxWish] = useState<WishItemRecord | null>(null);

  const addFileInputRef = useRef<HTMLInputElement | null>(null);
  const rowFileInputRef = useRef<HTMLInputElement | null>(null);
  const activeRowUploadTarget = useRef<string | null>(null);

  useEffect(() => {
    if (!pendingImageFile) {
      setPendingPreviewUrl(null);
      return;
    }
    const url = URL.createObjectURL(pendingImageFile);
    setPendingPreviewUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [pendingImageFile]);

  useEffect(() => {
    if (!lightboxWish) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setLightboxWish(null);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [lightboxWish]);

  const handleSelectPendingFile = (file?: File) => {
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      setFormError(
        'Veuillez déposer uniquement un fichier image (PNG, JPG, WebP).',
      );
      return;
    }
    setFormError('');
    setPendingImageFile(file);
  };

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTitle.trim()) {
      setFormError("Indiquez l'objet ou le cadeau souhaité.");
      return;
    }
    const cents = parseEurosToCents(newPrice);
    if (cents <= 0) {
      setFormError('Saisissez un prix estimé supérieur à 0 €.');
      return;
    }

    setAdding(true);
    setFormError('');
    try {
      let imageStorageId: string | undefined;
      if (pendingImageFile) {
        imageStorageId = await uploadWishImage(pendingImageFile);
      }
      await addWishItem({
        eventId,
        childId,
        date: newDate || todayISO(),
        title: newTitle,
        estimatedPriceCents: cents,
        paidBy: newPaidBy || undefined,
        paidPriceCents: newPaidBy ? cents : undefined,
        imageStorageId,
      });
      setNewTitle('');
      setNewPrice('');
      setNewPaidBy('');
      setPendingImageFile(null);
    } catch (err) {
      setFormError(
        err instanceof Error ? err.message : "Erreur lors de l'ajout.",
      );
    } finally {
      setAdding(false);
    }
  };

  const handleRowImageUpload = async (wishId: string, file?: File) => {
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      setFormError('Veuillez déposer uniquement un fichier image.');
      return;
    }
    setUploadingRowId(wishId);
    setFormError('');
    try {
      const storageId = await uploadWishImage(file);
      await updateWishItem({id: wishId, imageStorageId: storageId});
    } catch (err) {
      setFormError(
        err instanceof Error
          ? err.message
          : "Impossible d'envoyer cette image.",
      );
    } finally {
      setUploadingRowId(null);
    }
  };

  const startEdit = (wish: WishItemRecord) => {
    setEditingId(wish._id);
    setEditDate(wish.date);
    setEditTitle(wish.title);
    setEditPrice(centsToInputString(wish.estimatedPriceCents));
    setEditPaidPrice(
      centsToInputString(wish.paidPriceCents ?? wish.estimatedPriceCents),
    );
  };

  const saveEdit = async (wish: WishItemRecord) => {
    if (!editTitle.trim()) return;
    const estCents = parseEurosToCents(editPrice);
    const paidCents = parseEurosToCents(editPaidPrice);
    await updateWishItem({
      id: wish._id,
      date: editDate || todayISO(),
      title: editTitle,
      estimatedPriceCents: estCents,
      paidPriceCents: wish.paidBy ? paidCents : undefined,
    });
    setEditingId(null);
  };

  const handlePaidByChange = async (wish: WishItemRecord, value: string) => {
    if (!value) {
      await updateWishItem({id: wish._id, clearPaidBy: true});
      return;
    }
    await updateWishItem({
      id: wish._id,
      paidBy: value,
      paidPriceCents: wish.paidPriceCents ?? wish.estimatedPriceCents,
    });
  };

  const totalAdvancedCents = wishes.reduce(
    (sum, w) =>
      w.paidBy ? sum + (w.paidPriceCents ?? w.estimatedPriceCents) : sum,
    0,
  );
  const remainingCents = totalReceivedCents - totalWishedCents;

  return (
    <div className="rounded-xl bg-white border border-[#E5E0D5] overflow-hidden">
      <div className="px-4 sm:px-5 py-3.5 sm:py-4 border-b border-[#E5E0D5] flex items-center justify-between gap-4">
        <div className="flex items-center gap-2.5">
          <Gift className="w-4.5 h-4.5 text-[#9F1239] shrink-0" />
          <h3 className="font-display text-base sm:text-lg font-semibold text-[#14332B]">
            Cadeaux souhaités &amp; Achats avancés
          </h3>
        </div>
        <span className="text-xs text-[#5C6660] tabular-nums">
          {wishes.length} {wishes.length > 1 ? 'cadeaux' : 'cadeau'}
        </span>
      </div>

      {/* Hidden file input for existing rows */}
      <input
        ref={rowFileInputRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={(e) => {
          const targetId = activeRowUploadTarget.current;
          const file = e.target.files?.[0];
          e.target.value = '';
          if (targetId && file) {
            void handleRowImageUpload(targetId, file);
          }
        }}
      />

      {/* Quick-add form with Drag & Drop / Local image upload + Avancé par */}
      <form
        onSubmit={handleAdd}
        className="p-4 bg-[#FAF9F6] border-b border-[#E5E0D5] space-y-3"
      >
        <div className="grid grid-cols-2 lg:grid-cols-12 gap-2.5 sm:gap-3 items-end">
          {/* Image dropzone */}
          <div className="col-span-2 lg:col-span-2">
            <span className="block text-xs font-medium text-[#4A554F] mb-1">
              Photo (optionnel)
            </span>
            <input
              ref={addFileInputRef}
              type="file"
              accept="image/*"
              className="hidden"
              onChange={(e) => {
                handleSelectPendingFile(e.target.files?.[0]);
                e.target.value = '';
              }}
            />
            {pendingPreviewUrl ? (
              <div className="h-[42px] lg:h-[38px] rounded-lg border border-[#14332B]/40 bg-white px-2 flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  <img
                    src={pendingPreviewUrl}
                    alt="Aperçu"
                    className="w-7 h-7 rounded object-cover shrink-0"
                  />
                  <span className="text-xs text-[#18221E] truncate">
                    {pendingImageFile?.name}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => setPendingImageFile(null)}
                  title="Retirer l'image"
                  className="p-1.5 rounded text-[#5C6660] hover:text-[#B91C1C] cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            ) : (
              <div
                role="button"
                tabIndex={0}
                onClick={() => addFileInputRef.current?.click()}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    addFileInputRef.current?.click();
                  }
                }}
                onDragOver={(e) => {
                  e.preventDefault();
                  setIsDraggingAddZone(true);
                }}
                onDragLeave={() => setIsDraggingAddZone(false)}
                onDrop={(e) => {
                  e.preventDefault();
                  setIsDraggingAddZone(false);
                  handleSelectPendingFile(e.dataTransfer.files?.[0]);
                }}
                className={`h-[42px] lg:h-[38px] rounded-lg border border-dashed px-2.5 flex items-center justify-center gap-1.5 text-xs font-medium transition-colors cursor-pointer ${
                  isDraggingAddZone
                    ? 'border-[#9F1239] bg-[#9F1239]/5 text-[#9F1239]'
                    : 'border-[#C8C0B0] bg-white text-[#4A554F] hover:border-[#14332B] hover:text-[#14332B]'
                }`}
              >
                <Upload className="w-3.5 h-3.5 shrink-0" />
                <span className="truncate">Importer / Glisser image</span>
              </div>
            )}
          </div>

          <div className="col-span-1 lg:col-span-2">
            <label
              htmlFor={`wish-date-${childId}`}
              className="block text-xs font-medium text-[#4A554F] mb-1"
            >
              Date
            </label>
            <input
              id={`wish-date-${childId}`}
              type="date"
              value={newDate}
              onChange={(e) => setNewDate(e.target.value)}
              className="w-full rounded-lg border border-[#D8D2C5] bg-white px-3 py-2.5 lg:py-2 text-sm text-[#18221E] tabular-nums focus:outline-none focus:border-[#14332B]"
            />
          </div>

          <div className="col-span-1 lg:col-span-2 lg:order-4">
            <label
              htmlFor={`wish-price-${childId}`}
              className="block text-xs font-medium text-[#4A554F] mb-1"
            >
              Prix (€)
            </label>
            <input
              id={`wish-price-${childId}`}
              type="text"
              inputMode="decimal"
              value={newPrice}
              onChange={(e) => {
                setNewPrice(e.target.value);
                if (formError) setFormError('');
              }}
              placeholder="90,00"
              className="w-full rounded-lg border border-[#D8D2C5] bg-white px-3 py-2.5 lg:py-2 text-sm text-right font-mono tabular-nums text-[#18221E] focus:outline-none focus:border-[#14332B]"
            />
          </div>

          <div className="col-span-2 lg:col-span-3 lg:order-3">
            <label
              htmlFor={`wish-title-${childId}`}
              className="block text-xs font-medium text-[#4A554F] mb-1"
            >
              Objet / Cadeau souhaité
            </label>
            <input
              id={`wish-title-${childId}`}
              type="text"
              value={newTitle}
              onChange={(e) => {
                setNewTitle(e.target.value);
                if (formError) setFormError('');
              }}
              placeholder="Ex : Lego Technic, Vélo..."
              className="w-full rounded-lg border border-[#D8D2C5] bg-white px-3 py-2.5 lg:py-2 text-sm text-[#18221E] focus:outline-none focus:border-[#14332B]"
            />
          </div>

          <div className="col-span-2 lg:col-span-2 lg:order-5">
            <label
              htmlFor={`wish-paidby-${childId}`}
              className="block text-xs font-medium text-[#4A554F] mb-1"
            >
              Avancé par
            </label>
            <select
              id={`wish-paidby-${childId}`}
              value={newPaidBy}
              onChange={(e) => setNewPaidBy(e.target.value)}
              className="w-full rounded-lg border border-[#D8D2C5] bg-white px-2.5 py-2.5 lg:py-2 text-sm text-[#18221E] focus:outline-none focus:border-[#14332B]"
            >
              <option value="">À acheter</option>
              {sources.map((source) => (
                <option key={source} value={source}>
                  {source}
                </option>
              ))}
            </select>
          </div>

          <div className="col-span-2 lg:col-span-1 lg:order-6">
            <button
              type="submit"
              disabled={adding}
              className="w-full min-h-[42px] lg:min-h-0 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg bg-[#9F1239] text-white text-sm font-medium hover:bg-[#881337] disabled:opacity-60 transition-colors whitespace-nowrap cursor-pointer"
              title="Ajouter le cadeau"
            >
              <Plus className="w-4 h-4 shrink-0" />
              <span className="lg:hidden">Ajouter le cadeau</span>
            </button>
          </div>
        </div>
        {formError && (
          <p className="text-xs font-medium text-[#B91C1C]">{formError}</p>
        )}
      </form>

      {/* Mobile card list */}
      <div className="md:hidden">
        {wishes.length === 0 ? (
          <p className="py-6 px-4 text-center text-sm text-[#5C6660]">
            Aucun cadeau souhaité pour le moment. Ajoutez une idée avec son prix
            estimé et indiquez qui avance l’achat une fois commandé.
          </p>
        ) : (
          <>
            <div className="divide-y divide-[#EFECE4]">
              {wishes.map((wish) => {
                const isEditing = editingId === wish._id;
                const isUploadingHere = uploadingRowId === wish._id;
                const effectivePaidCents =
                  wish.paidPriceCents ?? wish.estimatedPriceCents;

                return (
                  <div
                    key={wish._id}
                    className={`p-4 space-y-3 ${wish.paidBy ? 'bg-[#FAF9F6]/60' : ''}`}
                  >
                    <div className="flex items-start gap-3">
                      <div className="w-14 h-14 rounded-lg overflow-hidden border border-[#E5E0D5] bg-[#FAF9F6] flex items-center justify-center shrink-0">
                        {isUploadingHere ? (
                          <span className="text-[10px] font-medium text-[#5C6660]">
                            Envoi...
                          </span>
                        ) : wish.imageUrl ? (
                          <button
                            type="button"
                            onClick={() => setLightboxWish(wish)}
                            title="Agrandir ou modifier l'image"
                            className="w-full h-full block cursor-pointer"
                          >
                            <img
                              src={wish.imageUrl}
                              alt={wish.title}
                              referrerPolicy="no-referrer"
                              className="w-full h-full object-cover"
                            />
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() => {
                              activeRowUploadTarget.current = wish._id;
                              rowFileInputRef.current?.click();
                            }}
                            aria-label={`Ajouter une image pour ${wish.title}`}
                            className="w-full h-full flex items-center justify-center text-[#747E78] hover:text-[#14332B] cursor-pointer"
                          >
                            <ImagePlus className="w-5 h-5" />
                          </button>
                        )}
                      </div>

                      <div className="flex-1 min-w-0">
                        {isEditing ? (
                          <div className="space-y-2">
                            <input
                              type="text"
                              value={editTitle}
                              onChange={(e) => setEditTitle(e.target.value)}
                              className="w-full rounded-lg border border-[#D8D2C5] px-2.5 py-2 text-sm"
                              placeholder="Objet souhaité"
                            />
                            <div className="grid grid-cols-2 gap-2">
                              <input
                                type="date"
                                value={editDate}
                                onChange={(e) => setEditDate(e.target.value)}
                                className="w-full rounded-lg border border-[#D8D2C5] px-2.5 py-2 text-xs tabular-nums"
                              />
                              <input
                                type="text"
                                inputMode="decimal"
                                value={editPrice}
                                onChange={(e) => setEditPrice(e.target.value)}
                                className="w-full text-right rounded-lg border border-[#D8D2C5] px-2.5 py-2 text-sm font-mono tabular-nums"
                                placeholder="Estimé"
                              />
                            </div>
                            {wish.paidBy && (
                              <div>
                                <label className="block text-[11px] font-medium text-[#5C6660] mb-1">
                                  Montant payé (€)
                                </label>
                                <input
                                  type="text"
                                  inputMode="decimal"
                                  value={editPaidPrice}
                                  onChange={(e) =>
                                    setEditPaidPrice(e.target.value)
                                  }
                                  className="w-full text-right rounded-lg border border-[#D8D2C5] px-2.5 py-2 text-sm font-mono tabular-nums"
                                />
                              </div>
                            )}
                          </div>
                        ) : (
                          <>
                            <div className="flex items-start justify-between gap-2">
                              <span className="font-semibold text-sm text-[#18221E] leading-snug">
                                {wish.title}
                              </span>
                              <span className="font-mono font-semibold text-sm tabular-nums text-[#18221E] shrink-0">
                                {formatEuros(wish.estimatedPriceCents)}
                              </span>
                            </div>
                            <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-[#5C6660] tabular-nums">
                              <span>{formatDateFR(wish.date)}</span>
                              {wish.paidBy && (
                                <span className="text-[#14332B] font-medium font-mono">
                                  · Payé {formatEuros(effectivePaidCents)}
                                </span>
                              )}
                            </div>
                          </>
                        )}
                      </div>
                    </div>

                    {isEditing ? (
                      <div className="grid grid-cols-2 gap-2">
                        <button
                          type="button"
                          onClick={() => saveEdit(wish)}
                          className="min-h-[40px] inline-flex items-center justify-center gap-1.5 rounded-lg bg-[#14532D] text-white text-xs font-medium cursor-pointer"
                        >
                          <Check className="w-3.5 h-3.5" />
                          Valider
                        </button>
                        <button
                          type="button"
                          onClick={() => setEditingId(null)}
                          className="min-h-[40px] inline-flex items-center justify-center gap-1.5 rounded-lg border border-[#E5E0D5] text-xs font-medium text-[#35403A] cursor-pointer"
                        >
                          <X className="w-3.5 h-3.5" />
                          Annuler
                        </button>
                      </div>
                    ) : (
                      <div className="flex items-center gap-2">
                        <select
                          aria-label={`Avancé par pour ${wish.title}`}
                          value={wish.paidBy ?? ''}
                          onChange={(e) =>
                            void handlePaidByChange(wish, e.target.value)
                          }
                          className={`flex-1 min-h-[40px] rounded-lg border px-2.5 py-2 text-xs font-medium transition-colors cursor-pointer focus:outline-none focus:border-[#14332B] ${
                            wish.paidBy
                              ? 'bg-[#14532D]/10 border-[#14532D]/25 text-[#14532D]'
                              : 'bg-white border-[#D8D2C5] text-[#4A554F]'
                          }`}
                        >
                          <option value="">À acheter</option>
                          {sources.map((source) => (
                            <option key={source} value={source}>
                              Avancé : {source}
                            </option>
                          ))}
                        </select>
                        <button
                          type="button"
                          onClick={() => startEdit(wish)}
                          aria-label={`Modifier ${wish.title}`}
                          className="min-w-[40px] min-h-[40px] inline-flex items-center justify-center rounded-lg border border-[#E5E0D5] text-[#5C6660] hover:bg-[#F3EFE7] cursor-pointer"
                        >
                          <Pencil className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => deleteWishItem(wish._id)}
                          aria-label={`Supprimer ${wish.title}`}
                          className="min-w-[40px] min-h-[40px] inline-flex items-center justify-center rounded-lg border border-[#E5E0D5] text-[#5C6660] hover:bg-[#FEF2F2] hover:text-[#B91C1C] cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
            <div className="bg-[#FAF9F6] border-t border-[#E5E0D5] px-4 py-3 space-y-1 text-xs font-semibold">
              <div className="flex items-center justify-between">
                <span className="text-[#35403A]">Total estimé</span>
                <span className="font-mono tabular-nums text-[#18221E]">
                  {formatEuros(totalWishedCents)}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-[#35403A]">Total avancé</span>
                <span className="font-mono tabular-nums text-[#14332B]">
                  {formatEuros(totalAdvancedCents)}
                </span>
              </div>
              <div className="flex items-center justify-between pt-1 border-t border-[#EFECE4]">
                <span className="text-[#35403A]">
                  {remainingCents >= 0 ? 'Budget restant' : 'Dépassement'}
                </span>
                <span
                  className={`font-mono tabular-nums ${
                    remainingCents >= 0 ? 'text-[#14532D]' : 'text-[#B91C1C]'
                  }`}
                >
                  {formatEuros(Math.abs(remainingCents))}
                </span>
              </div>
            </div>
          </>
        )}
      </div>

      {/* Desktop Table */}
      <div className="hidden md:block overflow-x-auto">
        <table className="w-full text-left border-collapse">
          <thead>
            <tr className="bg-[#F3EFE7] border-b border-[#E5E0D5] text-xs font-semibold text-[#4A554F]">
              <th className="py-2.5 px-4 sm:px-5 w-20">Image</th>
              <th className="py-2.5 px-3 w-28">Date</th>
              <th className="py-2.5 px-3">Objet souhaité</th>
              <th className="py-2.5 px-3 text-right w-28">Prix estimé</th>
              <th className="py-2.5 px-3 w-48">Avancé par / Statut</th>
              <th className="py-2.5 px-3 text-right w-28">Montant payé</th>
              <th className="py-2.5 px-4 sm:px-5 text-right w-24">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#EFECE4] text-sm">
            {wishes.length === 0 ? (
              <tr>
                <td
                  colSpan={7}
                  className="py-7 px-5 text-center text-sm text-[#5C6660]"
                >
                  Aucun cadeau souhaité pour le moment. Ajoutez une idée avec
                  son prix estimé et indiquez qui avance l’achat une fois
                  commandé.
                </td>
              </tr>
            ) : (
              wishes.map((wish) => {
                const isEditing = editingId === wish._id;
                const isDraggingHere = dragRowId === wish._id;
                const isUploadingHere = uploadingRowId === wish._id;
                const effectivePaidCents =
                  wish.paidPriceCents ?? wish.estimatedPriceCents;

                return (
                  <tr
                    key={wish._id}
                    className={`hover:bg-[#FAF9F6] transition-colors ${
                      wish.paidBy ? 'bg-[#FAF9F6]/60' : ''
                    }`}
                  >
                    {/* Image cell with direct drag-and-drop & click upload/lightbox */}
                    <td className="py-2.5 px-4 sm:px-5">
                      <div
                        onDragOver={(e) => {
                          e.preventDefault();
                          setDragRowId(wish._id);
                        }}
                        onDragLeave={() => setDragRowId(null)}
                        onDrop={(e) => {
                          e.preventDefault();
                          setDragRowId(null);
                          void handleRowImageUpload(
                            wish._id,
                            e.dataTransfer.files?.[0],
                          );
                        }}
                        className={`relative w-12 h-12 rounded-lg overflow-hidden border transition-colors flex items-center justify-center ${
                          isDraggingHere
                            ? 'border-[#9F1239] bg-[#9F1239]/10'
                            : 'border-[#E5E0D5] bg-[#FAF9F6]'
                        }`}
                      >
                        {isUploadingHere ? (
                          <span className="text-[10px] font-medium text-[#5C6660]">
                            Envoi...
                          </span>
                        ) : wish.imageUrl ? (
                          <button
                            type="button"
                            onClick={() => setLightboxWish(wish)}
                            title="Agrandir ou modifier l'image"
                            className="w-full h-full block cursor-pointer"
                          >
                            <img
                              src={wish.imageUrl}
                              alt={wish.title}
                              referrerPolicy="no-referrer"
                              className="w-full h-full object-cover"
                            />
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() => {
                              activeRowUploadTarget.current = wish._id;
                              rowFileInputRef.current?.click();
                            }}
                            title="Importer ou glisser une image"
                            aria-label={`Ajouter une image pour ${wish.title}`}
                            className="w-full h-full flex items-center justify-center text-[#747E78] hover:text-[#14332B] cursor-pointer"
                          >
                            <ImagePlus className="w-4.5 h-4.5" />
                          </button>
                        )}
                      </div>
                    </td>

                    <td className="py-2.5 px-3 tabular-nums text-[#35403A] whitespace-nowrap">
                      {isEditing ? (
                        <input
                          type="date"
                          value={editDate}
                          onChange={(e) => setEditDate(e.target.value)}
                          className="rounded border border-[#D8D2C5] px-2 py-1 text-xs tabular-nums"
                        />
                      ) : (
                        formatDateFR(wish.date)
                      )}
                    </td>

                    <td className="py-2.5 px-3 font-medium text-[#18221E]">
                      {isEditing ? (
                        <input
                          type="text"
                          value={editTitle}
                          onChange={(e) => setEditTitle(e.target.value)}
                          className="w-full rounded border border-[#D8D2C5] px-2.5 py-1 text-sm"
                        />
                      ) : (
                        <span>{wish.title}</span>
                      )}
                    </td>

                    <td className="py-2.5 px-3 text-right font-mono tabular-nums text-[#4A554F] whitespace-nowrap">
                      {isEditing ? (
                        <input
                          type="text"
                          inputMode="decimal"
                          value={editPrice}
                          onChange={(e) => setEditPrice(e.target.value)}
                          className="w-24 text-right rounded border border-[#D8D2C5] px-2 py-1 text-sm font-mono tabular-nums"
                        />
                      ) : (
                        formatEuros(wish.estimatedPriceCents)
                      )}
                    </td>

                    <td className="py-2.5 px-3 whitespace-nowrap">
                      <select
                        aria-label={`Avancé par pour ${wish.title}`}
                        value={wish.paidBy ?? ''}
                        onChange={(e) =>
                          void handlePaidByChange(wish, e.target.value)
                        }
                        className={`w-full rounded-lg border px-2.5 py-1.5 text-xs font-medium transition-colors cursor-pointer focus:outline-none focus:border-[#14332B] ${
                          wish.paidBy
                            ? 'bg-[#14532D]/10 border-[#14532D]/25 text-[#14532D]'
                            : 'bg-white border-[#D8D2C5] text-[#4A554F]'
                        }`}
                      >
                        <option value="">À acheter</option>
                        {sources.map((source) => (
                          <option key={source} value={source}>
                            Avancé : {source}
                          </option>
                        ))}
                      </select>
                    </td>

                    <td className="py-2.5 px-3 text-right font-mono tabular-nums font-medium whitespace-nowrap">
                      {isEditing && wish.paidBy ? (
                        <input
                          type="text"
                          inputMode="decimal"
                          value={editPaidPrice}
                          onChange={(e) => setEditPaidPrice(e.target.value)}
                          className="w-24 text-right rounded border border-[#D8D2C5] px-2 py-1 text-sm font-mono tabular-nums"
                        />
                      ) : wish.paidBy ? (
                        <span className="text-[#14332B]">
                          {formatEuros(effectivePaidCents)}
                        </span>
                      ) : (
                        <span className="text-[#9CA3AF]">—</span>
                      )}
                    </td>

                    <td className="py-2.5 px-4 sm:px-5 text-right whitespace-nowrap">
                      {isEditing ? (
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => saveEdit(wish)}
                            title="Valider"
                            className="p-1.5 rounded text-[#14532D] hover:bg-[#14532D]/10 cursor-pointer"
                          >
                            <Check className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setEditingId(null)}
                            title="Annuler"
                            className="p-1.5 rounded text-[#5C6660] hover:bg-[#F3EFE7] cursor-pointer"
                          >
                            <X className="w-4 h-4" />
                          </button>
                        </div>
                      ) : (
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => startEdit(wish)}
                            title="Modifier"
                            aria-label={`Modifier ${wish.title}`}
                            className="p-1.5 rounded text-[#5C6660] hover:bg-[#F3EFE7] hover:text-[#14332B] cursor-pointer"
                          >
                            <Pencil className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => deleteWishItem(wish._id)}
                            title="Supprimer"
                            aria-label={`Supprimer ${wish.title}`}
                            className="p-1.5 rounded text-[#5C6660] hover:bg-[#FEF2F2] hover:text-[#B91C1C] cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      )}
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
          {wishes.length > 0 && (
            <tfoot>
              <tr className="bg-[#FAF9F6] border-t border-[#E5E0D5] text-sm font-semibold">
                <td colSpan={3} className="py-3 px-4 sm:px-5 text-[#35403A]">
                  Totaux
                </td>
                <td className="py-3 px-3 text-right font-mono tabular-nums text-[#18221E]">
                  {formatEuros(totalWishedCents)}
                </td>
                <td
                  className={`py-3 px-3 text-xs font-mono tabular-nums ${
                    remainingCents >= 0 ? 'text-[#14532D]' : 'text-[#B91C1C]'
                  }`}
                >
                  {remainingCents >= 0
                    ? `Reste : ${formatEuros(remainingCents)}`
                    : `Dépassement : ${formatEuros(Math.abs(remainingCents))}`}
                </td>
                <td className="py-3 px-3 text-right font-mono tabular-nums text-[#14332B]">
                  {formatEuros(totalAdvancedCents)}
                </td>
                <td />
              </tr>
            </tfoot>
          )}
        </table>
      </div>

      {/* Lightbox Modal for gift photo */}
      {lightboxWish && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-4"
          onClick={() => setLightboxWish(null)}
          role="dialog"
          aria-modal="true"
          aria-label={`Photo de ${lightboxWish.title}`}
        >
          <div
            className="w-full max-w-lg rounded-xl bg-white border border-[#E5E0D5] overflow-hidden shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-5 py-3.5 border-b border-[#E5E0D5] flex items-center justify-between gap-4">
              <div>
                <h4 className="font-display text-base font-semibold text-[#14332B]">
                  {lightboxWish.title}
                </h4>
                <p className="text-xs text-[#5C6660] tabular-nums">
                  {formatEuros(lightboxWish.estimatedPriceCents)}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setLightboxWish(null)}
                aria-label="Fermer l'aperçu"
                className="p-1.5 rounded-lg text-[#5C6660] hover:bg-[#F3EFE7] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="bg-[#FAF9F6] p-4 flex items-center justify-center max-h-[65vh]">
              {lightboxWish.imageUrl ? (
                <img
                  src={lightboxWish.imageUrl}
                  alt={lightboxWish.title}
                  referrerPolicy="no-referrer"
                  className="max-h-[55vh] w-auto rounded-lg object-contain"
                />
              ) : null}
            </div>

            <div className="px-5 py-3 border-t border-[#E5E0D5] flex items-center justify-between gap-3">
              <button
                type="button"
                onClick={() => {
                  activeRowUploadTarget.current = lightboxWish._id;
                  setLightboxWish(null);
                  rowFileInputRef.current?.click();
                }}
                className="inline-flex items-center gap-1.5 text-xs font-medium text-[#14332B] hover:underline cursor-pointer"
              >
                <Upload className="w-3.5 h-3.5" />
                Remplacer l’image
              </button>
              <button
                type="button"
                onClick={async () => {
                  await updateWishItem({
                    id: lightboxWish._id,
                    clearImage: true,
                  });
                  setLightboxWish(null);
                }}
                className="inline-flex items-center gap-1.5 text-xs font-medium text-[#B91C1C] hover:underline cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
                Supprimer l’image
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
