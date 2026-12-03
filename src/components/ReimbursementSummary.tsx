import React, {useMemo} from 'react';
import {ArrowRight, Scale} from 'lucide-react';
import {
  GIFT_SOURCES,
  type MoneyGiftRecord,
  type WishItemRecord,
} from '../types/gift';
import {formatEuros} from '../utils/format';

interface ReimbursementSummaryProps {
  childName: string;
  gifts: MoneyGiftRecord[];
  wishes: WishItemRecord[];
}

interface SourceBalanceRow {
  source: string;
  givenCents: number;
  advancedCents: number;
  /** advancedCents - givenCents (> 0 means child must reimburse this source) */
  netOwedToSourceCents: number;
}

export const ReimbursementSummary: React.FC<ReimbursementSummaryProps> = ({
  childName,
  gifts,
  wishes,
}) => {
  const {rows, totalGivenCents, totalAdvancedCents, reimbursements} =
    useMemo(() => {
      const map = new Map<string, {given: number; advanced: number}>();
      for (const s of GIFT_SOURCES) {
        map.set(s, {given: 0, advanced: 0});
      }

      for (const g of gifts) {
        const key = (GIFT_SOURCES as readonly string[]).includes(g.person)
          ? g.person
          : 'Autre';
        const entry = map.get(key)!;
        entry.given += g.amountCents;
      }

      for (const w of wishes) {
        if (!w.paidBy) continue;
        const key = (GIFT_SOURCES as readonly string[]).includes(w.paidBy)
          ? w.paidBy
          : 'Autre';
        const entry = map.get(key)!;
        entry.advanced += w.paidPriceCents ?? w.estimatedPriceCents;
      }

      let totalGiven = 0;
      let totalAdvanced = 0;
      const builtRows: SourceBalanceRow[] = [];

      for (const source of GIFT_SOURCES) {
        const entry = map.get(source)!;
        totalGiven += entry.given;
        totalAdvanced += entry.advanced;
        builtRows.push({
          source,
          givenCents: entry.given,
          advancedCents: entry.advanced,
          netOwedToSourceCents: entry.advanced - entry.given,
        });
      }

      const owedList = builtRows.filter((r) => r.netOwedToSourceCents > 0);

      return {
        rows: builtRows,
        totalGivenCents: totalGiven,
        totalAdvancedCents: totalAdvanced,
        reimbursements: owedList,
      };
    }, [gifts, wishes]);

  const childNetRemainingCents = totalGivenCents - totalAdvancedCents;

  return (
    <div className="rounded-xl bg-white border border-[#E5E0D5] overflow-hidden">
      <div className="px-5 py-4 border-b border-[#E5E0D5] flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <div className="flex items-center gap-2.5">
          <Scale className="w-4.5 h-4.5 text-[#B45309] shrink-0" />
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

      {/* Per-source breakdown table */}
      <div className="overflow-x-auto">
        <table className="w-full text-left border-collapse">
          <thead>
            <tr className="bg-[#F3EFE7] border-b border-[#E5E0D5] text-xs font-semibold text-[#4A554F]">
              <th className="py-2.5 px-4 sm:px-5">Source</th>
              <th className="py-2.5 px-4 text-right">Argent donné</th>
              <th className="py-2.5 px-4 text-right">Achats avancés</th>
              <th className="py-2.5 px-4 sm:px-5 text-right">
                À rembourser
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#EFECE4] text-sm">
            {rows.map((row) => {
              const owed = row.netOwedToSourceCents;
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
                      <span className="font-mono font-semibold tabular-nums text-[#9F1239]">
                        {childName} doit rembourser {formatEuros(owed)}
                      </span>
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

      {/* Clear human-readable verdict */}
      <div className="p-4 sm:px-5 bg-[#FAF9F6] border-t border-[#E5E0D5] space-y-2">
        {reimbursements.length === 0 ? (
          <p className="text-sm text-[#35403A]">
            Aucun remboursement à effectuer : aucune source n’a avancé plus
            que le montant qu’elle a donné.
          </p>
        ) : (
          <div className="space-y-1.5">
            <p className="text-xs font-semibold text-[#4A554F]">
              Remboursements à effectuer une fois tout l’argent récupéré :
            </p>
            <ul className="space-y-1.5">
              {reimbursements.map((item) => (
                <li
                  key={item.source}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-white border border-[#E5E0D5] px-3.5 py-2.5 text-sm"
                >
                  <span className="inline-flex items-center gap-2 font-medium text-[#18221E]">
                    <span>{childName}</span>
                    <ArrowRight className="w-3.5 h-3.5 text-[#9F1239] shrink-0" />
                    <span>{item.source}</span>
                  </span>
                  <span className="font-mono font-semibold tabular-nums text-[#9F1239]">
                    {formatEuros(item.netOwedToSourceCents)}
                    <span className="ml-2 text-xs font-sans font-normal text-[#5C6660]">
                      ({formatEuros(item.advancedCents)} avancés −{' '}
                      {formatEuros(item.givenCents)} donnés)
                    </span>
                  </span>
                </li>
              ))}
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
