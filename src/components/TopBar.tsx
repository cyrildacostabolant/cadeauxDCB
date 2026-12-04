import React from 'react';
import {Download} from 'lucide-react';
import {usePWAInstall} from '../hooks/usePWAInstall';

export type AppTab = 'events' | 'children';

interface TopBarProps {
  activeTab: AppTab;
  onSelectTab: (tab: AppTab) => void;
  onOpenInstallModal: () => void;
}

export const TopBar: React.FC<TopBarProps> = ({
  activeTab,
  onSelectTab,
  onOpenInstallModal,
}) => {
  const {isInstallable, isInstalled, install} = usePWAInstall();

  const handleInstallClick = async () => {
    if (isInstallable) {
      await install();
      return;
    }
    onOpenInstallModal();
  };

  return (
    <header className="sticky top-0 z-30 bg-[#FAF9F6]/95 backdrop-blur-sm border-b border-[#E5E0D5]">
      <div
        className="h-[3px] w-full bg-gradient-to-r from-[#14332B] via-[#9F1239] to-[#D97706]"
        aria-hidden="true"
      />
      <div className="max-w-[1380px] mx-auto px-3 sm:px-6 h-14 sm:h-16 flex items-center justify-between gap-2 sm:gap-8">
        {/* Zone 1: Brand wordmark */}
        <div className="flex items-center gap-2 sm:gap-3 shrink-0">
          <img
            src="/pwa-192x192.png"
            alt="Logo Cadeaux & Vœux"
            width={34}
            height={34}
            className="w-7 h-7 sm:w-8.5 sm:h-8.5 rounded-lg object-cover border border-[#14332B]/15 shrink-0"
          />
          <span className="font-display text-base sm:text-xl font-semibold tracking-tight text-[#14332B] whitespace-nowrap shrink-0">
            Cadeaux &amp; Vœux
          </span>
        </div>

        {/* Zone 2: Navigation tabs */}
        <nav
          aria-label="Navigation principale"
          className="flex items-center gap-3.5 sm:gap-8 h-full"
        >
          <button
            type="button"
            onClick={() => onSelectTab('events')}
            className={`relative h-full inline-flex items-center text-xs sm:text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#14332B] rounded-sm ${
              activeTab === 'events'
                ? 'text-[#14332B] font-semibold'
                : 'text-[#5C6660] hover:text-[#14332B]'
            }`}
          >
            <span className="sm:hidden">Événements</span>
            <span className="hidden sm:inline">Événements &amp; Cadeaux</span>
            {activeTab === 'events' && (
              <span
                className="absolute bottom-0 left-0 right-0 h-[2.5px] bg-[#9F1239] rounded-t-full"
                aria-hidden="true"
              />
            )}
          </button>

          <button
            type="button"
            onClick={() => onSelectTab('children')}
            className={`relative h-full inline-flex items-center text-xs sm:text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#14332B] rounded-sm ${
              activeTab === 'children'
                ? 'text-[#14332B] font-semibold'
                : 'text-[#5C6660] hover:text-[#14332B]'
            }`}
          >
            <span className="sm:hidden">Enfants</span>
            <span className="hidden sm:inline">Liste des enfants</span>
            {activeTab === 'children' && (
              <span
                className="absolute bottom-0 left-0 right-0 h-[2.5px] bg-[#9F1239] rounded-t-full"
                aria-hidden="true"
              />
            )}
          </button>
        </nav>

        {/* Zone 3: Single primary action */}
        <div className="flex items-center shrink-0">
          {!isInstalled && (
            <button
              type="button"
              onClick={handleInstallClick}
              className="inline-flex items-center gap-1.5 sm:gap-2 px-2.5 sm:px-4 py-1.5 sm:py-2 rounded-lg bg-[#14332B] text-white text-xs sm:text-sm font-medium hover:bg-[#1D473C] transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#14332B] focus-visible:ring-offset-2"
            >
              <Download className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0" />
              <span className="hidden sm:inline">Installer l’app</span>
              <span className="sm:hidden">Installer</span>
            </button>
          )}
        </div>
      </div>
    </header>
  );
};
