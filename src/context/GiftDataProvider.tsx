import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';
import {ConvexHttpClient} from 'convex/browser';
import {
  ConvexProvider,
  ConvexReactClient,
  useMutation,
  useQuery,
} from 'convex/react';
import {api} from '../../convex/_generated/api';
import type {Id} from '../../convex/_generated/dataModel';
import type {
  ChildRecord,
  EventRecord,
  EventType,
  EventWorkspaceData,
} from '../types/gift';
import {compressImageFile} from '../utils/imageCompression';
import {
  buildLocalWorkspace,
  loadLocalState,
  localMutations,
  saveLocalBlob,
} from '../services/localStore';

const STORAGE_KEY_CONVEX_URL = 'cadeaux_voeux_convex_url';

export function getInitialConvexUrl(): string {
  const envUrl = (import.meta.env.VITE_CONVEX_URL as string | undefined)?.trim();
  if (envUrl) return envUrl;
  try {
    return localStorage.getItem(STORAGE_KEY_CONVEX_URL)?.trim() ?? '';
  } catch {
    return '';
  }
}

export type ConvexConnectionStatus = 'connected' | 'undeployed' | 'local';

interface GiftDataContextValue {
  mode: 'convex' | 'local';
  convexStatus: ConvexConnectionStatus;
  convexUrl: string;
  setCustomConvexUrl: (url: string) => void;
  recheckConvex: () => void;
  isLoadingBootstrap: boolean;
  isLoadingWorkspace: boolean;
  childrenList: ChildRecord[];
  eventsList: EventRecord[];
  selectedEventId: string | null;
  setSelectedEventId: (id: string | null) => void;
  workspace: EventWorkspaceData | null;

  createChild: (input: {
    name: string;
    birthDate?: string;
    avatarColor: string;
    notes?: string;
  }) => Promise<string>;
  updateChild: (input: {
    id: string;
    name: string;
    birthDate?: string;
    avatarColor: string;
    notes?: string;
  }) => Promise<void>;
  deleteChild: (id: string) => Promise<void>;

  createEvent: (input: {
    title: string;
    type: EventType;
    date: string;
    year: number;
  }) => Promise<string>;
  updateEvent: (input: {
    id: string;
    title: string;
    type: EventType;
    date: string;
    year: number;
  }) => Promise<void>;
  deleteEvent: (id: string) => Promise<void>;

  addChildToEvent: (input: {eventId: string; childId: string}) => Promise<void>;
  removeChildFromEvent: (input: {eventId: string; childId: string}) => Promise<void>;

  addMoneyGift: (input: {
    eventId: string;
    childId: string;
    date: string;
    person: string;
    amountCents: number;
  }) => Promise<void>;
  updateMoneyGift: (input: {
    id: string;
    date: string;
    person: string;
    amountCents: number;
  }) => Promise<void>;
  deleteMoneyGift: (id: string) => Promise<void>;

  addWishItem: (input: {
    eventId: string;
    childId: string;
    date: string;
    title: string;
    estimatedPriceCents: number;
    paidBy?: string;
    paidPriceCents?: number;
    imageStorageId?: string;
  }) => Promise<void>;
  updateWishItem: (input: {
    id: string;
    date?: string;
    title?: string;
    estimatedPriceCents?: number;
    purchased?: boolean;
    paidBy?: string;
    clearPaidBy?: boolean;
    paidPriceCents?: number;
    imageStorageId?: string;
    clearImage?: boolean;
  }) => Promise<void>;
  deleteWishItem: (id: string) => Promise<void>;
  markReimbursementSettled: (input: {
    eventId: string;
    childId: string;
    source: string;
    settledAmountCents: number;
    settledAt: string;
  }) => Promise<void>;
  unmarkReimbursementSettled: (input: {
    eventId: string;
    childId: string;
    source: string;
  }) => Promise<void>;
  uploadWishImage: (file: File) => Promise<string>;
}

const GiftDataContext = createContext<GiftDataContextValue | null>(null);

export function useGiftData(): GiftDataContextValue {
  const ctx = useContext(GiftDataContext);
  if (!ctx) {
    throw new Error('useGiftData must be used inside GiftDataProvider');
  }
  return ctx;
}

const ConvexDataBridge: React.FC<{
  convexUrl: string;
  setCustomConvexUrl: (url: string) => void;
  recheckConvex: () => void;
  children: React.ReactNode;
}> = ({convexUrl, setCustomConvexUrl, recheckConvex, children}) => {
  const bootstrap = useQuery(api.bootstrap.getBootstrap);
  const [selectedEventId, setSelectedEventId] = useState<string | null>(null);

  const eventsList: EventRecord[] = useMemo(() => {
    if (!bootstrap) return [];
    return bootstrap.events.map((e) => ({
      _id: e._id,
      title: e.title,
      type: e.type,
      date: e.date,
      year: e.year,
    }));
  }, [bootstrap]);

  const childrenList: ChildRecord[] = useMemo(() => {
    if (!bootstrap) return [];
    return bootstrap.children.map((c) => ({
      _id: c._id,
      name: c.name,
      birthDate: c.birthDate,
      avatarColor: c.avatarColor,
      notes: c.notes,
    }));
  }, [bootstrap]);

  useEffect(() => {
    if (!selectedEventId && eventsList.length > 0) {
      setSelectedEventId(eventsList[0]._id);
    } else if (
      selectedEventId &&
      eventsList.length > 0 &&
      !eventsList.some((e) => e._id === selectedEventId)
    ) {
      setSelectedEventId(eventsList[0]._id);
    } else if (eventsList.length === 0 && selectedEventId) {
      setSelectedEventId(null);
    }
  }, [eventsList, selectedEventId]);

  // Requête ciblée uniquement sur l'événement actif pour économiser la bande passante
  const rawWorkspace = useQuery(
    api.gifts.getEventWorkspace,
    selectedEventId ? {eventId: selectedEventId as Id<'events'>} : 'skip',
  );

  const workspace: EventWorkspaceData | null = useMemo(() => {
    if (!selectedEventId || rawWorkspace === undefined) return null;
    return {
      participantChildIds: rawWorkspace.participantChildIds,
      moneyGifts: rawWorkspace.moneyGifts,
      wishItems: rawWorkspace.wishItems,
      reimbursements: rawWorkspace.reimbursements ?? [],
    };
  }, [rawWorkspace, selectedEventId]);

  const mCreateChild = useMutation(api.children.createChild);
  const mUpdateChild = useMutation(api.children.updateChild);
  const mDeleteChild = useMutation(api.children.deleteChild);

  const mCreateEvent = useMutation(api.events.createEvent);
  const mUpdateEvent = useMutation(api.events.updateEvent);
  const mDeleteEvent = useMutation(api.events.deleteEvent);
  const mAddChildToEvent = useMutation(api.events.addChildToEvent);
  const mRemoveChildFromEvent = useMutation(api.events.removeChildFromEvent);

  const mGenerateUploadUrl = useMutation(api.gifts.generateUploadUrl);
  const mAddMoneyGift = useMutation(api.gifts.addMoneyGift);
  const mUpdateMoneyGift = useMutation(api.gifts.updateMoneyGift);
  const mDeleteMoneyGift = useMutation(api.gifts.deleteMoneyGift);
  const mAddWishItem = useMutation(api.gifts.addWishItem);
  const mUpdateWishItem = useMutation(api.gifts.updateWishItem);
  const mDeleteWishItem = useMutation(api.gifts.deleteWishItem);
  const mMarkReimbursementSettled = useMutation(
    api.gifts.markReimbursementSettled,
  );
  const mUnmarkReimbursementSettled = useMutation(
    api.gifts.unmarkReimbursementSettled,
  );

  const uploadWishImage = useCallback(
    async (file: File): Promise<string> => {
      const compressedBlob = await compressImageFile(file);
      const postUrl = await mGenerateUploadUrl();
      const response = await fetch(postUrl, {
        method: 'POST',
        headers: {'Content-Type': compressedBlob.type || 'image/webp'},
        body: compressedBlob,
      });
      if (!response.ok) {
        throw new Error("Échec de l'envoi de l'image vers Convex Files.");
      }
      const {storageId} = (await response.json()) as {storageId: string};
      return storageId;
    },
    [mGenerateUploadUrl],
  );

  const value: GiftDataContextValue = {
    mode: 'convex',
    convexStatus: 'connected',
    convexUrl,
    setCustomConvexUrl,
    recheckConvex,
    isLoadingBootstrap: bootstrap === undefined,
    isLoadingWorkspace: Boolean(selectedEventId && rawWorkspace === undefined),
    childrenList,
    eventsList,
    selectedEventId,
    setSelectedEventId,
    workspace,

    createChild: async (input) => await mCreateChild(input),
    updateChild: async (input) => {
      await mUpdateChild({...input, id: input.id as Id<'children'>});
    },
    deleteChild: async (id) => {
      await mDeleteChild({id: id as Id<'children'>});
    },

    createEvent: async (input) => {
      const id = await mCreateEvent(input);
      setSelectedEventId(id);
      return id;
    },
    updateEvent: async (input) => {
      await mUpdateEvent({...input, id: input.id as Id<'events'>});
    },
    deleteEvent: async (id) => {
      await mDeleteEvent({id: id as Id<'events'>});
    },

    addChildToEvent: async ({eventId, childId}) => {
      await mAddChildToEvent({
        eventId: eventId as Id<'events'>,
        childId: childId as Id<'children'>,
      });
    },
    removeChildFromEvent: async ({eventId, childId}) => {
      await mRemoveChildFromEvent({
        eventId: eventId as Id<'events'>,
        childId: childId as Id<'children'>,
      });
    },

    addMoneyGift: async (input) => {
      await mAddMoneyGift({
        ...input,
        eventId: input.eventId as Id<'events'>,
        childId: input.childId as Id<'children'>,
      });
    },
    updateMoneyGift: async (input) => {
      await mUpdateMoneyGift({
        ...input,
        id: input.id as Id<'moneyGifts'>,
      });
    },
    deleteMoneyGift: async (id) => {
      await mDeleteMoneyGift({id: id as Id<'moneyGifts'>});
    },

    addWishItem: async (input) => {
      await mAddWishItem({
        eventId: input.eventId as Id<'events'>,
        childId: input.childId as Id<'children'>,
        date: input.date,
        title: input.title,
        estimatedPriceCents: input.estimatedPriceCents,
        paidBy: input.paidBy,
        paidPriceCents: input.paidPriceCents,
        imageStorageId: input.imageStorageId as Id<'_storage'> | undefined,
      });
    },
    updateWishItem: async (input) => {
      await mUpdateWishItem({
        id: input.id as Id<'wishItems'>,
        date: input.date,
        title: input.title,
        estimatedPriceCents: input.estimatedPriceCents,
        purchased: input.purchased,
        paidBy: input.paidBy,
        clearPaidBy: input.clearPaidBy,
        paidPriceCents: input.paidPriceCents,
        imageStorageId: input.imageStorageId as Id<'_storage'> | undefined,
        clearImage: input.clearImage,
      });
    },
    deleteWishItem: async (id) => {
      await mDeleteWishItem({id: id as Id<'wishItems'>});
    },
    markReimbursementSettled: async (input) => {
      await mMarkReimbursementSettled({
        eventId: input.eventId as Id<'events'>,
        childId: input.childId as Id<'children'>,
        source: input.source,
        settledAmountCents: input.settledAmountCents,
        settledAt: input.settledAt,
      });
    },
    unmarkReimbursementSettled: async (input) => {
      await mUnmarkReimbursementSettled({
        eventId: input.eventId as Id<'events'>,
        childId: input.childId as Id<'children'>,
        source: input.source,
      });
    },
    uploadWishImage,
  };

  return (
    <GiftDataContext.Provider value={value}>
      {children}
    </GiftDataContext.Provider>
  );
};

const LocalFallbackBridge: React.FC<{
  convexUrl: string;
  convexStatus: ConvexConnectionStatus;
  setCustomConvexUrl: (url: string) => void;
  recheckConvex: () => void;
  children: React.ReactNode;
}> = ({convexUrl, convexStatus, setCustomConvexUrl, recheckConvex, children}) => {
  const [isLoadingBootstrap, setIsLoadingBootstrap] = useState(true);
  const [isLoadingWorkspace, setIsLoadingWorkspace] = useState(false);
  const [childrenList, setChildrenList] = useState<ChildRecord[]>([]);
  const [eventsList, setEventsList] = useState<EventRecord[]>([]);
  const [selectedEventId, setSelectedEventId] = useState<string | null>(null);
  const [workspace, setWorkspace] = useState<EventWorkspaceData | null>(null);
  const [revision, setRevision] = useState(0);

  const refresh = useCallback(() => setRevision((r) => r + 1), []);

  useEffect(() => {
    let active = true;
    (async () => {
      const state = await loadLocalState();
      if (!active) return;
      const sortedChildren = [...state.children].sort((a, b) =>
        a.name.localeCompare(b.name, 'fr'),
      );
      const sortedEvents = [...state.events].sort((a, b) =>
        b.date.localeCompare(a.date),
      );
      setChildrenList(sortedChildren);
      setEventsList(sortedEvents);
      setIsLoadingBootstrap(false);

      setSelectedEventId((prev) => {
        if (prev && sortedEvents.some((e) => e._id === prev)) return prev;
        return sortedEvents[0]?._id ?? null;
      });
    })();
    return () => {
      active = false;
    };
  }, [revision]);

  useEffect(() => {
    let active = true;
    if (!selectedEventId) {
      setWorkspace(null);
      return;
    }
    setIsLoadingWorkspace(true);
    (async () => {
      const state = await loadLocalState();
      const ws = await buildLocalWorkspace(state, selectedEventId);
      if (!active) return;
      setWorkspace(ws);
      setIsLoadingWorkspace(false);
    })();
    return () => {
      active = false;
    };
  }, [selectedEventId, revision]);

  const value: GiftDataContextValue = {
    mode: 'local',
    convexStatus,
    convexUrl,
    setCustomConvexUrl,
    recheckConvex,
    isLoadingBootstrap,
    isLoadingWorkspace,
    childrenList,
    eventsList,
    selectedEventId,
    setSelectedEventId,
    workspace,

    createChild: async (input) => {
      const id = await localMutations.createChild(input);
      refresh();
      return id;
    },
    updateChild: async (input) => {
      await localMutations.updateChild(input);
      refresh();
    },
    deleteChild: async (id) => {
      await localMutations.deleteChild(id);
      refresh();
    },

    createEvent: async (input) => {
      const id = await localMutations.createEvent(input);
      setSelectedEventId(id);
      refresh();
      return id;
    },
    updateEvent: async (input) => {
      await localMutations.updateEvent(input);
      refresh();
    },
    deleteEvent: async (id) => {
      await localMutations.deleteEvent(id);
      refresh();
    },

    addChildToEvent: async (input) => {
      await localMutations.addChildToEvent(input);
      refresh();
    },
    removeChildFromEvent: async (input) => {
      await localMutations.removeChildFromEvent(input);
      refresh();
    },

    addMoneyGift: async (input) => {
      await localMutations.addMoneyGift(input);
      refresh();
    },
    updateMoneyGift: async (input) => {
      await localMutations.updateMoneyGift(input);
      refresh();
    },
    deleteMoneyGift: async (id) => {
      await localMutations.deleteMoneyGift(id);
      refresh();
    },

    addWishItem: async (input) => {
      await localMutations.addWishItem(input);
      refresh();
    },
    updateWishItem: async (input) => {
      await localMutations.updateWishItem(input);
      refresh();
    },
    deleteWishItem: async (id) => {
      await localMutations.deleteWishItem(id);
      refresh();
    },
    markReimbursementSettled: async (input) => {
      await localMutations.markReimbursementSettled(input);
      refresh();
    },
    unmarkReimbursementSettled: async (input) => {
      await localMutations.unmarkReimbursementSettled(input);
      refresh();
    },

    uploadWishImage: async (file: File) => {
      const compressed = await compressImageFile(file);
      return await saveLocalBlob(compressed);
    },
  };

  return (
    <GiftDataContext.Provider value={value}>
      {children}
    </GiftDataContext.Provider>
  );
};

class ConvexErrorBoundary extends React.Component<
  {
    convexUrl: string;
    onResetToLocal: () => void;
    children: React.ReactNode;
  },
  {error: Error | null}
> {
  constructor(props: {
    convexUrl: string;
    onResetToLocal: () => void;
    children: React.ReactNode;
  }) {
    super(props);
    this.state = {error: null};
  }

  static getDerivedStateFromError(error: Error) {
    return {error};
  }

  render() {
    if (this.state.error) {
      const msg = this.state.error.message || '';
      const isMissingFunctions =
        msg.includes('Could not find public function') ||
        msg.includes('bootstrap:getBootstrap');

      return (
        <div className="min-h-screen bg-[#FAF9F6] text-[#18221E] flex items-center justify-center p-4">
          <div className="w-full max-w-lg rounded-xl bg-white border border-[#E5E0D5] p-6 sm:p-8 shadow-sm space-y-4">
            <div className="flex items-center gap-3">
              <img
                src="/pwa-192x192.png"
                alt="Cadeaux & Vœux"
                className="w-10 h-10 rounded-lg border border-[#E5E0D5] shrink-0"
              />
              <div>
                <h1 className="font-display text-xl font-semibold text-[#14332B]">
                  Fonctions Convex non déployées
                </h1>
                <p className="text-xs text-[#5C6660] break-all">
                  {this.props.convexUrl}
                </p>
              </div>
            </div>

            <p className="text-sm text-[#35403A] leading-relaxed">
              {isMissingFunctions
                ? 'La connexion à votre projet Convex fonctionne, mais les fonctions serveur du dossier convex/ (bootstrap, children, events, gifts) n’ont pas encore été déployées sur cette URL.'
                : 'Impossible de charger les données depuis cette URL Convex pour le moment.'}
            </p>

            <div className="rounded-lg bg-[#F3EFE7] border border-[#E5E0D5] p-3.5 text-xs text-[#35403A] space-y-1.5">
              <p className="font-semibold text-[#14332B]">
                Pour déployer les fonctions Convex :
              </p>
              <p>
                Exécutez <code className="font-mono bg-white px-1.5 py-0.5 rounded border border-[#E5E0D5]">npx convex dev</code> (ou{' '}
                <code className="font-mono bg-white px-1.5 py-0.5 rounded border border-[#E5E0D5]">npx convex deploy</code>) depuis la racine du projet.
              </p>
            </div>

            <div className="flex flex-wrap items-center justify-end gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => {
                  this.setState({error: null});
                  this.props.onResetToLocal();
                }}
                className="px-4 py-2 rounded-lg border border-[#D8D2C5] text-sm font-medium text-[#35403A] hover:bg-[#F3EFE7] cursor-pointer"
              >
                Utiliser le stockage local
              </button>
              <button
                type="button"
                onClick={() => this.setState({error: null})}
                className="px-4 py-2 rounded-lg bg-[#14332B] text-white text-sm font-medium hover:bg-[#1D473C] cursor-pointer"
              >
                Réessayer Convex
              </button>
            </div>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}

export const GiftDataProvider: React.FC<{children: React.ReactNode}> = ({
  children,
}) => {
  const [convexUrl, setConvexUrl] = useState<string>(() =>
    getInitialConvexUrl(),
  );
  const [probeTick, setProbeTick] = useState(0);
  const [probeResult, setProbeResult] = useState<
    'none' | 'checking' | 'ready' | 'undeployed'
  >(() => (getInitialConvexUrl() ? 'checking' : 'none'));

  const setCustomConvexUrl = useCallback((url: string) => {
    const cleaned = url.trim();
    try {
      if (cleaned) {
        localStorage.setItem(STORAGE_KEY_CONVEX_URL, cleaned);
      } else {
        localStorage.removeItem(STORAGE_KEY_CONVEX_URL);
      }
    } catch {
      // Ignore storage errors
    }
    setConvexUrl(cleaned);
    setProbeResult(cleaned ? 'checking' : 'none');
    setProbeTick((t) => t + 1);
  }, []);

  const recheckConvex = useCallback(() => {
    if (!convexUrl) return;
    setProbeResult('checking');
    setProbeTick((t) => t + 1);
  }, [convexUrl]);

  useEffect(() => {
    let active = true;
    if (!convexUrl || !/^https?:\/\/.+/.test(convexUrl)) {
      setProbeResult('none');
      return;
    }

    setProbeResult('checking');
    const httpClient = new ConvexHttpClient(convexUrl, {logger: false});
    httpClient
      .query(api.bootstrap.getBootstrap, {})
      .then(() => {
        if (active) setProbeResult('ready');
      })
      .catch(() => {
        if (active) setProbeResult('undeployed');
      });

    return () => {
      active = false;
    };
  }, [convexUrl, probeTick]);

  const convexClient = useMemo(() => {
    if (
      probeResult !== 'ready' ||
      !convexUrl ||
      !/^https?:\/\/.+/.test(convexUrl)
    ) {
      return null;
    }
    try {
      return new ConvexReactClient(convexUrl, {logger: false});
    } catch {
      return null;
    }
  }, [convexUrl, probeResult]);

  if (convexClient && probeResult === 'ready') {
    return (
      <ConvexErrorBoundary
        convexUrl={convexUrl}
        onResetToLocal={() => setCustomConvexUrl('')}
      >
        <ConvexProvider client={convexClient}>
          <ConvexDataBridge
            convexUrl={convexUrl}
            setCustomConvexUrl={setCustomConvexUrl}
            recheckConvex={recheckConvex}
          >
            {children}
          </ConvexDataBridge>
        </ConvexProvider>
      </ConvexErrorBoundary>
    );
  }

  return (
    <LocalFallbackBridge
      convexUrl={convexUrl}
      convexStatus={probeResult === 'undeployed' ? 'undeployed' : 'local'}
      setCustomConvexUrl={setCustomConvexUrl}
      recheckConvex={recheckConvex}
    >
      {children}
    </LocalFallbackBridge>
  );
};
