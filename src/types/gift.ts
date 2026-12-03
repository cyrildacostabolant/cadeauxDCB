export type EventType = 'christmas' | 'birthday' | 'other';

export interface ChildRecord {
  _id: string;
  name: string;
  birthDate?: string;
  avatarColor: string;
  notes?: string;
}

export interface EventRecord {
  _id: string;
  title: string;
  type: EventType;
  date: string;
  year: number;
}

export interface MoneyGiftRecord {
  _id: string;
  eventId: string;
  childId: string;
  date: string;
  person: string;
  amountCents: number;
}

export const GIFT_SOURCES = [
  'Parents',
  'Grands Parents BOLANT',
  'Mamie Micheline',
  'Autre',
] as const;

export type GiftSource = (typeof GIFT_SOURCES)[number];

export function getSourcesForChild(childName: string): string[] {
  const trimmed = childName.trim();
  const base = ['Parents', 'Grands Parents BOLANT', 'Mamie Micheline'];
  if (trimmed && !base.includes(trimmed) && trimmed !== 'Autre') {
    return [...base, trimmed, 'Autre'];
  }
  return [...base, 'Autre'];
}

export interface WishItemRecord {
  _id: string;
  eventId: string;
  childId: string;
  date: string;
  title: string;
  estimatedPriceCents: number;
  purchased: boolean;
  paidBy?: string;
  paidPriceCents?: number;
  imageStorageId?: string;
  imageUrl?: string | null;
}

export interface ReimbursementRecord {
  _id: string;
  eventId: string;
  childId: string;
  source: string;
  settledAmountCents: number;
  settledAt: string;
}

export interface EventWorkspaceData {
  participantChildIds: string[];
  moneyGifts: MoneyGiftRecord[];
  wishItems: WishItemRecord[];
  reimbursements: ReimbursementRecord[];
}

export const AVATAR_COLORS = [
  {id: 'evergreen', label: 'Sapin', hex: '#14532D'},
  {id: 'berry', label: 'Baie de Noël', hex: '#9F1239'},
  {id: 'saffron', label: 'Or Festif', hex: '#B45309'},
  {id: 'plum', label: 'Prune', hex: '#6B21A8'},
  {id: 'midnight', label: 'Nuit d’hiver', hex: '#1E3A8A'},
  {id: 'terracotta', label: 'Cannelle', hex: '#9A3412'},
] as const;

export const EVENT_TYPE_LABELS: Record<EventType, string> = {
  christmas: 'Noël',
  birthday: 'Anniversaire',
  other: 'Autre fête',
};
