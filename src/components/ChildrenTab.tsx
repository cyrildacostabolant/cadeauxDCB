import React, {useMemo, useState} from 'react';
import {Cake, Pencil, Plus, Search, Trash2, UserPlus, X} from 'lucide-react';
import {useGiftData} from '../context/GiftDataProvider';
import {AVATAR_COLORS, type ChildRecord} from '../types/gift';
import {computeAgeLabel, formatDateFR, getInitials} from '../utils/format';

interface ChildFormState {
  name: string;
  birthDate: string;
  avatarColor: string;
  notes: string;
}

const DEFAULT_FORM: ChildFormState = {
  name: '',
  birthDate: '',
  avatarColor: AVATAR_COLORS[0].hex,
  notes: '',
};

export const ChildrenTab: React.FC = () => {
  const {childrenList, isLoadingBootstrap, createChild, updateChild, deleteChild} =
    useGiftData();

  const [search, setSearch] = useState('');
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingChild, setEditingChild] = useState<ChildRecord | null>(null);
  const [form, setForm] = useState<ChildFormState>(DEFAULT_FORM);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const filteredChildren = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return childrenList;
    return childrenList.filter(
      (c) =>
        c.name.toLowerCase().includes(q) ||
        (c.notes?.toLowerCase().includes(q) ?? false),
    );
  }, [childrenList, search]);

  const openCreateForm = () => {
    setEditingChild(null);
    setForm({
      ...DEFAULT_FORM,
      avatarColor: AVATAR_COLORS[childrenList.length % AVATAR_COLORS.length].hex,
    });
    setErrorMsg('');
    setIsFormOpen(true);
  };

  const openEditForm = (child: ChildRecord) => {
    setEditingChild(child);
    setForm({
      name: child.name,
      birthDate: child.birthDate ?? '',
      avatarColor: child.avatarColor,
      notes: child.notes ?? '',
    });
    setErrorMsg('');
    setIsFormOpen(true);
  };

  const closeForm = () => {
    setIsFormOpen(false);
    setEditingChild(null);
    setErrorMsg('');
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.name.trim()) {
      setErrorMsg("Le prénom de l'enfant est obligatoire.");
      return;
    }
    setSubmitting(true);
    setErrorMsg('');
    try {
      if (editingChild) {
        await updateChild({
          id: editingChild._id,
          name: form.name,
          birthDate: form.birthDate || undefined,
          avatarColor: form.avatarColor,
          notes: form.notes || undefined,
        });
      } else {
        await createChild({
          name: form.name,
          birthDate: form.birthDate || undefined,
          avatarColor: form.avatarColor,
          notes: form.notes || undefined,
        });
      }
      closeForm();
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Une erreur est survenue.',
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <section className="max-w-[1160px] mx-auto px-4 sm:px-6 py-5 sm:py-8">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-5 sm:pb-6 border-b border-[#E5E0D5]">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-semibold text-[#14332B] tracking-tight">
            Liste des enfants
          </h1>
          <p className="mt-1 text-sm text-[#5C6660]">
            Enregistrez vos enfants une seule fois pour les ajouter facilement à
            vos événements de Noël et d’anniversaire.
          </p>
        </div>

        <button
          type="button"
          onClick={openCreateForm}
          className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-4 py-2.5 min-h-[44px] sm:min-h-0 rounded-lg bg-[#9F1239] text-white text-sm font-medium hover:bg-[#881337] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <UserPlus className="w-4 h-4" />
          Ajouter un enfant
        </button>
      </div>

      {/* Add/Edit Inline Panel */}
      {isFormOpen && (
        <form
          onSubmit={handleSubmit}
          className="mt-6 rounded-xl bg-white border border-[#E5E0D5] p-5 sm:p-6"
        >
          <div className="flex items-center justify-between gap-4 mb-4">
            <h2 className="font-display text-lg font-semibold text-[#14332B]">
              {editingChild
                ? `Modifier ${editingChild.name}`
                : 'Nouvel enfant'}
            </h2>
            <button
              type="button"
              onClick={closeForm}
              aria-label="Fermer le formulaire"
              className="p-1.5 rounded-lg text-[#5C6660] hover:bg-[#F3EFE7] cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-12 gap-4">
            <div className="sm:col-span-5">
              <label
                htmlFor="child-name"
                className="block text-xs font-semibold text-[#35403A] mb-1.5"
              >
                Prénom / Nom *
              </label>
              <input
                id="child-name"
                type="text"
                required
                value={form.name}
                onChange={(e) => setForm({...form, name: e.target.value})}
                placeholder="Ex : Léa, Lucas..."
                className="w-full rounded-lg border border-[#D8D2C5] bg-white px-3 py-2 text-sm text-[#18221E] focus:outline-none focus:border-[#14332B] focus:ring-1 focus:ring-[#14332B]"
                autoFocus
              />
            </div>

            <div className="sm:col-span-3">
              <label
                htmlFor="child-birthdate"
                className="block text-xs font-semibold text-[#35403A] mb-1.5"
              >
                Date de naissance
              </label>
              <input
                id="child-birthdate"
                type="date"
                value={form.birthDate}
                onChange={(e) => setForm({...form, birthDate: e.target.value})}
                className="w-full rounded-lg border border-[#D8D2C5] bg-white px-3 py-2 text-sm text-[#18221E] tabular-nums focus:outline-none focus:border-[#14332B] focus:ring-1 focus:ring-[#14332B]"
              />
            </div>

            <div className="sm:col-span-4">
              <span className="block text-xs font-semibold text-[#35403A] mb-1.5">
                Couleur repère
              </span>
              <div className="flex items-center gap-2 pt-1">
                {AVATAR_COLORS.map((swatch) => {
                  const active = form.avatarColor === swatch.hex;
                  return (
                    <button
                      key={swatch.id}
                      type="button"
                      title={swatch.label}
                      aria-label={swatch.label}
                      onClick={() =>
                        setForm({...form, avatarColor: swatch.hex})
                      }
                      className={`w-7 h-7 rounded-full transition-transform cursor-pointer ${
                        active
                          ? 'ring-2 ring-offset-2 ring-[#14332B] scale-110'
                          : 'hover:scale-105'
                      }`}
                      style={{backgroundColor: swatch.hex}}
                    />
                  );
                })}
              </div>
            </div>

            <div className="sm:col-span-12">
              <label
                htmlFor="child-notes"
                className="block text-xs font-semibold text-[#35403A] mb-1.5"
              >
                Mémo utile (taille vêtements, pointure, passions...)
              </label>
              <input
                id="child-notes"
                type="text"
                value={form.notes}
                onChange={(e) => setForm({...form, notes: e.target.value})}
                placeholder="Ex : Taille 8 ans, pointure 32, aime les Lego et les livres d'astronomie"
                className="w-full rounded-lg border border-[#D8D2C5] bg-white px-3 py-2 text-sm text-[#18221E] focus:outline-none focus:border-[#14332B] focus:ring-1 focus:ring-[#14332B]"
              />
            </div>
          </div>

          {errorMsg && (
            <p className="mt-3 text-xs font-medium text-[#B91C1C]">
              {errorMsg}
            </p>
          )}

          <div className="mt-5 flex items-center justify-end gap-2.5">
            <button
              type="button"
              onClick={closeForm}
              className="px-4 py-2 rounded-lg border border-[#E5E0D5] text-sm font-medium text-[#35403A] hover:bg-[#F3EFE7] cursor-pointer"
            >
              Annuler
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="px-4 py-2 rounded-lg bg-[#14332B] text-white text-sm font-medium hover:bg-[#1D473C] disabled:opacity-60 cursor-pointer"
            >
              {submitting
                ? 'Enregistrement...'
                : editingChild
                  ? 'Mettre à jour'
                  : 'Enregistrer'}
            </button>
          </div>
        </form>
      )}

      {/* Search Bar (only when children exist) */}
      {childrenList.length > 0 && (
        <div className="mt-6 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="relative w-full sm:max-w-xs">
            <Search className="w-4 h-4 text-[#747E78] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Rechercher un enfant..."
              className="w-full rounded-lg border border-[#E5E0D5] bg-white pl-9 pr-3 py-2 text-sm text-[#18221E] focus:outline-none focus:border-[#14332B]"
            />
          </div>
          <p className="text-xs text-[#5C6660] tabular-nums">
            {filteredChildren.length}{' '}
            {filteredChildren.length > 1
              ? 'enfants enregistrés'
              : 'enfant enregistré'}
          </p>
        </div>
      )}

      {/* Content */}
      {isLoadingBootstrap ? (
        <div className="mt-6 rounded-xl bg-white border border-[#E5E0D5] divide-y divide-[#EFECE4]">
          {[1, 2, 3].map((row) => (
            <div key={row} className="h-16 px-5 flex items-center gap-4">
              <div className="w-10 h-10 rounded-full bg-[#EFECE4] animate-pulse" />
              <div className="h-4 w-40 rounded bg-[#EFECE4] animate-pulse" />
            </div>
          ))}
        </div>
      ) : childrenList.length === 0 ? (
        <div className="mt-8 rounded-xl bg-white border border-[#E5E0D5] p-8 sm:p-10 text-center">
          <div className="w-12 h-12 rounded-full bg-[#9F1239]/10 text-[#9F1239] flex items-center justify-center mx-auto">
            <Cake className="w-6 h-6" />
          </div>
          <h2 className="mt-4 font-display text-xl font-semibold text-[#14332B]">
            Aucun enfant enregistré pour le moment
          </h2>
          <p className="mt-1.5 text-sm text-[#5C6660] max-w-md mx-auto">
            Commencez par ajouter les prénoms de vos enfants. Vous pourrez
            ensuite les associer à chaque Noël ou anniversaire.
          </p>
          <button
            type="button"
            onClick={openCreateForm}
            className="mt-5 inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-[#14332B] text-white text-sm font-medium hover:bg-[#1D473C] cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            Ajouter mon premier enfant
          </button>
        </div>
      ) : filteredChildren.length === 0 ? (
        <div className="mt-6 rounded-xl bg-white border border-[#E5E0D5] p-8 text-center text-sm text-[#5C6660]">
          Aucun enfant ne correspond à « {search} ».
        </div>
      ) : (
        <div className="mt-4 rounded-xl bg-white border border-[#E5E0D5] overflow-hidden">
          {/* Mobile card list */}
          <div className="sm:hidden divide-y divide-[#EFECE4]">
            {filteredChildren.map((child) => {
              const ageLabel = computeAgeLabel(child.birthDate);
              const isConfirming = confirmDeleteId === child._id;
              return (
                <div key={child._id} className="p-4 space-y-3">
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <span
                        className="w-10 h-10 rounded-full text-white text-xs font-semibold flex items-center justify-center shrink-0"
                        style={{backgroundColor: child.avatarColor}}
                      >
                        {getInitials(child.name)}
                      </span>
                      <div className="min-w-0">
                        <div className="font-semibold text-[#18221E] truncate">
                          {child.name}
                        </div>
                        <div className="text-xs text-[#5C6660] tabular-nums">
                          {[
                            ageLabel,
                            child.birthDate
                              ? `Né(e) le ${formatDateFR(child.birthDate)}`
                              : null,
                          ]
                            .filter(Boolean)
                            .join(' · ') || 'Aucune date renseignée'}
                        </div>
                      </div>
                    </div>
                  </div>

                  {child.notes && (
                    <p className="text-xs text-[#4A554F] bg-[#FAF9F6] rounded-lg px-3 py-2 border border-[#EFECE4]">
                      {child.notes}
                    </p>
                  )}

                  {isConfirming ? (
                    <div className="flex items-center justify-between gap-2 pt-1">
                      <span className="text-xs text-[#9F1239] font-medium">
                        Supprimer {child.name} ?
                      </span>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={async () => {
                            await deleteChild(child._id);
                            setConfirmDeleteId(null);
                          }}
                          className="min-h-[40px] px-3 rounded-lg bg-[#B91C1C] text-white text-xs font-medium cursor-pointer"
                        >
                          Confirmer
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(null)}
                          className="min-h-[40px] px-3 rounded-lg border border-[#E5E0D5] text-xs text-[#35403A] cursor-pointer"
                        >
                          Annuler
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div className="grid grid-cols-2 gap-2 pt-1">
                      <button
                        type="button"
                        onClick={() => openEditForm(child)}
                        className="min-h-[40px] inline-flex items-center justify-center gap-1.5 rounded-lg border border-[#E5E0D5] bg-[#FAF9F6] text-xs font-medium text-[#14332B] cursor-pointer"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                        Modifier
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(child._id)}
                        className="min-h-[40px] inline-flex items-center justify-center gap-1.5 rounded-lg border border-[#E5E0D5] bg-[#FAF9F6] text-xs font-medium text-[#B91C1C] cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        Supprimer
                      </button>
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          {/* Desktop table */}
          <div className="hidden sm:block overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-[#F3EFE7] border-b border-[#E5E0D5] text-xs font-semibold text-[#4A554F]">
                  <th className="py-3 px-4 sm:px-5">Enfant</th>
                  <th className="py-3 px-4">Date de naissance</th>
                  <th className="py-3 px-4">Mémo</th>
                  <th className="py-3 px-4 sm:px-5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EFECE4] text-sm">
                {filteredChildren.map((child) => {
                  const ageLabel = computeAgeLabel(child.birthDate);
                  const isConfirming = confirmDeleteId === child._id;
                  return (
                    <tr
                      key={child._id}
                      className="hover:bg-[#FAF9F6] transition-colors"
                    >
                      <td className="py-3.5 px-4 sm:px-5">
                        <div className="flex items-center gap-3">
                          <span
                            className="w-9 h-9 rounded-full text-white text-xs font-semibold flex items-center justify-center shrink-0"
                            style={{backgroundColor: child.avatarColor}}
                          >
                            {getInitials(child.name)}
                          </span>
                          <div>
                            <div className="font-semibold text-[#18221E]">
                              {child.name}
                            </div>
                            {ageLabel && (
                              <div className="text-xs text-[#5C6660]">
                                {ageLabel}
                              </div>
                            )}
                          </div>
                        </div>
                      </td>
                      <td className="py-3.5 px-4 text-[#35403A] tabular-nums whitespace-nowrap">
                        {child.birthDate ? formatDateFR(child.birthDate) : '—'}
                      </td>
                      <td className="py-3.5 px-4 text-[#5C6660] max-w-md">
                        <span className="line-clamp-2">
                          {child.notes || '—'}
                        </span>
                      </td>
                      <td className="py-3.5 px-4 sm:px-5 text-right whitespace-nowrap">
                        {isConfirming ? (
                          <div className="inline-flex items-center gap-2">
                            <span className="text-xs text-[#9F1239] font-medium">
                              Supprimer ?
                            </span>
                            <button
                              type="button"
                              onClick={async () => {
                                await deleteChild(child._id);
                                setConfirmDeleteId(null);
                              }}
                              className="px-2.5 py-1 rounded-md bg-[#B91C1C] text-white text-xs font-medium hover:bg-[#991B1B] cursor-pointer"
                            >
                              Confirmer
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(null)}
                              className="px-2.5 py-1 rounded-md border border-[#E5E0D5] text-xs text-[#35403A] hover:bg-[#F3EFE7] cursor-pointer"
                            >
                              Annuler
                            </button>
                          </div>
                        ) : (
                          <div className="inline-flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => openEditForm(child)}
                              title="Modifier"
                              aria-label={`Modifier ${child.name}`}
                              className="p-2 rounded-lg text-[#5C6660] hover:bg-[#F3EFE7] hover:text-[#14332B] transition-colors cursor-pointer"
                            >
                              <Pencil className="w-4 h-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(child._id)}
                              title="Supprimer"
                              aria-label={`Supprimer ${child.name}`}
                              className="p-2 rounded-lg text-[#5C6660] hover:bg-[#FEF2F2] hover:text-[#B91C1C] transition-colors cursor-pointer"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </section>
  );
};
