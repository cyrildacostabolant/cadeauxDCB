import React, {useEffect, useState} from 'react';
import {ConvexHttpClient} from 'convex/browser';
import {Check, Database, X} from 'lucide-react';
import {api} from '../../convex/_generated/api';
import {useGiftData} from '../context/GiftDataProvider';

interface ConvexConfigModalProps {
  open: boolean;
  onClose: () => void;
}

export const ConvexConfigModal: React.FC<ConvexConfigModalProps> = ({
  open,
  onClose,
}) => {
  const {convexStatus, convexUrl, setCustomConvexUrl} = useGiftData();
  const [draftUrl, setDraftUrl] = useState(convexUrl);
  const [error, setError] = useState('');
  const [checking, setChecking] = useState(false);

  useEffect(() => {
    if (open) {
      setDraftUrl(convexUrl);
      setError('');
      setChecking(false);
    }
  }, [open, convexUrl]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = draftUrl.trim();
    if (!trimmed) {
      setCustomConvexUrl('');
      onClose();
      return;
    }
    if (!/^https:\/\/.+\..+/.test(trimmed)) {
      setError('Veuillez saisir une URL Convex valide commençant par https://');
      return;
    }

    setChecking(true);
    setError('');
    try {
      const client = new ConvexHttpClient(trimmed, {logger: false});
      await client.query(api.bootstrap.getBootstrap, {});
      setCustomConvexUrl(trimmed);
      onClose();
    } catch (err) {
      const msg = err instanceof Error ? err.message : '';
      if (
        msg.includes('Could not find public function') ||
        msg.includes('bootstrap:getBootstrap')
      ) {
        setError(
          'Connexion réussie à cette URL, mais les fonctions Convex du projet (convex/bootstrap.ts, children.ts, events.ts, gifts.ts) doivent d’abord être déployées avec « npx convex dev » ou « npx convex deploy ».',
        );
      } else {
        setError(
          'Impossible de joindre ce déploiement Convex. Vérifiez l’URL ou votre connexion internet.',
        );
      }
    } finally {
      setChecking(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby="convex-config-title"
    >
      <div
        className="w-full max-w-lg rounded-xl bg-white border border-[#E5E0D5] p-6 shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-lg bg-[#14332B]/10 text-[#14332B] flex items-center justify-center">
              <Database className="w-4.5 h-4.5" />
            </div>
            <div>
              <h2
                id="convex-config-title"
                className="font-display text-lg font-semibold text-[#14332B]"
              >
                Connexion Base Convex
              </h2>
              <p className="text-xs text-[#5C6660]">
                Mode actif :{' '}
                <strong className="text-[#14332B]">
                  {convexStatus === 'connected'
                    ? 'Convex Cloud temps réel'
                    : convexStatus === 'undeployed'
                      ? 'Stockage local (fonctions Convex non déployées sur cette URL)'
                      : 'Stockage local navigateur'}
                </strong>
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

        <form onSubmit={handleSave} className="mt-5 space-y-4">
          <div>
            <label
              htmlFor="convex-url-input"
              className="block text-xs font-semibold text-[#35403A] mb-1.5"
            >
              URL de déploiement Convex (optionnel si défini via VITE_CONVEX_URL)
            </label>
            <input
              id="convex-url-input"
              type="url"
              value={draftUrl}
              onChange={(e) => {
                setDraftUrl(e.target.value);
                setError('');
              }}
              placeholder="https://votre-projet.convex.cloud"
              className="w-full rounded-lg border border-[#D8D2C5] bg-white px-3 py-2 text-sm text-[#18221E] focus:outline-none focus:border-[#14332B] focus:ring-1 focus:ring-[#14332B]"
            />
            {error && (
              <p className="mt-2 text-xs font-medium text-[#B91C1C] leading-relaxed">
                {error}
              </p>
            )}
          </div>

          <div className="rounded-lg bg-[#F3EFE7] border border-[#E5E0D5] p-3.5 space-y-2 text-xs text-[#35403A]">
            <p className="font-semibold text-[#14332B]">
              Optimisations bande passante intégrées :
            </p>
            <ul className="space-y-1 text-[#5C6660]">
              <li className="flex items-start gap-2">
                <Check className="w-3.5 h-3.5 text-[#14532D] mt-0.5 shrink-0" />
                <span>
                  Souscription ciblée uniquement sur l’événement ouvert (les
                  autres événements ne consomment aucune bande passante).
                </span>
              </li>
              <li className="flex items-start gap-2">
                <Check className="w-3.5 h-3.5 text-[#14532D] mt-0.5 shrink-0" />
                <span>
                  Compression et redimensionnement automatique des photos côté
                  client avant envoi vers Convex File Storage.
                </span>
              </li>
              <li className="flex items-start gap-2">
                <Check className="w-3.5 h-3.5 text-[#14532D] mt-0.5 shrink-0" />
                <span>
                  Suppression automatique des fichiers orphelins lors du retrait
                  d’une image ou d’un cadeau.
                </span>
              </li>
            </ul>
          </div>

          <div className="flex items-center justify-between gap-3 pt-1">
            {convexUrl ? (
              <button
                type="button"
                onClick={() => {
                  setCustomConvexUrl('');
                  onClose();
                }}
                className="text-xs font-medium text-[#9F1239] hover:underline cursor-pointer"
              >
                Revenir au stockage local
              </button>
            ) : (
              <span />
            )}
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 rounded-lg border border-[#E5E0D5] text-sm font-medium text-[#35403A] hover:bg-[#F3EFE7] transition-colors cursor-pointer"
              >
                Annuler
              </button>
              <button
                type="submit"
                disabled={checking}
                className="px-4 py-2 rounded-lg bg-[#14332B] text-white text-sm font-medium hover:bg-[#1D473C] disabled:opacity-60 transition-colors cursor-pointer"
              >
                {checking ? 'Vérification...' : 'Tester et enregistrer'}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
};
