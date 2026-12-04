import React, {useMemo, useState} from 'react';
import {ArrowRight, Check, RotateCcw, Scale} from 'lucide-react';
import {useGiftData} from '../context/GiftDataProvider';
import {
  getSourcesForChild,
  type MoneyGiftRecord,
  type ReimbursementRecord,
  type WishItemRecord,
} from '../types/gift';
import {formatDateFR, formatEuros, todayISO} from '../utils/format';

interface ReimbursementSummaryProps {
  eventId: string;
  childId: string;
  childName: string;
  gifts: MoneyGiftRecord[];
  wishes: WishItemRecord[];
  reimbursements: ReimbursementRecord[];
}

interface SourceBalanceRow {
  source: string;
  givenCents: number;
  advancedCents: number;
  /** advancedCents - givenCents (> 0 means child must reimburse this source; 0 if source === childName) */
  netOwedToSourceCents: number;
  settledCents: number;
  settledAt?: string;
}

export const ReimbursementSummary: React.FC<ReimbursementSummaryProps> = ({
  eventId,
  childId,
  childName,
  gifts,
  wishes,
  reimbursements,
}) => {
  const {markReimbursementSettled, unmarkReimbursementSettled} = useGiftData();
  const [busySource, setBusySource] = useState<string | null>(null);

  const sources = useMemo(() => getSourcesForChild(childName), [childName]);

  const {rows, totalGivenCents, totalAdvancedCents, owedList} = useMemo(() => {
    const map = new Map<string, {given: number; advanced: number}>();
    for (const s of sources) {
      map.set(s, {given: 0, advanced: 0});
    }

    for (const g of gifts) {
      const key = sources.includes(g.person) ? g.person : 'Autre';
      const entry = map.get(key)!;
      entry.given += g.amountCents;
    }

    for (const w of wishes) {
      if (!w.paidBy) continue;
      const key = sources.includes(w.paidBy) ? w.paidBy : 'Autre';
      const entry = map.get(key)!;
      entry.advanced += w.paidPriceCents ?? w.estimatedPriceCents;
    }

    const settledBySource = new Map<string, ReimbursementRecord>();
    for (const r of reimbursements) {
      settledBySource.set(r.source, r);
    }

    let totalGiven = 0;
    let totalAdvanced = 0;
    const builtRows: SourceBalanceRow[] = [];

    for (const source of sources) {
      const entry = map.get(source)!;
      totalGiven += entry.given;
      totalAdvanced += entry.advanced;
      const isChildSelf = source === childName.trim();
      const rawOwed = isChildSelf ? 0 : entry.advanced - entry.given;
      const settledRec = settledBySource.get(source);

      builtRows.push({
        source,
        givenCents: entry.given,
        advancedCents: entry.advanced,
        netOwedToSourceCents: rawOwed,
        settledCents: settledRec?.settledAmountCents ?? 0,
        settledAt: settledRec?.settledAt,
      });
    }

    const owed = builtRows.filter((r) => r.netOwedToSourceCents > 0);

    return {
      rows: builtRows,
      totalGivenCents: totalGiven,
      totalAdvancedCents: totalAdvanced,
      owedList: owed,
    };
  }, [sources, gifts, wishes, reimbursements, childName]);

  const childNetRemainingCents = totalGivenCents - totalAdvancedCents;
  const pendingReimbursementsCents = owedList.reduce(
    (sum, r) => sum + Math.max(0, r.netOwedToSourceCents - r.settledCents),
    0,
  );

  const handleMarkSettled = async (row: SourceBalanceRow) => {
    setBusySource(row.source);
    try {
      await markReimbursementSettled({
        eventId,
        childId,
        source: row.source,
        settledAmountCents: row.netOwedToSourceCents,
        settledAt: todayISO(),
      });
    } finally {
      setBusySource(null);
    }
  };

  const handleUnmarkSettled = async (source: string) => {
    setBusySource(source);
    try {
      await unmarkReimbursementSettled({
        eventId,
        childId,
        source,
      });
    } finally {
      setBusySource(null);
    }
  };

  return (
    <div className="rounded-xl bg-white border border-[#E5E0D5] overflow-hidden">
      <div className="px-4 sm:px-5 py-3.5 sm:py-4 border-b border-[#E5E0D5] flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <div className="flex items-start sm:items-center gap-2.5">
          <Scale className="w-4.5 h-4.5 text-[#B45309] shrink-0 mt-0.5 sm:mt-0" />
          <div>
            <h3 className="font-display text-base sm:text-lg font-semibold text-[#14332B]">
              Remboursements des avances — {childName}
            </h3>
            <p className="text-xs text-[#5C6660]">
              Ce que {childName} doit rembourser une fois qu’il aura récupéré
              tout son argent ({formatEuros(totalGivenCents)})
            </p>
          </div>
        </div>
      </div>

      {/* Mobile per-source breakdown cards */}
      <div className="sm:hidden">
        <div className="divide-y divide-[#EFECE4]">
          {rows.map((row) => {
            const owed = row.netOwedToSourceCents;
            const isSettled = owed > 0 && row.settledCents >= owed;
            const remainingToSettle = Math.max(0, owed - row.settledCents);
            return (
              <div key={row.source} className="p-4 space-y-2 text-sm">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-medium text-[#18221E]">{row.source}</span>
                  {owed > 0 ? (
                    isSettled ? (
                      <span className="inline-flex items-center gap-1 text-xs font-mono font-medium tabular-nums text-[#14532D]">
                        <Check className="w-3.5 h-3.5 shrink-0" />
                        Remboursé ({formatEuros(owed)})
                      </span>
                    ) : (
                      <span className="text-xs font-mono font-semibold tabular-nums text-[#9F1239]">
                        Doit {formatEuros(remainingToSettle)}
                      </span>
                    )
                  ) : (
                    <span className="text-xs text-[#9CA3AF]">—</span>
                  )}
                </div>
                <div className="flex items-center justify-between text-xs text-[#5C6660] tabular-nums">
                  <span>
                    Donné :{' '}
                    <strong className="font-mono text-[#14532D]">
                      {formatEuros(row.givenCents)}
                    </strong>
                  </span>
                  <span>
                    Avancé :{' '}
                    <strong className="font-mono text-[#18221E]">
                      {formatEuros(row.advancedCents)}
                    </strong>
                  </span>
                </div>
              </div>
            );
          })}
        </div>
        <div className="bg-[#FAF9F6] border-t border-[#E5E0D5] px-4 py-3 space-y-1 text-xs font-semibold">
          <div className="flex items-center justify-between">
            <span className="text-[#35403A]">Total donné / avancé</span>
            <span className="font-mono tabular-nums text-[#18221E]">
              {formatEuros(totalGivenCents)} / {formatEuros(totalAdvancedCents)}
            </span>
          </div>
          <div className="flex items-center justify-between">
            <span className="text-[#35403A]">
              {childNetRemainingCents >= 0
                ? `Reste pour ${childName}`
                : 'Manque'}
            </span>
            <span
              className={`font-mono tabular-nums ${
                childNetRemainingCents >= 0
                  ? 'text-[#14532D]'
                  : 'text-[#B91C1C]'
              }`}
            >
              {formatEuros(Math.abs(childNetRemainingCents))}
            </span>
          </div>
        </div>
      </div>

      {/* Desktop per-source breakdown table */}
      <div className="hidden sm:block overflow-x-auto">
        <table className="w-full text-left border-collapse">
          <thead>
            <tr className="bg-[#F3EFE7] border-b border-[#E5E0D5] text-xs font-semibold text-[#4A554F]">
              <th className="py-2.5 px-4 sm:px-5">Source / Payeur</th>
              <th className="py-2.5 px-4 text-right">Argent donné</th>
              <th className="py-2.5 px-4 text-right">Achats avancés</th>
              <th className="py-2.5 px-4 sm:px-5 text-right">À rembourser</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#EFECE4] text-sm">
            {rows.map((row) => {
              const owed = row.netOwedToSourceCents;
              const isSettled = owed > 0 && row.settledCents >= owed;
              const remainingToSettle = Math.max(0, owed - row.settledCents);

              return (
                <tr key={row.source} className="hover:bg-[#FAF9F6]">
                  <td className="py-3 px-4 sm:px-5 font-medium text-[#18221E]">
                    {row.source}
                  </td>
                  <td className="py-3 px-4 text-right font-mono tabular-nums text-[#14532D] whitespace-nowrap">
                    {formatEuros(row.givenCents)}
                  </td>
                  <td className="py-3 px-4 text-right font-mono tabular-nums text-[#18221E] whitespace-nowrap">
                    {formatEuros(row.advancedCents)}
                  </td>
                  <td className="py-3 px-4 sm:px-5 text-right whitespace-nowrap">
                    {owed > 0 ? (
                      isSettled ? (
                        <span className="inline-flex items-center gap-1.5 font-mono font-medium tabular-nums text-[#14532D]">
                          <Check className="w-3.5 h-3.5 shrink-0" />
                          Remboursé ({formatEuros(owed)})
                        </span>
                      ) : (
                        <span className="font-mono font-semibold tabular-nums text-[#9F1239]">
                          {childName} doit rembourser{' '}
                          {formatEuros(remainingToSettle)}
                        </span>
                      )
                    ) : (
                      <span className="text-xs text-[#9CA3AF]">—</span>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
          <tfoot>
            <tr className="bg-[#FAF9F6] border-t border-[#E5E0D5] text-sm font-semibold">
              <td className="py-3 px-4 sm:px-5 text-[#35403A]">Total</td>
              <td className="py-3 px-4 text-right font-mono tabular-nums text-[#14532D]">
                {formatEuros(totalGivenCents)}
              </td>
              <td className="py-3 px-4 text-right font-mono tabular-nums text-[#18221E]">
                {formatEuros(totalAdvancedCents)}
              </td>
              <td
                className={`py-3 px-4 sm:px-5 text-right font-mono tabular-nums ${
                  childNetRemainingCents >= 0
                    ? 'text-[#14532D]'
                    : 'text-[#B91C1C]'
                }`}
              >
                {childNetRemainingCents >= 0
                  ? `Reste pour ${childName} : ${formatEuros(childNetRemainingCents)}`
                  : `Manque : ${formatEuros(Math.abs(childNetRemainingCents))}`}
              </td>
            </tr>
          </tfoot>
        </table>
      </div>

      {/* Actionable reimbursements list with "Remboursement effectué" button */}
      <div className="p-4 sm:px-5 bg-[#FAF9F6] border-t border-[#E5E0D5] space-y-2.5">
        {owedList.length === 0 ? (
          <p className="text-sm text-[#35403A]">
            Aucun remboursement à effectuer : aucune source n’a avancé plus
            que le montant qu’elle a donné.
          </p>
        ) : (
          <div className="space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-xs font-semibold text-[#4A554F]">
                Remboursements à effectuer une fois tout l’argent récupéré :
              </p>
              {pendingReimbursementsCents === 0 ? (
                <span className="text-xs font-semibold text-[#14532D]">
                  Tous les remboursements sont effectués
                </span>
              ) : (
                <span className="text-xs font-mono font-semibold tabular-nums text-[#9F1239]">
                  Total restant à rembourser :{' '}
                  {formatEuros(pendingReimbursementsCents)}
                </span>
              )}
            </div>

            <ul className="space-y-2">
              {owedList.map((item) => {
                const isSettled =
                  item.settledCents >= item.netOwedToSourceCents;
                const remainingToSettle = Math.max(
                  0,
                  item.netOwedToSourceCents - item.settledCents,
                );
                const isBusy = busySource === item.source;

                return (
                  <li
                    key={item.source}
                    className={`flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-lg border px-3.5 py-3 sm:py-2.5 text-sm transition-colors ${
                      isSettled
                        ? 'bg-[#14532D]/5 border-[#14532D]/20'
                        : 'bg-white border-[#E5E0D5]'
                    }`}
                  >
                    <div className="space-y-0.5">
                      <div className="flex flex-wrap items-center gap-2 font-medium text-[#18221E]">
                        <span>{childName}</span>
                        <ArrowRight className="w-3.5 h-3.5 text-[#9F1239] shrink-0" />
                        <span>{item.source}</span>
                        <span
                          className={`font-mono font-semibold tabular-nums ${
                            isSettled ? 'text-[#14532D]' : 'text-[#9F1239]'
                          }`}
                        >
                          {isSettled
                            ? formatEuros(item.netOwedToSourceCents)
                            : formatEuros(remainingToSettle)}
                        </span>
                      </div>
                      <p className="text-xs text-[#5C6660] tabular-nums">
                        {formatEuros(item.advancedCents)} avancés −{' '}
                        {formatEuros(item.givenCents)} donnés
                        {isSettled && item.settledAt
                          ? ` · Remboursé le ${formatDateFR(item.settledAt)}`
                          : item.settledCents > 0
                            ? ` · Déjà remboursé : ${formatEuros(item.settledCents)}`
                            : ''}
                      </p>
                    </div>

                    <div className="shrink-0 w-full sm:w-auto">
                      {isSettled ? (
                        <div className="grid grid-cols-2 sm:inline-flex items-center gap-2">
                          <span className="min-h-[40px] sm:min-h-0 inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#14532D] text-white text-xs font-medium">
                            <Check className="w-3.5 h-3.5" />
                            Remboursé
                          </span>
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => void handleUnmarkSettled(item.source)}
                            title="Annuler le remboursement"
                            className="min-h-[40px] sm:min-h-0 inline-flex items-center justify-center gap-1 px-2.5 py-1.5 rounded-lg border border-[#D8D2C5] bg-white text-xs font-medium text-[#4A554F] hover:text-[#9F1239] hover:border-[#9F1239]/40 disabled:opacity-60 cursor-pointer"
                          >
                            <RotateCcw className="w-3 h-3" />
                            Annuler
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => void handleMarkSettled(item)}
                          className="w-full sm:w-auto min-h-[42px] sm:min-h-0 inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#14332B] text-white text-xs font-medium hover:bg-[#1D473C] disabled:opacity-60 transition-colors whitespace-nowrap cursor-pointer"
                        >
                          <Check className="w-3.5 h-3.5" />
                          {isBusy
                            ? 'Validation...'
                            : item.settledCents > 0
                              ? 'Solde remboursé'
                              : 'Remboursement fait'}
                        </button>
                      )}
                    </div>
                  </li>
                );
              })}
            </ul>
          </div>
        )}

        {totalGivenCents > 0 || totalAdvancedCents > 0 ? (
          <p className="text-xs text-[#5C6660] pt-1 tabular-nums">
            {childNetRemainingCents >= 0
              ? `Après tous les remboursements, il restera ${formatEuros(childNetRemainingCents)} disponibles pour ${childName}.`
              : `Attention : les achats avancés dépassent la cagnotte totale de ${formatEuros(Math.abs(childNetRemainingCents))}.`}
          </p>
        ) : null}
      </div>
    </div>
  );
};
