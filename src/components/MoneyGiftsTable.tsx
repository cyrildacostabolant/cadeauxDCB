import React, {useMemo, useState} from 'react';
import {Check, Pencil, Plus, Trash2, Wallet, X} from 'lucide-react';
import {useGiftData} from '../context/GiftDataProvider';
import {getSourcesForChild, type MoneyGiftRecord} from '../types/gift';
import {
  centsToInputString,
  formatDateFR,
  formatEuros,
  parseEurosToCents,
  todayISO,
} from '../utils/format';

interface MoneyGiftsTableProps {
  eventId: string;
  childId: string;
  childName: string;
  gifts: MoneyGiftRecord[];
  totalReceivedCents: number;
}

export const MoneyGiftsTable: React.FC<MoneyGiftsTableProps> = ({
  eventId,
  childId,
  childName,
  gifts,
  totalReceivedCents,
}) => {
  const {addMoneyGift, updateMoneyGift, deleteMoneyGift} = useGiftData();
  const sources = useMemo(() => getSourcesForChild(childName), [childName]);

  const [newDate, setNewDate] = useState(todayISO);
  const [newPerson, setNewPerson] = useState<string>(sources[0]);
  const [newAmount, setNewAmount] = useState('');
  const [adding, setAdding] = useState(false);
  const [formError, setFormError] = useState('');

  const [editingId, setEditingId] = useState<string | null>(null);
  const [editDate, setEditDate] = useState('');
  const [editPerson, setEditPerson] = useState<string>(sources[0]);
  const [editAmount, setEditAmount] = useState('');

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newPerson) {
      setFormError('Sélectionnez la source du don.');
      return;
    }
    const cents = parseEurosToCents(newAmount);
    if (cents <= 0) {
      setFormError('Saisissez un montant supérieur à 0 €.');
      return;
    }

    setAdding(true);
    setFormError('');
    try {
      await addMoneyGift({
        eventId,
        childId,
        date: newDate || todayISO(),
        person: newPerson,
        amountCents: cents,
      });
      setNewAmount('');
    } catch (err) {
      setFormError(
        err instanceof Error ? err.message : 'Erreur lors de l’ajout.',
      );
    } finally {
      setAdding(false);
    }
  };

  const startEdit = (gift: MoneyGiftRecord) => {
    setEditingId(gift._id);
    setEditDate(gift.date);
    setEditPerson(gift.person);
    setEditAmount(centsToInputString(gift.amountCents));
  };

  const saveEdit = async (id: string) => {
    if (!editPerson) return;
    const cents = parseEurosToCents(editAmount);
    await updateMoneyGift({
      id,
      date: editDate || todayISO(),
      person: editPerson,
      amountCents: cents,
    });
    setEditingId(null);
  };

  return (
    <div className="rounded-xl bg-white border border-[#E5E0D5] overflow-hidden">
      <div className="px-4 sm:px-5 py-3.5 sm:py-4 border-b border-[#E5E0D5] flex items-center justify-between gap-4">
        <div className="flex items-center gap-2.5">
          <Wallet className="w-4.5 h-4.5 text-[#14532D] shrink-0" />
          <h3 className="font-display text-base sm:text-lg font-semibold text-[#14332B]">
            Argent reçu en cadeaux
          </h3>
        </div>
        <span className="text-xs text-[#5C6660] tabular-nums">
          {gifts.length} {gifts.length > 1 ? 'entrées' : 'entrée'}
        </span>
      </div>

      {/* Quick-add form */}
      <form
        onSubmit={handleAdd}
        className="p-4 bg-[#FAF9F6] border-b border-[#E5E0D5]"
      >
        <div className="grid grid-cols-2 sm:grid-cols-12 gap-2.5 items-end">
          <div className="col-span-1 sm:col-span-3">
            <label
              htmlFor={`gift-date-${childId}`}
              className="block text-xs font-medium text-[#4A554F] mb-1"
            >
              Date
            </label>
            <input
              id={`gift-date-${childId}`}
              type="date"
              value={newDate}
              onChange={(e) => setNewDate(e.target.value)}
              className="w-full rounded-lg border border-[#D8D2C5] bg-white px-3 py-2.5 sm:py-2 text-sm text-[#18221E] tabular-nums focus:outline-none focus:border-[#14332B]"
            />
          </div>
          <div className="col-span-1 sm:col-span-2 sm:order-3">
            <label
              htmlFor={`gift-amount-${childId}`}
              className="block text-xs font-medium text-[#4A554F] mb-1"
            >
              Montant (€)
            </label>
            <input
              id={`gift-amount-${childId}`}
              type="text"
              inputMode="decimal"
              value={newAmount}
              onChange={(e) => {
                setNewAmount(e.target.value);
                if (formError) setFormError('');
              }}
              placeholder="60,00"
              className="w-full rounded-lg border border-[#D8D2C5] bg-white px-3 py-2.5 sm:py-2 text-sm text-right font-mono tabular-nums text-[#18221E] focus:outline-none focus:border-[#14332B]"
            />
          </div>
          <div className="col-span-2 sm:col-span-5 sm:order-2">
            <label
              htmlFor={`gift-person-${childId}`}
              className="block text-xs font-medium text-[#4A554F] mb-1"
            >
              Source du cadeau
            </label>
            <select
              id={`gift-person-${childId}`}
              value={newPerson}
              onChange={(e) => {
                setNewPerson(e.target.value);
                if (formError) setFormError('');
              }}
              className="w-full rounded-lg border border-[#D8D2C5] bg-white px-3 py-2.5 sm:py-2 text-sm text-[#18221E] focus:outline-none focus:border-[#14332B]"
            >
              {sources.map((source) => (
                <option key={source} value={source}>
                  {source}
                </option>
              ))}
            </select>
          </div>
          <div className="col-span-2 sm:col-span-2 sm:order-4">
            <button
              type="submit"
              disabled={adding}
              className="w-full min-h-[42px] sm:min-h-0 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg bg-[#14332B] text-white text-sm font-medium hover:bg-[#1D473C] disabled:opacity-60 transition-colors whitespace-nowrap cursor-pointer"
            >
              <Plus className="w-4 h-4 shrink-0" />
              Ajouter
            </button>
          </div>
        </div>
        {formError && (
          <p className="mt-2 text-xs font-medium text-[#B91C1C]">{formError}</p>
        )}
      </form>

      {/* Mobile card list */}
      <div className="md:hidden">
        {gifts.length === 0 ? (
          <p className="py-6 px-4 text-center text-sm text-[#5C6660]">
            Aucune source d’argent enregistrée pour le moment. Sélectionnez une
            source ci-dessus pour ajouter un don.
          </p>
        ) : (
          <>
            <div className="divide-y divide-[#EFECE4]">
              {gifts.map((gift) => {
                const isEditing = editingId === gift._id;
                const isKnownSource = sources.includes(editPerson);
                return (
                  <div key={gift._id} className="p-4 space-y-2.5">
                    {isEditing ? (
                      <div className="space-y-2.5">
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
                            value={editAmount}
                            onChange={(e) => setEditAmount(e.target.value)}
                            className="w-full text-right rounded-lg border border-[#D8D2C5] px-2.5 py-2 text-sm font-mono tabular-nums"
                          />
                        </div>
                        <select
                          value={editPerson}
                          onChange={(e) => setEditPerson(e.target.value)}
                          className="w-full rounded-lg border border-[#D8D2C5] bg-white px-2.5 py-2 text-sm"
                        >
                          {!isKnownSource && (
                            <option value={editPerson}>{editPerson}</option>
                          )}
                          {sources.map((source) => (
                            <option key={source} value={source}>
                              {source}
                            </option>
                          ))}
                        </select>
                        <div className="grid grid-cols-2 gap-2">
                          <button
                            type="button"
                            onClick={() => saveEdit(gift._id)}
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
                      </div>
                    ) : (
                      <div className="flex items-center justify-between gap-3">
                        <div className="min-w-0">
                          <div className="font-medium text-sm text-[#18221E] truncate">
                            {gift.person}
                          </div>
                          <div className="text-xs text-[#5C6660] tabular-nums">
                            {formatDateFR(gift.date)}
                          </div>
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                          <span className="font-mono font-semibold tabular-nums text-sm text-[#14532D]">
                            {formatEuros(gift.amountCents)}
                          </span>
                          <button
                            type="button"
                            onClick={() => startEdit(gift)}
                            aria-label={`Modifier le don de ${gift.person}`}
                            className="p-2 rounded-lg text-[#5C6660] hover:bg-[#F3EFE7] cursor-pointer"
                          >
                            <Pencil className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => deleteMoneyGift(gift._id)}
                            aria-label={`Supprimer le don de ${gift.person}`}
                            className="p-2 rounded-lg text-[#5C6660] hover:bg-[#FEF2F2] hover:text-[#B91C1C] cursor-pointer"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
            <div className="bg-[#FAF9F6] border-t border-[#E5E0D5] px-4 py-3 flex items-center justify-between text-sm font-semibold">
              <span className="text-[#35403A]">Total reçu</span>
              <span className="font-mono tabular-nums text-[#14532D]">
                {formatEuros(totalReceivedCents)}
              </span>
            </div>
          </>
        )}
      </div>

      {/* Desktop Table */}
      <div className="hidden md:block overflow-x-auto">
        <table className="w-full text-left border-collapse">
          <thead>
            <tr className="bg-[#F3EFE7] border-b border-[#E5E0D5] text-xs font-semibold text-[#4A554F]">
              <th className="py-2.5 px-4 sm:px-5 w-32">Date</th>
              <th className="py-2.5 px-4">Source</th>
              <th className="py-2.5 px-4 text-right w-32">Montant</th>
              <th className="py-2.5 px-4 sm:px-5 text-right w-24">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#EFECE4] text-sm">
            {gifts.length === 0 ? (
              <tr>
                <td
                  colSpan={4}
                  className="py-7 px-5 text-center text-sm text-[#5C6660]"
                >
                  Aucune source d’argent enregistrée pour le moment. Sélectionnez
                  une source ci-dessus pour ajouter un don.
                </td>
              </tr>
            ) : (
              gifts.map((gift) => {
                const isEditing = editingId === gift._id;
                const isKnownSource = sources.includes(editPerson);
                return (
                  <tr
                    key={gift._id}
                    className="hover:bg-[#FAF9F6] transition-colors"
                  >
                    <td className="py-2.5 px-4 sm:px-5 tabular-nums text-[#35403A] whitespace-nowrap">
                      {isEditing ? (
                        <input
                          type="date"
                          value={editDate}
                          onChange={(e) => setEditDate(e.target.value)}
                          className="rounded border border-[#D8D2C5] px-2 py-1 text-xs tabular-nums"
                        />
                      ) : (
                        formatDateFR(gift.date)
                      )}
                    </td>
                    <td className="py-2.5 px-4 text-[#18221E] font-medium">
                      {isEditing ? (
                        <select
                          value={editPerson}
                          onChange={(e) => setEditPerson(e.target.value)}
                          className="w-full rounded border border-[#D8D2C5] bg-white px-2.5 py-1 text-sm"
                        >
                          {!isKnownSource && (
                            <option value={editPerson}>{editPerson}</option>
                          )}
                          {sources.map((source) => (
                            <option key={source} value={source}>
                              {source}
                            </option>
                          ))}
                        </select>
                      ) : (
                        gift.person
                      )}
                    </td>
                    <td className="py-2.5 px-4 text-right font-mono tabular-nums font-medium text-[#14532D] whitespace-nowrap">
                      {isEditing ? (
                        <input
                          type="text"
                          inputMode="decimal"
                          value={editAmount}
                          onChange={(e) => setEditAmount(e.target.value)}
                          className="w-24 text-right rounded border border-[#D8D2C5] px-2 py-1 text-sm font-mono tabular-nums"
                        />
                      ) : (
                        formatEuros(gift.amountCents)
                      )}
                    </td>
                    <td className="py-2.5 px-4 sm:px-5 text-right whitespace-nowrap">
                      {isEditing ? (
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => saveEdit(gift._id)}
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
                            onClick={() => startEdit(gift)}
                            title="Modifier"
                            aria-label={`Modifier le don de ${gift.person}`}
                            className="p-1.5 rounded text-[#5C6660] hover:bg-[#F3EFE7] hover:text-[#14332B] cursor-pointer"
                          >
                            <Pencil className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => deleteMoneyGift(gift._id)}
                            title="Supprimer"
                            aria-label={`Supprimer le don de ${gift.person}`}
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
          {gifts.length > 0 && (
            <tfoot>
              <tr className="bg-[#FAF9F6] border-t border-[#E5E0D5] text-sm font-semibold">
                <td colSpan={2} className="py-3 px-4 sm:px-5 text-[#35403A]">
                  Total de l’argent reçu
                </td>
                <td className="py-3 px-4 text-right font-mono tabular-nums text-[#14532D]">
                  {formatEuros(totalReceivedCents)}
                </td>
                <td />
              </tr>
            </tfoot>
          )}
        </table>
      </div>
    </div>
  );
};
