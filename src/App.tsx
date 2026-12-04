import React, {useState} from 'react';
import {Database, WifiOff} from 'lucide-react';
import {ChildrenTab} from './components/ChildrenTab';
import {ConvexConfigModal} from './components/ConvexConfigModal';
import {EventsTab} from './components/EventsTab';
import {PWAInstallModal} from './components/PWAInstallModal';
import {TopBar, type AppTab} from './components/TopBar';
import {GiftDataProvider, useGiftData} from './context/GiftDataProvider';
import {useOnlineStatus} from './hooks/useOnlineStatus';

const OfflineBanner: React.FC = () => {
  const isOnline = useOnlineStatus();
  if (isOnline) return null;

  return (
    <div className="fixed bottom-4 left-4 z-40 inline-flex items-center gap-2 rounded-lg bg-[#B45309] px-3.5 py-2 text-xs font-medium text-white shadow-lg print:hidden">
      <WifiOff className="w-3.5 h-3.5 shrink-0" />
      <span>Hors ligne — données locales en cache utilisées.</span>
    </div>
  );
};

const AppShell: React.FC = () => {
  const [activeTab, setActiveTab] = useState<AppTab>('events');
  const [showInstallModal, setShowInstallModal] = useState(false);
  const [showConvexModal, setShowConvexModal] = useState(false);
  const {convexStatus} = useGiftData();

  return (
    <div className="min-h-screen flex flex-col bg-[#FAF9F6] text-[#18221E] print:hidden">
      <TopBar
        activeTab={activeTab}
        onSelectTab={setActiveTab}
        onOpenInstallModal={() => setShowInstallModal(true)}
      />

      <div className="flex-1">
        {activeTab === 'events' ? (
          <EventsTab onNavigateToChildren={() => setActiveTab('children')} />
        ) : (
          <ChildrenTab />
        )}
      </div>

      <footer className="border-t border-[#E5E0D5] bg-white/70">
        <div className="max-w-[1380px] mx-auto px-4 sm:px-6 py-4 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-[#5C6660]">
          <span>
            Cadeaux &amp; Vœux — Suivi des cadeaux de Noël et d’anniversaire
          </span>
          <button
            type="button"
            onClick={() => setShowConvexModal(true)}
            className="inline-flex items-center gap-1.5 font-medium text-[#14332B] hover:underline cursor-pointer"
          >
            <Database className="w-3.5 h-3.5" />
            {convexStatus === 'connected'
              ? 'Convex Cloud connecté'
              : convexStatus === 'undeployed'
                ? 'Convex en attente de déploiement (stockage local actif)'
                : 'Configurer la base Convex'}
          </button>
        </div>
      </footer>

      <PWAInstallModal
        open={showInstallModal}
        onClose={() => setShowInstallModal(false)}
      />
      <ConvexConfigModal
        open={showConvexModal}
        onClose={() => setShowConvexModal(false)}
      />
      <OfflineBanner />
    </div>
  );
};

export default function App() {
  return (
    <GiftDataProvider>
      <AppShell />
    </GiftDataProvider>
  );
}
