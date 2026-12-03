import type {
  ChildRecord,
  EventRecord,
  EventType,
  EventWorkspaceData,
  MoneyGiftRecord,
  ReimbursementRecord,
  WishItemRecord,
} from '../types/gift';

const DB_NAME = 'cadeaux-voeux-local-db';
const DB_VERSION = 1;
const STATE_KEY = 'app_state_v1';

interface LocalEventChild {
  eventId: string;
  childId: string;
}

interface LocalDbState {
  children: ChildRecord[];
  events: EventRecord[];
  eventChildren: LocalEventChild[];
  moneyGifts: MoneyGiftRecord[];
  wishItems: Omit<WishItemRecord, 'imageUrl'>[];
  reimbursements?: ReimbursementRecord[];
}

const EMPTY_STATE: LocalDbState = {
  children: [],
  events: [],
  eventChildren: [],
  moneyGifts: [],
  wishItems: [],
  reimbursements: [],
};

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains('state')) {
        db.createObjectStore('state');
      }
      if (!db.objectStoreNames.contains('files')) {
        db.createObjectStore('files');
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

function genId(prefix: string): string {
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
}

export async function loadLocalState(): Promise<LocalDbState> {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction('state', 'readonly');
    const req = tx.objectStore('state').get(STATE_KEY);
    req.onsuccess = () => resolve((req.result as LocalDbState) ?? structuredClone(EMPTY_STATE));
    req.onerror = () => reject(req.error);
  });
}

export async function saveLocalState(state: LocalDbState): Promise<void> {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction('state', 'readwrite');
    tx.objectStore('state').put(state, STATE_KEY);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

export async function saveLocalBlob(blob: Blob): Promise<string> {
  const id = genId('file');
  const db = await openDb();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction('files', 'readwrite');
    tx.objectStore('files').put(blob, id);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
  return id;
}

export async function deleteLocalBlob(id: string): Promise<void> {
  const db = await openDb();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction('files', 'readwrite');
    tx.objectStore('files').delete(id);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

const blobUrlCache = new Map<string, string>();

export async function getLocalBlobUrl(id: string): Promise<string | null> {
  const cached = blobUrlCache.get(id);
  if (cached) return cached;

  const db = await openDb();
  const blob = await new Promise<Blob | undefined>((resolve, reject) => {
    const tx = db.transaction('files', 'readonly');
    const req = tx.objectStore('files').get(id);
    req.onsuccess = () => resolve(req.result as Blob | undefined);
    req.onerror = () => reject(req.error);
  });

  if (!blob) return null;
  const url = URL.createObjectURL(blob);
  blobUrlCache.set(id, url);
  return url;
}

export async function buildLocalWorkspace(
  state: LocalDbState,
  eventId: string,
): Promise<EventWorkspaceData> {
  const participantChildIds = state.eventChildren
    .filter((ec) => ec.eventId === eventId)
    .map((ec) => ec.childId);

  const moneyGifts = state.moneyGifts
    .filter((g) => g.eventId === eventId)
    .sort((a, b) => b.date.localeCompare(a.date));

  const rawWishes = state.wishItems
    .filter((w) => w.eventId === eventId)
    .sort((a, b) => b.date.localeCompare(a.date));

  const wishItems: WishItemRecord[] = await Promise.all(
    rawWishes.map(async (item) => ({
      ...item,
      imageUrl: item.imageStorageId
        ? await getLocalBlobUrl(item.imageStorageId)
        : null,
    })),
  );

  const reimbursements = (state.reimbursements ?? []).filter(
    (r) => r.eventId === eventId,
  );

  return {
    participantChildIds,
    moneyGifts,
    wishItems,
    reimbursements,
  };
}

export const localMutations = {
  async createChild(input: {
    name: string;
    birthDate?: string;
    avatarColor: string;
    notes?: string;
  }) {
    const state = await loadLocalState();
    const id = genId('child');
    state.children.push({
      _id: id,
      name: input.name.trim(),
      birthDate: input.birthDate || undefined,
      avatarColor: input.avatarColor,
      notes: input.notes?.trim() || undefined,
    });
    await saveLocalState(state);
    return id;
  },

  async updateChild(input: {
    id: string;
    name: string;
    birthDate?: string;
    avatarColor: string;
    notes?: string;
  }) {
    const state = await loadLocalState();
    const target = state.children.find((c) => c._id === input.id);
    if (!target) return;
    target.name = input.name.trim();
    target.birthDate = input.birthDate || undefined;
    target.avatarColor = input.avatarColor;
    target.notes = input.notes?.trim() || undefined;
    await saveLocalState(state);
  },

  async deleteChild(id: string) {
    const state = await loadLocalState();
    const toDeleteWishes = state.wishItems.filter((w) => w.childId === id);
    for (const wish of toDeleteWishes) {
      if (wish.imageStorageId) {
        await deleteLocalBlob(wish.imageStorageId);
      }
    }
    state.children = state.children.filter((c) => c._id !== id);
    state.eventChildren = state.eventChildren.filter((ec) => ec.childId !== id);
    state.moneyGifts = state.moneyGifts.filter((g) => g.childId !== id);
    state.wishItems = state.wishItems.filter((w) => w.childId !== id);
    state.reimbursements = (state.reimbursements ?? []).filter(
      (r) => r.childId !== id,
    );
    await saveLocalState(state);
  },

  async createEvent(input: {
    title: string;
    type: EventType;
    date: string;
    year: number;
  }) {
    const state = await loadLocalState();
    const id = genId('event');
    state.events.push({
      _id: id,
      title: input.title.trim(),
      type: input.type,
      date: input.date,
      year: input.year,
    });
    await saveLocalState(state);
    return id;
  },

  async updateEvent(input: {
    id: string;
    title: string;
    type: EventType;
    date: string;
    year: number;
  }) {
    const state = await loadLocalState();
    const target = state.events.find((e) => e._id === input.id);
    if (!target) return;
    target.title = input.title.trim();
    target.type = input.type;
    target.date = input.date;
    target.year = input.year;
    await saveLocalState(state);
  },

  async deleteEvent(id: string) {
    const state = await loadLocalState();
    const toDeleteWishes = state.wishItems.filter((w) => w.eventId === id);
    for (const wish of toDeleteWishes) {
      if (wish.imageStorageId) {
        await deleteLocalBlob(wish.imageStorageId);
      }
    }
    state.events = state.events.filter((e) => e._id !== id);
    state.eventChildren = state.eventChildren.filter((ec) => ec.eventId !== id);
    state.moneyGifts = state.moneyGifts.filter((g) => g.eventId !== id);
    state.wishItems = state.wishItems.filter((w) => w.eventId !== id);
    state.reimbursements = (state.reimbursements ?? []).filter(
      (r) => r.eventId !== id,
    );
    await saveLocalState(state);
  },

  async addChildToEvent(input: {eventId: string; childId: string}) {
    const state = await loadLocalState();
    const exists = state.eventChildren.some(
      (ec) => ec.eventId === input.eventId && ec.childId === input.childId,
    );
    if (!exists) {
      state.eventChildren.push({
        eventId: input.eventId,
        childId: input.childId,
      });
      await saveLocalState(state);
    }
  },

  async removeChildFromEvent(input: {eventId: string; childId: string}) {
    const state = await loadLocalState();
    const toDeleteWishes = state.wishItems.filter(
      (w) => w.eventId === input.eventId && w.childId === input.childId,
    );
    for (const wish of toDeleteWishes) {
      if (wish.imageStorageId) {
        await deleteLocalBlob(wish.imageStorageId);
      }
    }
    state.eventChildren = state.eventChildren.filter(
      (ec) => !(ec.eventId === input.eventId && ec.childId === input.childId),
    );
    state.moneyGifts = state.moneyGifts.filter(
      (g) => !(g.eventId === input.eventId && g.childId === input.childId),
    );
    state.wishItems = state.wishItems.filter(
      (w) => !(w.eventId === input.eventId && w.childId === input.childId),
    );
    state.reimbursements = (state.reimbursements ?? []).filter(
      (r) => !(r.eventId === input.eventId && r.childId === input.childId),
    );
    await saveLocalState(state);
  },

  async addMoneyGift(input: {
    eventId: string;
    childId: string;
    date: string;
    person: string;
    amountCents: number;
  }) {
    const state = await loadLocalState();
    const id = genId('gift');
    state.moneyGifts.push({
      _id: id,
      eventId: input.eventId,
      childId: input.childId,
      date: input.date,
      person: input.person.trim(),
      amountCents: Math.max(0, Math.round(input.amountCents)),
    });
    await saveLocalState(state);
    return id;
  },

  async updateMoneyGift(input: {
    id: string;
    date: string;
    person: string;
    amountCents: number;
  }) {
    const state = await loadLocalState();
    const target = state.moneyGifts.find((g) => g._id === input.id);
    if (!target) return;
    target.date = input.date;
    target.person = input.person.trim();
    target.amountCents = Math.max(0, Math.round(input.amountCents));
    await saveLocalState(state);
  },

  async deleteMoneyGift(id: string) {
    const state = await loadLocalState();
    state.moneyGifts = state.moneyGifts.filter((g) => g._id !== id);
    await saveLocalState(state);
  },

  async addWishItem(input: {
    eventId: string;
    childId: string;
    date: string;
    title: string;
    estimatedPriceCents: number;
    paidBy?: string;
    paidPriceCents?: number;
    imageStorageId?: string;
  }) {
    const state = await loadLocalState();
    const id = genId('wish');
    const cleanPaidBy = input.paidBy?.trim() || undefined;
    const estCents = Math.max(0, Math.round(input.estimatedPriceCents));
    state.wishItems.push({
      _id: id,
      eventId: input.eventId,
      childId: input.childId,
      date: input.date,
      title: input.title.trim(),
      estimatedPriceCents: estCents,
      purchased: Boolean(cleanPaidBy),
      paidBy: cleanPaidBy,
      paidPriceCents:
        input.paidPriceCents !== undefined
          ? Math.max(0, Math.round(input.paidPriceCents))
          : cleanPaidBy
            ? estCents
            : undefined,
      imageStorageId: input.imageStorageId,
    });
    await saveLocalState(state);
    return id;
  },

  async updateWishItem(input: {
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
  }) {
    const state = await loadLocalState();
    const target = state.wishItems.find((w) => w._id === input.id);
    if (!target) return;

    if ((input.clearImage || input.imageStorageId) && target.imageStorageId) {
      if (target.imageStorageId !== input.imageStorageId) {
        await deleteLocalBlob(target.imageStorageId);
      }
    }

    if (input.date !== undefined) target.date = input.date;
    if (input.title !== undefined) target.title = input.title.trim();
    if (input.estimatedPriceCents !== undefined) {
      target.estimatedPriceCents = Math.max(0, Math.round(input.estimatedPriceCents));
    }
    if (input.clearPaidBy) {
      target.paidBy = undefined;
      target.paidPriceCents = undefined;
      target.purchased = false;
    } else if (input.paidBy !== undefined) {
      const cleanPaidBy = input.paidBy.trim() || undefined;
      target.paidBy = cleanPaidBy;
      target.purchased = Boolean(cleanPaidBy);
      if (cleanPaidBy && target.paidPriceCents === undefined && input.paidPriceCents === undefined) {
        target.paidPriceCents = target.estimatedPriceCents;
      }
    } else if (input.purchased !== undefined) {
      target.purchased = input.purchased;
    }

    if (input.paidPriceCents !== undefined) {
      target.paidPriceCents = Math.max(0, Math.round(input.paidPriceCents));
    }

    if (input.clearImage) target.imageStorageId = undefined;
    else if (input.imageStorageId !== undefined) target.imageStorageId = input.imageStorageId;

    await saveLocalState(state);
  },

  async deleteWishItem(id: string) {
    const state = await loadLocalState();
    const target = state.wishItems.find((w) => w._id === id);
    if (target?.imageStorageId) {
      await deleteLocalBlob(target.imageStorageId);
    }
    state.wishItems = state.wishItems.filter((w) => w._id !== id);
    await saveLocalState(state);
  },

  async markReimbursementSettled(input: {
    eventId: string;
    childId: string;
    source: string;
    settledAmountCents: number;
    settledAt: string;
  }) {
    const state = await loadLocalState();
    const list = state.reimbursements ?? [];
    const existing = list.find(
      (r) =>
        r.eventId === input.eventId &&
        r.childId === input.childId &&
        r.source === input.source,
    );
    const cleanAmount = Math.max(0, Math.round(input.settledAmountCents));
    if (existing) {
      existing.settledAmountCents = cleanAmount;
      existing.settledAt = input.settledAt;
    } else {
      list.push({
        _id: genId('reimb'),
        eventId: input.eventId,
        childId: input.childId,
        source: input.source,
        settledAmountCents: cleanAmount,
        settledAt: input.settledAt,
      });
    }
    state.reimbursements = list;
    await saveLocalState(state);
  },

  async unmarkReimbursementSettled(input: {
    eventId: string;
    childId: string;
    source: string;
  }) {
    const state = await loadLocalState();
    state.reimbursements = (state.reimbursements ?? []).filter(
      (r) =>
        !(
          r.eventId === input.eventId &&
          r.childId === input.childId &&
          r.source === input.source
        ),
    );
    await saveLocalState(state);
  },
};
