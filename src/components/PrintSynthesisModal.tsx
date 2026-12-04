import React, {useEffect, useState} from 'react';
import {createPortal} from 'react-dom';
import {Printer, X} from 'lucide-react';
import type {
  ChildRecord,
  EventRecord,
  MoneyGiftRecord,
  ReimbursementRecord,
  WishItemRecord,
} from '../types/gift';
import {ChildA4Sheet} from './ChildA4Sheet';

interface PrintSynthesisModalProps {
  open: boolean;
  onClose: () => void;
  event: EventRecord;
  participantChildren: ChildRecord[];
  activeChildId: string | null;
  moneyGifts: MoneyGiftRecord[];
  wishItems: WishItemRecord[];
  reimbursements: ReimbursementRecord[];
}

export const PrintSynthesisModal: React.FC<PrintSynthesisModalProps> = ({
  open,
  onClose,
  event,
  participantChildren,
  activeChildId,
  moneyGifts,
  wishItems,
  reimbursements,
}) => {
  const [scope, setScope] = useState<'active' | 'all'>('active');
  const [includeImages, setIncludeImages] = useState(true);

  useEffect(() => {
    if (!open) return;
    if (!activeChildId && participantChildren.length > 0) {
      setScope('all');
    }
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, activeChildId, participantChildren.length, onClose]);

  if (!open) return null;

  const targetChildren =
    scope === 'active' && activeChildId
      ? participantChildren.filter((c) => c._id === activeChildId)
      : participantChildren;

  const renderSheets = () =>
    targetChildren.map((child, idx) => (
      <ChildA4Sheet
        key={child._id}
        event={event}
        child={child}
        gifts={moneyGifts.filter((g) => g.childId === child._id)}
        wishes={wishItems.filter((w) => w.childId === child._id)}
        reimbursements={reimbursements.filter((r) => r.childId === child._id)}
        includeImages={includeImages}
        isLast={idx === targetChildren.length - 1}
      />
    ));

  return (
    <>
      {/* Modal preview UI (hidden during actual printing) */}
      <div
        className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-2 sm:p-4 print:hidden"
        onClick={onClose}
        role="dialog"
        aria-modal="true"
        aria-labelledby="print-modal-title"
      >
        <div
          className="w-full max-w-5xl max-h-[92vh] rounded-xl bg-[#EFECE4] border border-[#D8D2C5] shadow-2xl flex flex-col overflow-hidden"
          onClick={(e) => e.stopPropagation()}
        >
          {/* Toolbar */}
          <div className="bg-white px-4 sm:px-6 py-3.5 border-b border-[#E5E0D5] flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2
                id="print-modal-title"
                className="font-display text-lg font-semibold text-[#14332B]"
              >
                Synthèse à imprimer (Format A4)
              </h2>
              <p className="text-xs text-[#5C6660]">
                {targetChildren.length}{' '}
                {targetChildren.length > 1
                  ? 'pages A4 (1 page par enfant)'
                  : 'page A4'}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2.5 sm:gap-3">
              {participantChildren.length > 1 && activeChildId && (
                <div className="inline-flex rounded-lg bg-[#F3EFE7] p-1 border border-[#E5E0D5]">
                  <button
                    type="button"
                    onClick={() => setScope('active')}
                    className={`px-2.5 py-1 rounded-md text-xs font-medium transition-colors cursor-pointer ${
                      scope === 'active'
                        ? 'bg-white text-[#14332B] shadow-xs'
                        : 'text-[#5C6660] hover:text-[#18221E]'
                    }`}
                  >
                    Enfant actif
                  </button>
                  <button
                    type="button"
                    onClick={() => setScope('all')}
                    className={`px-2.5 py-1 rounded-md text-xs font-medium transition-colors cursor-pointer ${
                      scope === 'all'
                        ? 'bg-white text-[#14332B] shadow-xs'
                        : 'text-[#5C6660] hover:text-[#18221E]'
                    }`}
                  >
                    Tous ({participantChildren.length})
                  </button>
                </div>
              )}

              <label className="inline-flex items-center gap-1.5 text-xs font-medium text-[#35403A] cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={includeImages}
                  onChange={(e) => setIncludeImages(e.target.checked)}
                  className="rounded border-[#D8D2C5] accent-[#14332B]"
                />
                Inclure les photos
              </label>

              <button
                type="button"
                onClick={() => window.print()}
                disabled={targetChildren.length === 0}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#14332B] text-white text-xs sm:text-sm font-medium hover:bg-[#1D473C] disabled:opacity-60 transition-colors whitespace-nowrap cursor-pointer"
              >
                <Printer className="w-4 h-4" />
                Imprimer / PDF A4
              </button>

              <button
                type="button"
                onClick={onClose}
                aria-label="Fermer l'aperçu"
                className="p-2 rounded-lg text-[#5C6660] hover:bg-[#F3EFE7] hover:text-[#18221E] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Scrollable A4 Preview */}
          <div className="flex-1 overflow-y-auto p-3 sm:p-6 space-y-6">
            {targetChildren.length === 0 ? (
              <div className="bg-white rounded-xl border border-[#E5E0D5] p-8 text-center text-sm text-[#5C6660]">
                Ajoutez au moins un enfant à cet événement pour générer sa
                synthèse A4.
              </div>
            ) : (
              renderSheets()
            )}
          </div>
        </div>
      </div>

      {/* Dedicated top-level print portal so multi-page A4 breaks never clip inside modal overflow */}
      {typeof document !== 'undefined' &&
        createPortal(
          <div className="hidden print:block">{renderSheets()}</div>,
          document.body,
        )}
    </>
  );
};
