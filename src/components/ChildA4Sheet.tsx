import React, {useMemo} from 'react';
import {
  EVENT_TYPE_LABELS,
  getSourcesForChild,
  type ChildRecord,
  type EventRecord,
  type MoneyGiftRecord,
  type ReimbursementRecord,
  type WishItemRecord,
} from '../types/gift';
import {
  computeAgeLabel,
  formatDateFR,
  formatEuros,
  getInitials,
  todayISO,
} from '../utils/format';

interface ChildA4SheetProps {
  event: EventRecord;
  child: ChildRecord;
  gifts: MoneyGiftRecord[];
  wishes: WishItemRecord[];
  reimbursements: ReimbursementRecord[];
  includeImages: boolean;
  isLast?: boolean;
}

export const ChildA4Sheet: React.FC<ChildA4SheetProps> = ({
  event,
  child,
  gifts,
  wishes,
  reimbursements,
  includeImages,
  isLast = true,
}) => {
  const sources = useMemo(() => getSourcesForChild(child.name), [child.name]);

  const {
    totalReceivedCents,
    totalEstimatedCents,
    totalEffectiveCostCents,
    totalAdvancedCents,
    remainingCents,
    sourceRows,
    owedRows,
  } = useMemo(() => {
    const received = gifts.reduce((sum, g) => sum + g.amountCents, 0);
    const estimated = wishes.reduce((sum, w) => sum + w.estimatedPriceCents, 0);
    const effective = wishes.reduce(
      (sum, w) =>
        sum + (w.paidBy ? (w.paidPriceCents ?? w.estimatedPriceCents) : w.estimatedPriceCents),
      0,
    );
    const advanced = wishes.reduce(
      (sum, w) =>
        w.paidBy ? sum + (w.paidPriceCents ?? w.estimatedPriceCents) : sum,
      0,
    );

    const map = new Map<string, {given: number; advanced: number}>();
    for (const s of sources) {
      map.set(s, {given: 0, advanced: 0});
    }
    for (const g of gifts) {
      const key = sources.includes(g.person) ? g.person : 'Autre';
      map.get(key)!.given += g.amountCents;
    }
    for (const w of wishes) {
      if (!w.paidBy) continue;
      const key = sources.includes(w.paidBy) ? w.paidBy : 'Autre';
      map.get(key)!.advanced += w.paidPriceCents ?? w.estimatedPriceCents;
    }

    const settledMap = new Map<string, ReimbursementRecord>();
    for (const r of reimbursements) {
      settledMap.set(r.source, r);
    }

    const rows = sources.map((source) => {
      const entry = map.get(source)!;
      const isChildSelf = source === child.name.trim();
      const owed = isChildSelf ? 0 : entry.advanced - entry.given;
      const settled = settledMap.get(source);
      return {
        source,
        givenCents: entry.given,
        advancedCents: entry.advanced,
        owedCents: owed,
        settledCents: settled?.settledAmountCents ?? 0,
        settledAt: settled?.settledAt,
      };
    });

    return {
      totalReceivedCents: received,
      totalEstimatedCents: estimated,
      totalEffectiveCostCents: effective,
      totalAdvancedCents: advanced,
      remainingCents: received - effective,
      sourceRows: rows,
      owedRows: rows.filter((r) => r.owedCents > 0),
    };
  }, [gifts, wishes, reimbursements, sources, child.name]);

  const ageLabel = computeAgeLabel(child.birthDate);
  const netCashAfterReimbursements = totalReceivedCents - totalAdvancedCents;

  return (
    <article
      className={`a4-sheet bg-white text-[#18221E] border border-[#E5E0D5] rounded-lg p-6 sm:p-8 shadow-sm mx-auto w-full max-w-[210mm] text-[12px] leading-snug ${
        !isLast ? 'a4-page-break mb-6 print:mb-0' : ''
      }`}
    >
      {/* Top festive accent bar */}
      <div
        className="h-[3px] w-full rounded-full bg-gradient-to-r from-[#14332B] via-[#9F1239] to-[#D97706] mb-4"
        aria-hidden="true"
      />

      {/* Header: Event & Child identity */}
      <header className="flex flex-wrap items-start justify-between gap-4 pb-4 border-b border-[#E5E0D5]">
        <div className="flex items-center gap-3">
          <span
            className="w-11 h-11 rounded-full text-white text-sm font-bold flex items-center justify-center shrink-0"
            style={{backgroundColor: child.avatarColor}}
          >
            {getInitials(child.name)}
          </span>
          <div>
            <div className="text-[11px] font-semibold text-[#9F1239]">
              {event.title} · {EVENT_TYPE_LABELS[event.type]} ·{' '}
              {formatDateFR(event.date)}
            </div>
            <h2 className="font-display text-2xl font-semibold text-[#14332B] leading-tight">
              {child.name}
            </h2>
            {(child.birthDate || child.notes) && (
              <p className="text-[11px] text-[#5C6660] mt-0.5">
                {child.birthDate
                  ? `Né(e) le ${formatDateFR(child.birthDate)}${ageLabel ? ` (${ageLabel})` : ''}`
                  : ''}
                {child.birthDate && child.notes ? ' · ' : ''}
                {child.notes ? `Mémo : ${child.notes}` : ''}
              </p>
            )}
          </div>
        </div>

        <div className="text-right text-[10px] text-[#5C6660] tabular-nums">
          <div className="font-semibold text-[#14332B]">Cadeaux &amp; Vœux</div>
          <div>Synthèse éditée le {formatDateFR(todayISO())}</div>
        </div>
      </header>

      {/* Financial Summary Strip */}
      <section className="a4-avoid-break grid grid-cols-2 sm:grid-cols-4 gap-3 py-3.5 px-4 my-4 rounded-lg bg-[#FAF9F6] border border-[#E5E0D5]">
        <div>
          <div className="text-[10px] text-[#5C6660]">Argent reçu</div>
          <div className="text-base font-mono font-semibold tabular-nums text-[#14532D]">
            {formatEuros(totalReceivedCents)}
          </div>
        </div>
        <div>
          <div className="text-[10px] text-[#5C6660]">Envies / Coût total</div>
          <div className="text-base font-mono font-semibold tabular-nums text-[#18221E]">
            {formatEuros(totalEffectiveCostCents)}
          </div>
        </div>
        <div>
          <div className="text-[10px] text-[#5C6660]">Budget restant</div>
          <div
            className={`text-base font-mono font-semibold tabular-nums ${
              remainingCents >= 0 ? 'text-[#14532D]' : 'text-[#B91C1C]'
            }`}
          >
            {formatEuros(remainingCents)}
          </div>
        </div>
        <div>
          <div className="text-[10px] text-[#5C6660]">Achats déjà avancés</div>
          <div className="text-base font-mono font-semibold tabular-nums text-[#14332B]">
            {formatEuros(totalAdvancedCents)}
          </div>
        </div>
      </section>

      {/* Section 1: Money Gifts */}
      <section className="a4-avoid-break mb-5">
        <h3 className="font-display text-sm font-semibold text-[#14332B] mb-2">
          1. Sources d’argent reçu ({gifts.length})
        </h3>
        <table className="w-full text-left border-collapse border border-[#E5E0D5]">
          <thead>
            <tr className="bg-[#F3EFE7] border-b border-[#E5E0D5] text-[11px] font-semibold text-[#4A554F]">
              <th className="py-1.5 px-2.5 w-24">Date</th>
              <th className="py-1.5 px-2.5">Source</th>
              <th className="py-1.5 px-2.5 text-right w-28">Montant</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#EFECE4] text-[11px]">
            {gifts.length === 0 ? (
              <tr>
                <td colSpan={3} className="py-3 px-2.5 text-center text-[#5C6660]">
                  Aucun don enregistré.
                </td>
              </tr>
            ) : (
              gifts.map((g) => (
                <tr key={g._id}>
                  <td className="py-1.5 px-2.5 tabular-nums text-[#35403A]">
                    {formatDateFR(g.date)}
                  </td>
                  <td className="py-1.5 px-2.5 font-medium">{g.person}</td>
                  <td className="py-1.5 px-2.5 text-right font-mono tabular-nums text-[#14532D]">
                    {formatEuros(g.amountCents)}
                  </td>
                </tr>
              ))
            )}
          </tbody>
          <tfoot>
            <tr className="bg-[#FAF9F6] border-t border-[#E5E0D5] text-[11px] font-semibold">
              <td colSpan={2} className="py-1.5 px-2.5">
                Total reçu
              </td>
              <td className="py-1.5 px-2.5 text-right font-mono tabular-nums text-[#14532D]">
                {formatEuros(totalReceivedCents)}
              </td>
            </tr>
          </tfoot>
        </table>
      </section>

      {/* Section 2: Wishes & Purchases */}
      <section className="mb-5">
        <h3 className="font-display text-sm font-semibold text-[#14332B] mb-2">
          2. Cadeaux souhaités &amp; achats ({wishes.length})
        </h3>
        <table className="w-full text-left border-collapse border border-[#E5E0D5]">
          <thead>
            <tr className="bg-[#F3EFE7] border-b border-[#E5E0D5] text-[11px] font-semibold text-[#4A554F]">
              {includeImages && <th className="py-1.5 px-2 w-12">Photo</th>}
              <th className="py-1.5 px-2.5 w-22">Date</th>
              <th className="py-1.5 px-2.5">Cadeau</th>
              <th className="py-1.5 px-2.5 text-right w-22">Estimé</th>
              <th className="py-1.5 px-2.5 w-36">Statut / Payeur</th>
              <th className="py-1.5 px-2.5 text-right w-22">Payé</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#EFECE4] text-[11px]">
            {wishes.length === 0 ? (
              <tr>
                <td
                  colSpan={includeImages ? 6 : 5}
                  className="py-3 px-2.5 text-center text-[#5C6660]"
                >
                  Aucun cadeau saisi.
                </td>
              </tr>
            ) : (
              wishes.map((w) => {
                const paidAmt = w.paidBy
                  ? (w.paidPriceCents ?? w.estimatedPriceCents)
                  : null;
                return (
                  <tr key={w._id} className="a4-avoid-break">
                    {includeImages && (
                      <td className="py-1.5 px-2">
                        {w.imageUrl ? (
                          <img
                            src={w.imageUrl}
                            alt={w.title}
                            referrerPolicy="no-referrer"
                            className="w-9 h-9 rounded object-cover border border-[#E5E0D5]"
                          />
                        ) : (
                          <span className="inline-block w-9 h-9 rounded border border-dashed border-[#D8D2C5] bg-[#FAF9F6]" />
                        )}
                      </td>
                    )}
                    <td className="py-1.5 px-2.5 tabular-nums text-[#35403A]">
                      {formatDateFR(w.date)}
                    </td>
                    <td className="py-1.5 px-2.5 font-medium">{w.title}</td>
                    <td className="py-1.5 px-2.5 text-right font-mono tabular-nums text-[#4A554F]">
                      {formatEuros(w.estimatedPriceCents)}
                    </td>
                    <td className="py-1.5 px-2.5">
                      {w.paidBy ? (
                        <span className="font-medium text-[#14532D]">
                          Avancé : {w.paidBy}
                        </span>
                      ) : (
                        <span className="text-[#5C6660]">À acheter</span>
                      )}
                    </td>
                    <td className="py-1.5 px-2.5 text-right font-mono tabular-nums">
                      {paidAmt !== null ? (
                        <span className="font-medium text-[#14332B]">
                          {formatEuros(paidAmt)}
                        </span>
                      ) : (
                        <span className="text-[#9CA3AF]">—</span>
                      )}
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
          <tfoot>
            <tr className="bg-[#FAF9F6] border-t border-[#E5E0D5] text-[11px] font-semibold">
              <td colSpan={includeImages ? 3 : 2} className="py-1.5 px-2.5">
                Totaux
              </td>
              <td className="py-1.5 px-2.5 text-right font-mono tabular-nums">
                {formatEuros(totalEstimatedCents)}
              </td>
              <td className="py-1.5 px-2.5 text-[#5C6660]">Total avancé</td>
              <td className="py-1.5 px-2.5 text-right font-mono tabular-nums text-[#14332B]">
                {formatEuros(totalAdvancedCents)}
              </td>
            </tr>
          </tfoot>
        </table>
      </section>

      {/* Section 3: Reimbursements Balance */}
      <section className="a4-avoid-break">
        <h3 className="font-display text-sm font-semibold text-[#14332B] mb-2">
          3. Bilan des remboursements des avances
        </h3>
        <table className="w-full text-left border-collapse border border-[#E5E0D5]">
          <thead>
            <tr className="bg-[#F3EFE7] border-b border-[#E5E0D5] text-[11px] font-semibold text-[#4A554F]">
              <th className="py-1.5 px-2.5">Source / Payeur</th>
              <th className="py-1.5 px-2.5 text-right">Argent donné</th>
              <th className="py-1.5 px-2.5 text-right">Achats avancés</th>
              <th className="py-1.5 px-2.5 text-right">À rembourser</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#EFECE4] text-[11px]">
            {sourceRows.map((r) => {
              const isSettled =
                r.owedCents > 0 && r.settledCents >= r.owedCents;
              const remainingToSettle = Math.max(
                0,
                r.owedCents - r.settledCents,
              );
              return (
                <tr key={r.source}>
                  <td className="py-1.5 px-2.5 font-medium">{r.source}</td>
                  <td className="py-1.5 px-2.5 text-right font-mono tabular-nums text-[#14532D]">
                    {formatEuros(r.givenCents)}
                  </td>
                  <td className="py-1.5 px-2.5 text-right font-mono tabular-nums">
                    {formatEuros(r.advancedCents)}
                  </td>
                  <td className="py-1.5 px-2.5 text-right">
                    {r.owedCents > 0 ? (
                      isSettled ? (
                        <span className="font-mono font-medium tabular-nums text-[#14532D]">
                          Remboursé ({formatEuros(r.owedCents)})
                          {r.settledAt ? ` le ${formatDateFR(r.settledAt)}` : ''}
                        </span>
                      ) : (
                        <span className="font-mono font-semibold tabular-nums text-[#9F1239]">
                          {child.name} doit rembourser{' '}
                          {formatEuros(remainingToSettle)}
                        </span>
                      )
                    ) : (
                      <span className="text-[#9CA3AF]">—</span>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>

        <div className="mt-2.5 rounded-lg bg-[#FAF9F6] border border-[#E5E0D5] px-3 py-2 text-[11px] flex flex-wrap items-center justify-between gap-2">
          <span className="text-[#35403A]">
            {owedRows.length === 0
              ? 'Aucun remboursement à effectuer.'
              : owedRows.every((r) => r.settledCents >= r.owedCents)
                ? 'Tous les remboursements sont marqués comme effectués.'
                : `Remboursements en attente : ${owedRows
                    .filter((r) => r.settledCents < r.owedCents)
                    .map(
                      (r) =>
                        `${r.source} (${formatEuros(r.owedCents - r.settledCents)})`,
                    )
                    .join(', ')}`}
          </span>
          <span
            className={`font-mono font-semibold tabular-nums ${
              netCashAfterReimbursements >= 0
                ? 'text-[#14532D]'
                : 'text-[#B91C1C]'
            }`}
          >
            {netCashAfterReimbursements >= 0
              ? `Reste disponible pour ${child.name} : ${formatEuros(netCashAfterReimbursements)}`
              : `Dépassement : ${formatEuros(Math.abs(netCashAfterReimbursements))}`}
          </span>
        </div>
      </section>
    </article>
  );
};
