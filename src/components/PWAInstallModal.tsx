import React, {useEffect} from 'react';
import {Download, Monitor, Smartphone, X} from 'lucide-react';
import {usePWAInstall} from '../hooks/usePWAInstall';

interface PWAInstallModalProps {
  open: boolean;
  onClose: () => void;
}

export const PWAInstallModal: React.FC<PWAInstallModalProps> = ({
  open,
  onClose,
}) => {
  const {isInstallable, isIOS, install} = usePWAInstall();

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby="pwa-install-title"
    >
      <div
        className="w-full max-w-md rounded-xl bg-white border border-[#E5E0D5] p-6 shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4">
          <div className="flex items-center gap-3">
            <img
              src="/pwa-192x192.png"
              alt="Icône Cadeaux & Vœux"
              className="w-12 h-12 rounded-xl border border-[#E5E0D5] shrink-0"
            />
            <div>
              <h2
                id="pwa-install-title"
                className="font-display text-lg font-semibold text-[#14332B]"
              >
                Installer Cadeaux &amp; Vœux
              </h2>
              <p className="text-xs text-[#5C6660] mt-0.5">
                Application autonome sur votre bureau Windows ou mobile
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fermer"
            className="p-1.5 rounded-lg text-[#5C6660] hover:bg-[#F3EFE7] hover:text-[#18221E] transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="mt-5 space-y-4 text-sm text-[#35403A]">
          {isInstallable ? (
            <div className="rounded-lg bg-[#F3EFE7] p-4 border border-[#E5E0D5]">
              <p className="font-medium text-[#14332B]">
                Votre navigateur est prêt pour l’installation directe.
              </p>
              <button
                type="button"
                onClick={async () => {
                  const ok = await install();
                  if (ok) onClose();
                }}
                className="mt-3 w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-[#14332B] text-white font-medium hover:bg-[#1D473C] transition-colors cursor-pointer"
              >
                <Download className="w-4 h-4" />
                Installer maintenant
              </button>
            </div>
          ) : isIOS ? (
            <div className="rounded-lg bg-[#F3EFE7] p-4 border border-[#E5E0D5] space-y-2">
              <div className="flex items-center gap-2 font-semibold text-[#14332B]">
                <Smartphone className="w-4 h-4 text-[#9F1239]" />
                Installation sur iPhone / iPad
              </div>
              <ol className="list-decimal list-inside space-y-1.5 text-xs leading-relaxed">
                <li>
                  Touchez le bouton <strong>Partager</strong> dans la barre Safari.
                </li>
                <li>
                  Faites défiler et sélectionnez{' '}
                  <strong>Sur l’écran d’accueil</strong>.
                </li>
              </ol>
            </div>
          ) : (
            <div className="rounded-lg bg-[#F3EFE7] p-4 border border-[#E5E0D5] space-y-2.5">
              <div className="flex items-center gap-2 font-semibold text-[#14332B]">
                <Monitor className="w-4 h-4 text-[#9F1239]" />
                Installation sur PC Windows (Google Chrome)
              </div>
              <ol className="list-decimal list-inside space-y-1.5 text-xs leading-relaxed">
                <li>
                  Ouvrez l’application dans un onglet Google Chrome dédié (hors
                  fenêtre d’aperçu intégrée).
                </li>
                <li>
                  Cliquez sur l’icône <strong>Installer</strong> à droite de la
                  barre d’adresse Chrome, ou ouvrez le menu{' '}
                  <strong>⋮ &rarr; Caster, enregistrer et partager &rarr; Installer la page en tant qu’application</strong>.
                </li>
                <li>
                  L’icône <strong>Cadeaux &amp; Vœux</strong> apparaîtra sur
                  votre bureau et dans le menu Démarrer Windows.
                </li>
              </ol>
            </div>
          )}
        </div>

        <div className="mt-5 flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-lg border border-[#E5E0D5] text-sm font-medium text-[#35403A] hover:bg-[#F3EFE7] transition-colors cursor-pointer"
          >
            Fermer
          </button>
        </div>
      </div>
    </div>
  );
};
