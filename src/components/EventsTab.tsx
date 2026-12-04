import React, {useEffect, useMemo, useState} from 'react';
import {
  Cake,
  Calendar,
  Gift,
  Pencil,
  Plus,
  Printer,
  Trash2,
  TreePine,
  UserMinus,
  UserPlus,
  X,
} from 'lucide-react';
import {useGiftData} from '../context/GiftDataProvider';
import {
  EVENT_TYPE_LABELS,
  type ChildRecord,
  type EventRecord,
  type EventType,
} from '../types/gift';
import {
  formatDateFR,
  formatEuros,
  getInitials,
  todayISO,
} from '../utils/format';
import {MoneyGiftsTable} from './MoneyGiftsTable';
import {PrintSynthesisModal} from './PrintSynthesisModal';
import {ReimbursementSummary} from './ReimbursementSummary';
import {WishItemsTable} from './WishItemsTable';

interface EventsTabProps {
  onNavigateToChildren: () => void;
}

interface EventFormState {
  title: string;
  type: EventType;
  date: string;
}

const DEFAULT_EVENT_FORM: EventFormState = {
  title: '',
  type: 'christmas',
  date: `${new Date().getFullYear()}-12-25`,
};

function EventTypeIcon({
  type,
  className = 'w-4 h-4',
}: {
  type: EventType;
  className?: string;
}) {
  if (type === 'christmas') {
    return <TreePine className={`${className} text-[#14532D]`} />;
  }
  if (type === 'birthday') {
    return <Cake className={`${className} text-[#B45309]`} />;
  }
  return <Gift className={`${className} text-[#9F1239]`} />;
}

export const EventsTab: React.FC<EventsTabProps> = ({
  onNavigateToChildren,
}) => {
  const {
    childrenList,
    eventsList,
    selectedEventId,
    setSelectedEventId,
    workspace,
    isLoadingBootstrap,
    isLoadingWorkspace,
    createEvent,
    updateEvent,
    deleteEvent,
    addChildToEvent,
    removeChildFromEvent,
  } = useGiftData();

  const [typeFilter, setTypeFilter] = useState<'all' | EventType>('all');
  const [isEventFormOpen, setIsEventFormOpen] = useState(false);
  const [editingEvent, setEditingEvent] = useState<EventRecord | null>(null);
  const [eventForm, setEventForm] = useState<EventFormState>(DEFAULT_EVENT_FORM);
  const [eventSubmitting, setEventSubmitting] = useState(false);
  const [confirmDeleteEventId, setConfirmDeleteEventId] = useState<
    string | null
  >(null);

  const [selectedChildId, setSelectedChildId] = useState<string | null>(null);
  const [isAddChildOpen, setIsAddChildOpen] = useState(false);
  const [confirmRemoveChildId, setConfirmRemoveChildId] = useState<
    string | null
  >(null);
  const [isPrintModalOpen, setIsPrintModalOpen] = useState(false);

  const filteredEvents = useMemo(() => {
    if (typeFilter === 'all') return eventsList;
    return eventsList.filter((e) => e.type === typeFilter);
  }, [eventsList, typeFilter]);

  const activeEvent = useMemo(
    () => eventsList.find((e) => e._id === selectedEventId) ?? null,
    [eventsList, selectedEventId],
  );

  const childrenById = useMemo(() => {
    const map = new Map<string, ChildRecord>();
    for (const c of childrenList) map.set(c._id, c);
    return map;
  }, [childrenList]);

  const participantChildren = useMemo(() => {
    if (!workspace) return [];
    return workspace.participantChildIds
      .map((id) => childrenById.get(id))
      .filter((c): c is ChildRecord => Boolean(c));
  }, [workspace, childrenById]);

  const availableChildrenToAdd = useMemo(() => {
    const enrolledSet = new Set(workspace?.participantChildIds ?? []);
    return childrenList.filter((c) => !enrolledSet.has(c._id));
  }, [childrenList, workspace]);

  // Keep selectedChildId valid for current event
  useEffect(() => {
    if (participantChildren.length === 0) {
      setSelectedChildId(null);
      return;
    }
    if (
      !selectedChildId ||
      !participantChildren.some((c) => c._id === selectedChildId)
    ) {
      setSelectedChildId(participantChildren[0]._id);
    }
  }, [participantChildren, selectedChildId]);

  // Memoized event-wide & per-child totals computed from the single scoped event query
  const {eventTotals, perChildTotals} = useMemo(() => {
    const childStats = new Map<
      string,
      {received: number; wished: number; remaining: number}
    >();
    let totalReceived = 0;
    let totalWished = 0;

    for (const c of participantChildren) {
      childStats.set(c._id, {received: 0, wished: 0, remaining: 0});
    }

    if (workspace) {
      for (const g of workspace.moneyGifts) {
        totalReceived += g.amountCents;
        const entry = childStats.get(g.childId);
        if (entry) entry.received += g.amountCents;
      }
      for (const w of workspace.wishItems) {
        const effectiveCost = w.paidBy
          ? (w.paidPriceCents ?? w.estimatedPriceCents)
          : w.estimatedPriceCents;
        totalWished += effectiveCost;
        const entry = childStats.get(w.childId);
        if (entry) entry.wished += effectiveCost;
      }
    }

    for (const entry of childStats.values()) {
      entry.remaining = entry.received - entry.wished;
    }

    return {
      eventTotals: {
        received: totalReceived,
        wished: totalWished,
        remaining: totalReceived - totalWished,
      },
      perChildTotals: childStats,
    };
  }, [workspace, participantChildren]);

  const activeChild = useMemo(
    () => participantChildren.find((c) => c._id === selectedChildId) ?? null,
    [participantChildren, selectedChildId],
  );

  const activeChildMoneyGifts = useMemo(() => {
    if (!workspace || !activeChild) return [];
    return workspace.moneyGifts.filter((g) => g.childId === activeChild._id);
  }, [workspace, activeChild]);

  const activeChildWishes = useMemo(() => {
    if (!workspace || !activeChild) return [];
    return workspace.wishItems.filter((w) => w.childId === activeChild._id);
  }, [workspace, activeChild]);

  const activeChildReimbursements = useMemo(() => {
    if (!workspace || !activeChild) return [];
    return (workspace.reimbursements ?? []).filter(
      (r) => r.childId === activeChild._id,
    );
  }, [workspace, activeChild]);

  const activeStats = activeChild
    ? perChildTotals.get(activeChild._id) ?? {
        received: 0,
        wished: 0,
        remaining: 0,
      }
    : {received: 0, wished: 0, remaining: 0};

  const budgetUsagePercent =
    activeStats.received > 0
      ? Math.min(
          100,
          Math.round((activeStats.wished / activeStats.received) * 100),
        )
      : activeStats.wished > 0
        ? 100
        : 0;

  const openCreateEvent = () => {
    setEditingEvent(null);
    const nextYear = new Date().getFullYear();
    setEventForm({
      title: `Noël ${nextYear}`,
      type: 'christmas',
      date: `${nextYear}-12-25`,
    });
    setIsEventFormOpen(true);
  };

  const openEditEvent = (ev: EventRecord) => {
    setEditingEvent(ev);
    setEventForm({
      title: ev.title,
      type: ev.type,
      date: ev.date,
    });
    setIsEventFormOpen(true);
  };

  const handleSaveEvent = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!eventForm.title.trim()) return;
    setEventSubmitting(true);
    try {
      const dateStr = eventForm.date || todayISO();
      const year =
        Number.parseInt(dateStr.slice(0, 4), 10) || new Date().getFullYear();
      if (editingEvent) {
        await updateEvent({
          id: editingEvent._id,
          title: eventForm.title,
          type: eventForm.type,
          date: dateStr,
          year,
        });
      } else {
        await createEvent({
          title: eventForm.title,
          type: eventForm.type,
          date: dateStr,
          year,
        });
      }
      setIsEventFormOpen(false);
      setEditingEvent(null);
    } finally {
      setEventSubmitting(false);
    }
  };

  return (
    <div className="max-w-[1380px] mx-auto px-3 sm:px-6 py-4 sm:py-8">
      {/* Smartphone compact event bar */}
      <div className="lg:hidden mb-4 rounded-xl bg-white border border-[#E5E0D5] p-3 space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1 bg-[#F3EFE7] p-0.5 rounded-lg">
            {(
              [
                {key: 'all', label: 'Tous'},
                {key: 'christmas', label: 'Noël'},
                {key: 'birthday', label: 'Anniv.'},
              ] as const
            ).map((tab) => (
              <button
                key={tab.key}
                type="button"
                onClick={() => setTypeFilter(tab.key)}
                className={`py-1 px-2.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                  typeFilter === tab.key
                    ? 'bg-white text-[#14332B] font-semibold shadow-xs'
                    : 'text-[#5C6660]'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={openCreateEvent}
            className="min-h-[36px] inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#14332B] text-white text-xs font-medium hover:bg-[#1D473C] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            Créer
          </button>
        </div>

        {isLoadingBootstrap ? (
          <div className="h-11 rounded-lg bg-[#EFECE4] animate-pulse" />
        ) : filteredEvents.length === 0 ? (
          <p className="py-2 text-center text-xs text-[#5C6660]">
            {eventsList.length === 0
              ? 'Aucun événement créé.'
              : 'Aucun événement dans cette catégorie.'}
          </p>
        ) : (
          <div className="flex items-center gap-2 overflow-x-auto pb-1">
            {filteredEvents.map((ev) => {
              const isSelected = ev._id === selectedEventId;
              return (
                <button
                  key={ev._id}
                  type="button"
                  onClick={() => {
                    setSelectedEventId(ev._id);
                    setConfirmDeleteEventId(null);
                  }}
                  className={`min-h-[40px] inline-flex items-center gap-2 px-3 py-1.5 rounded-lg border text-left transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    isSelected
                      ? 'bg-[#14332B] border-[#14332B] text-white'
                      : 'bg-[#FAF9F6] border-[#E5E0D5] text-[#18221E]'
                  }`}
                >
                  <EventTypeIcon
                    type={ev.type}
                    className={`w-3.5 h-3.5 ${isSelected ? '!text-white' : ''}`}
                  />
                  <span className="text-xs font-semibold">{ev.title}</span>
                </button>
              );
            })}
          </div>
        )}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 sm:gap-6 items-start">
        {/* Desktop Left Sidebar: Events List */}
        <aside className="hidden lg:block lg:col-span-3 rounded-xl bg-white border border-[#E5E0D5] overflow-hidden">
          <div className="p-4 border-b border-[#E5E0D5] flex items-center justify-between gap-3">
            <h2 className="font-display text-lg font-semibold text-[#14332B]">
              Événements
            </h2>
            <button
              type="button"
              onClick={openCreateEvent}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#14332B] text-white text-xs font-medium hover:bg-[#1D473C] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              Créer
            </button>
          </div>

          {/* Type filter */}
          <div className="px-3 pt-3 pb-2 flex items-center gap-1">
            {(
              [
                {key: 'all', label: 'Tous'},
                {key: 'christmas', label: 'Noël'},
                {key: 'birthday', label: 'Anniv.'},
              ] as const
            ).map((tab) => (
              <button
                key={tab.key}
                type="button"
                onClick={() => setTypeFilter(tab.key)}
                className={`flex-1 py-1.5 px-2 rounded-md text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                  typeFilter === tab.key
                    ? 'bg-[#F3EFE7] text-[#14332B] font-semibold'
                    : 'text-[#5C6660] hover:text-[#18221E]'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          {/* Events items */}
          <div className="p-2 space-y-1 max-h-[60vh] overflow-y-auto">
            {isLoadingBootstrap ? (
              <div className="space-y-2 p-2">
                {[1, 2].map((i) => (
                  <div
                    key={i}
                    className="h-14 rounded-lg bg-[#EFECE4] animate-pulse"
                  />
                ))}
              </div>
            ) : filteredEvents.length === 0 ? (
              <p className="py-6 px-3 text-center text-xs text-[#5C6660]">
                {eventsList.length === 0
                  ? 'Aucun événement créé.'
                  : 'Aucun événement dans cette catégorie.'}
              </p>
            ) : (
              filteredEvents.map((ev) => {
                const isSelected = ev._id === selectedEventId;
                const isConfirmingDel = confirmDeleteEventId === ev._id;
                return (
                  <div
                    key={ev._id}
                    className={`group rounded-lg border transition-colors ${
                      isSelected
                        ? 'bg-[#14332B] border-[#14332B] text-white'
                        : 'bg-white border-transparent hover:bg-[#FAF9F6] text-[#18221E]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 px-3 py-2.5">
                      <button
                        type="button"
                        onClick={() => setSelectedEventId(ev._id)}
                        className="flex-1 flex items-start gap-2.5 text-left min-w-0 cursor-pointer"
                      >
                        <span
                          className={`mt-0.5 w-7 h-7 rounded-md flex items-center justify-center shrink-0 ${
                            isSelected ? 'bg-white/15' : 'bg-[#F3EFE7]'
                          }`}
                        >
                          <EventTypeIcon
                            type={ev.type}
                            className={`w-4 h-4 ${
                              isSelected ? '!text-white' : ''
                            }`}
                          />
                        </span>
                        <div className="min-w-0">
                          <div className="text-sm font-semibold truncate">
                            {ev.title}
                          </div>
                          <div
                            className={`text-xs tabular-nums ${
                              isSelected ? 'text-white/75' : 'text-[#5C6660]'
                            }`}
                          >
                            {EVENT_TYPE_LABELS[ev.type]} · {formatDateFR(ev.date)}
                          </div>
                        </div>
                      </button>

                      {!isConfirmingDel && (
                        <div className="flex items-center gap-0.5 shrink-0">
                          <button
                            type="button"
                            onClick={() => openEditEvent(ev)}
                            title="Modifier l'événement"
                            className={`p-1 rounded transition-colors cursor-pointer ${
                              isSelected
                                ? 'text-white/75 hover:text-white hover:bg-white/10'
                                : 'text-[#747E78] hover:text-[#14332B] hover:bg-[#F3EFE7]'
                            }`}
                          >
                            <Pencil className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteEventId(ev._id)}
                            title="Supprimer l'événement"
                            className={`p-1 rounded transition-colors cursor-pointer ${
                              isSelected
                                ? 'text-white/75 hover:text-white hover:bg-white/10'
                                : 'text-[#747E78] hover:text-[#B91C1C] hover:bg-[#FEF2F2]'
                            }`}
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      )}
                    </div>

                    {isConfirmingDel && (
                      <div className="px-3 pb-2.5 flex items-center justify-between gap-2 text-xs">
                        <span
                          className={
                            isSelected ? 'text-white/90' : 'text-[#9F1239]'
                          }
                        >
                          Tout supprimer ?
                        </span>
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={async () => {
                              await deleteEvent(ev._id);
                              setConfirmDeleteEventId(null);
                            }}
                            className="px-2 py-1 rounded bg-[#B91C1C] text-white font-medium cursor-pointer"
                          >
                            Oui
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteEventId(null)}
                            className={`px-2 py-1 rounded border cursor-pointer ${
                              isSelected
                                ? 'border-white/30 text-white'
                                : 'border-[#D8D2C5] text-[#35403A]'
                            }`}
                          >
                            Non
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                );
              })
            )}
          </div>
        </aside>

        {/* Main Event Workspace */}
        <main className="lg:col-span-9 space-y-6">
          {/* Create / Edit Event Modal */}
          {isEventFormOpen && (
            <div
              className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4"
              onClick={() => setIsEventFormOpen(false)}
              role="dialog"
              aria-modal="true"
              aria-labelledby="event-modal-title"
            >
              <form
                onSubmit={handleSaveEvent}
                onClick={(e) => e.stopPropagation()}
                className="w-full max-w-md rounded-xl bg-white border border-[#E5E0D5] p-6 shadow-xl space-y-4"
              >
                <div className="flex items-center justify-between">
                  <h2
                    id="event-modal-title"
                    className="font-display text-lg font-semibold text-[#14332B]"
                  >
                    {editingEvent
                      ? `Modifier « ${editingEvent.title} »`
                      : 'Nouvel événement'}
                  </h2>
                  <button
                    type="button"
                    onClick={() => setIsEventFormOpen(false)}
                    aria-label="Fermer"
                    className="p-1.5 rounded-lg text-[#5C6660] hover:bg-[#F3EFE7] cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

                <div>
                  <label
                    htmlFor="event-title-input"
                    className="block text-xs font-semibold text-[#35403A] mb-1.5"
                  >
                    Nom de l’événement *
                  </label>
                  <input
                    id="event-title-input"
                    type="text"
                    required
                    value={eventForm.title}
                    onChange={(e) =>
                      setEventForm({...eventForm, title: e.target.value})
                    }
                    placeholder="Ex : Noël 2026, Anniversaires 2027..."
                    className="w-full rounded-lg border border-[#D8D2C5] px-3 py-2 text-sm text-[#18221E] focus:outline-none focus:border-[#14332B]"
                    autoFocus
                  />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label
                      htmlFor="event-type-select"
                      className="block text-xs font-semibold text-[#35403A] mb-1.5"
                    >
                      Occasion
                    </label>
                    <select
                      id="event-type-select"
                      value={eventForm.type}
                      onChange={(e) =>
                        setEventForm({
                          ...eventForm,
                          type: e.target.value as EventType,
                        })
                      }
                      className="w-full rounded-lg border border-[#D8D2C5] bg-white px-3 py-2 text-sm text-[#18221E] focus:outline-none focus:border-[#14332B]"
                    >
                      <option value="christmas">Noël</option>
                      <option value="birthday">Anniversaire</option>
                      <option value="other">Autre fête</option>
                    </select>
                  </div>

                  <div>
                    <label
                      htmlFor="event-date-input"
                      className="block text-xs font-semibold text-[#35403A] mb-1.5"
                    >
                      Date
                    </label>
                    <input
                      id="event-date-input"
                      type="date"
                      value={eventForm.date}
                      onChange={(e) =>
                        setEventForm({...eventForm, date: e.target.value})
                      }
                      className="w-full rounded-lg border border-[#D8D2C5] px-3 py-2 text-sm text-[#18221E] tabular-nums focus:outline-none focus:border-[#14332B]"
                    />
                  </div>
                </div>

                <div className="pt-2 flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setIsEventFormOpen(false)}
                    className="px-4 py-2 rounded-lg border border-[#E5E0D5] text-sm font-medium text-[#35403A] hover:bg-[#F3EFE7] cursor-pointer"
                  >
                    Annuler
                  </button>
                  <button
                    type="submit"
                    disabled={eventSubmitting}
                    className="px-4 py-2 rounded-lg bg-[#14332B] text-white text-sm font-medium hover:bg-[#1D473C] disabled:opacity-60 cursor-pointer"
                  >
                    {eventSubmitting ? 'Enregistrement...' : 'Enregistrer'}
                  </button>
                </div>
              </form>
            </div>
          )}

          {!activeEvent ? (
            /* Welcome / Empty State with Festive Illustration */
            <div className="rounded-xl bg-white border border-[#E5E0D5] overflow-hidden grid grid-cols-1 md:grid-cols-12 items-stretch">
              <div className="md:col-span-7 p-7 sm:p-9 flex flex-col justify-center">
                <h1 className="font-display text-2xl sm:text-3xl font-semibold text-[#14332B] leading-tight text-balance">
                  Préparez vos cadeaux de Noël et d’anniversaire sereinement
                </h1>
                <p className="mt-3 text-sm sm:text-base text-[#5C6660] leading-relaxed">
                  Créez un événement (Noël 2026, Anniversaires 2027…), ajoutez
                  vos enfants, suivez l’argent reçu en cadeaux et comparez-le
                  avec leurs envies illustrées en un coup d’œil.
                </p>
                <div className="mt-6 flex flex-wrap items-center gap-3">
                  <button
                    type="button"
                    onClick={openCreateEvent}
                    className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#9F1239] text-white text-sm font-medium hover:bg-[#881337] transition-colors cursor-pointer"
                  >
                    <Plus className="w-4 h-4" />
                    Créer mon premier événement
                  </button>
                  {childrenList.length === 0 && (
                    <button
                      type="button"
                      onClick={onNavigateToChildren}
                      className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg border border-[#D8D2C5] text-sm font-medium text-[#14332B] hover:bg-[#F3EFE7] transition-colors cursor-pointer"
                    >
                      <UserPlus className="w-4 h-4" />
                      Ajouter d’abord mes enfants
                    </button>
                  )}
                </div>
              </div>
              <div className="md:col-span-5 bg-[#F3EFE7] min-h-[220px] relative">
                <img
                  src="/src/assets/images/festive_celebration_banner_1796309344735.jpg"
                  alt="Paquets cadeaux de Noël et d'anniversaire"
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
              </div>
            </div>
          ) : (
            <>
              {/* Active Event Header & Global Totals */}
              <div className="rounded-xl bg-white border border-[#E5E0D5] p-4 sm:p-6">
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-start gap-3 sm:gap-3.5 min-w-0">
                      <div className="w-10 h-10 sm:w-11 sm:h-11 rounded-xl bg-[#F3EFE7] flex items-center justify-center shrink-0">
                        <EventTypeIcon
                          type={activeEvent.type}
                          className="w-5 h-5 sm:w-5.5 sm:h-5.5"
                        />
                      </div>
                      <div className="min-w-0">
                        <h1 className="font-display text-xl sm:text-2xl font-semibold text-[#14332B] tracking-tight truncate">
                          {activeEvent.title}
                        </h1>
                        <div className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-[#5C6660] tabular-nums">
                          <span>{EVENT_TYPE_LABELS[activeEvent.type]}</span>
                          <span aria-hidden="true">·</span>
                          <span className="inline-flex items-center gap-1">
                            <Calendar className="w-3.5 h-3.5" />
                            {formatDateFR(activeEvent.date)}
                          </span>
                          <span aria-hidden="true">·</span>
                          <span>
                            {participantChildren.length}{' '}
                            {participantChildren.length > 1
                              ? 'enfants'
                              : 'enfant'}
                          </span>
                        </div>
                      </div>
                    </div>

                    {/* Mobile Edit/Delete event quick actions */}
                    <div className="lg:hidden flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => openEditEvent(activeEvent)}
                        aria-label="Modifier l'événement"
                        className="p-2 rounded-lg text-[#5C6660] hover:bg-[#F3EFE7] hover:text-[#14332B] cursor-pointer"
                      >
                        <Pencil className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setConfirmDeleteEventId(
                            confirmDeleteEventId === activeEvent._id
                              ? null
                              : activeEvent._id,
                          )
                        }
                        aria-label="Supprimer l'événement"
                        className="p-2 rounded-lg text-[#5C6660] hover:bg-[#FEF2F2] hover:text-[#B91C1C] cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>

                  {/* Mobile inline delete confirmation for active event */}
                  {confirmDeleteEventId === activeEvent._id && (
                    <div className="lg:hidden flex items-center justify-between gap-2 rounded-lg bg-[#FEF2F2] border border-[#FECACA] px-3 py-2 text-xs">
                      <span className="font-medium text-[#9F1239]">
                        Supprimer « {activeEvent.title} » ?
                      </span>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={async () => {
                            await deleteEvent(activeEvent._id);
                            setConfirmDeleteEventId(null);
                          }}
                          className="px-2.5 py-1.5 rounded bg-[#B91C1C] text-white font-medium cursor-pointer"
                        >
                          Oui
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteEventId(null)}
                          className="px-2.5 py-1.5 rounded border border-[#D8D2C5] bg-white text-[#35403A] cursor-pointer"
                        >
                          Non
                        </button>
                      </div>
                    </div>
                  )}

                  {/* Global Event Totals + A4 Print Action */}
                  <div className="flex flex-wrap items-center justify-between md:justify-end gap-4 sm:gap-6 pt-3 md:pt-0 border-t md:border-t-0 border-[#EFECE4]">
                    <div className="grid grid-cols-3 gap-4 sm:flex sm:items-center sm:gap-6 w-full sm:w-auto">
                      <div>
                        <div className="text-[11px] sm:text-xs text-[#5C6660]">
                          Cagnotte
                        </div>
                        <div className="text-sm sm:text-base font-mono font-semibold tabular-nums text-[#14532D]">
                          {formatEuros(eventTotals.received)}
                        </div>
                      </div>
                      <div>
                        <div className="text-[11px] sm:text-xs text-[#5C6660]">
                          Envies
                        </div>
                        <div className="text-sm sm:text-base font-mono font-semibold tabular-nums text-[#18221E]">
                          {formatEuros(eventTotals.wished)}
                        </div>
                      </div>
                      <div>
                        <div className="text-[11px] sm:text-xs text-[#5C6660]">
                          Reste
                        </div>
                        <div
                          className={`text-sm sm:text-base font-mono font-semibold tabular-nums ${
                            eventTotals.remaining >= 0
                              ? 'text-[#14532D]'
                              : 'text-[#B91C1C]'
                          }`}
                        >
                          {formatEuros(eventTotals.remaining)}
                        </div>
                      </div>
                    </div>

                    {participantChildren.length > 0 && (
                      <button
                        type="button"
                        onClick={() => setIsPrintModalOpen(true)}
                        className="w-full sm:w-auto min-h-[40px] sm:min-h-0 inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-lg border border-[#14332B]/25 bg-[#FAF9F6] text-xs sm:text-sm font-medium text-[#14332B] hover:bg-[#14332B] hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                      >
                        <Printer className="w-4 h-4 shrink-0" />
                        Synthèse A4
                      </button>
                    )}
                  </div>
                </div>

                {/* Participant Children Bar */}
                <div className="mt-5 pt-4 border-t border-[#EFECE4] flex flex-wrap items-center justify-between gap-3">
                  <div className="flex flex-wrap items-center gap-2">
                    {participantChildren.map((child) => {
                      const isActive = child._id === activeChild?._id;
                      const stats = perChildTotals.get(child._id);
                      return (
                        <button
                          key={child._id}
                          type="button"
                          onClick={() => {
                            setSelectedChildId(child._id);
                            setConfirmRemoveChildId(null);
                          }}
                          className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-lg text-sm font-medium border transition-colors whitespace-nowrap cursor-pointer ${
                            isActive
                              ? 'bg-[#14332B] border-[#14332B] text-white'
                              : 'bg-[#FAF9F6] border-[#E5E0D5] text-[#18221E] hover:border-[#14332B]/40'
                          }`}
                        >
                          <span
                            className="w-5 h-5 rounded-full text-[10px] font-semibold text-white flex items-center justify-center shrink-0"
                            style={{backgroundColor: child.avatarColor}}
                          >
                            {getInitials(child.name)}
                          </span>
                          <span>{child.name}</span>
                          {stats && (
                            <span
                              className={`text-xs font-mono tabular-nums ${
                                isActive ? 'text-white/80' : 'text-[#5C6660]'
                              }`}
                            >
                              ({formatEuros(stats.remaining)})
                            </span>
                          )}
                        </button>
                      );
                    })}

                    {/* Add pre-registered child dropdown */}
                    <div className="relative">
                      <button
                        type="button"
                        onClick={() => setIsAddChildOpen((prev) => !prev)}
                        className="min-h-[38px] sm:min-h-0 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-dashed border-[#C8C0B0] text-xs font-medium text-[#35403A] hover:border-[#14332B] hover:text-[#14332B] transition-colors whitespace-nowrap cursor-pointer"
                      >
                        <UserPlus className="w-3.5 h-3.5" />
                        Ajouter un enfant
                      </button>

                      {isAddChildOpen && (
                        <div className="absolute left-0 mt-1.5 w-64 max-w-[calc(100vw-3rem)] rounded-xl bg-white border border-[#E5E0D5] shadow-lg z-20 py-1.5">
                          {childrenList.length === 0 ? (
                            <div className="p-3 text-xs text-[#5C6660] space-y-2">
                              <p>
                                Aucun enfant n’est encore enregistré dans votre
                                liste.
                              </p>
                              <button
                                type="button"
                                onClick={() => {
                                  setIsAddChildOpen(false);
                                  onNavigateToChildren();
                                }}
                                className="w-full py-1.5 px-3 rounded-lg bg-[#14332B] text-white font-medium text-center cursor-pointer"
                              >
                                Aller à Liste des enfants
                              </button>
                            </div>
                          ) : availableChildrenToAdd.length === 0 ? (
                            <div className="p-3 text-xs text-[#5C6660] space-y-2">
                              <p>
                                Tous vos enfants enregistrés participent déjà à
                                cet événement.
                              </p>
                              <button
                                type="button"
                                onClick={() => {
                                  setIsAddChildOpen(false);
                                  onNavigateToChildren();
                                }}
                                className="text-[#14332B] font-medium hover:underline cursor-pointer"
                              >
                                Gérer la liste des enfants &rarr;
                              </button>
                            </div>
                          ) : (
                            availableChildrenToAdd.map((child) => (
                              <button
                                key={child._id}
                                type="button"
                                onClick={async () => {
                                  await addChildToEvent({
                                    eventId: activeEvent._id,
                                    childId: child._id,
                                  });
                                  setSelectedChildId(child._id);
                                  setIsAddChildOpen(false);
                                }}
                                className="w-full px-3 py-2 flex items-center gap-2.5 text-left text-sm text-[#18221E] hover:bg-[#FAF9F6] cursor-pointer"
                              >
                                <span
                                  className="w-6 h-6 rounded-full text-[10px] font-semibold text-white flex items-center justify-center shrink-0"
                                  style={{backgroundColor: child.avatarColor}}
                                >
                                  {getInitials(child.name)}
                                </span>
                                <span className="truncate">{child.name}</span>
                              </button>
                            ))
                          )}
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Remove active child from event */}
                  {activeChild && (
                    <div className="shrink-0">
                      {confirmRemoveChildId === activeChild._id ? (
                        <div className="inline-flex items-center gap-2 text-xs">
                          <span className="text-[#9F1239]">
                            Retirer {activeChild.name} de l’événement ?
                          </span>
                          <button
                            type="button"
                            onClick={async () => {
                              await removeChildFromEvent({
                                eventId: activeEvent._id,
                                childId: activeChild._id,
                              });
                              setConfirmRemoveChildId(null);
                            }}
                            className="px-2 py-1 rounded bg-[#B91C1C] text-white font-medium cursor-pointer"
                          >
                            Confirmer
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmRemoveChildId(null)}
                            className="px-2 py-1 rounded border border-[#D8D2C5] text-[#35403A] cursor-pointer"
                          >
                            Annuler
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() =>
                            setConfirmRemoveChildId(activeChild._id)
                          }
                          className="inline-flex items-center gap-1 text-xs text-[#747E78] hover:text-[#B91C1C] transition-colors cursor-pointer"
                        >
                          <UserMinus className="w-3.5 h-3.5" />
                          Retirer {activeChild.name}
                        </button>
                      )}
                    </div>
                  )}
                </div>
              </div>

              {/* Loading Workspace */}
              {isLoadingWorkspace ? (
                <div className="space-y-4">
                  <div className="h-24 rounded-xl bg-white border border-[#E5E0D5] animate-pulse" />
                  <div className="h-48 rounded-xl bg-white border border-[#E5E0D5] animate-pulse" />
                </div>
              ) : !activeChild ? (
                <div className="rounded-xl bg-white border border-[#E5E0D5] p-8 text-center">
                  <h3 className="font-display text-lg font-semibold text-[#14332B]">
                    Ajoutez un enfant à « {activeEvent.title} »
                  </h3>
                  <p className="mt-1.5 text-sm text-[#5C6660] max-w-md mx-auto">
                    {childrenList.length === 0
                      ? 'Vous devez d’abord enregistrer vos enfants dans l’onglet Liste des enfants.'
                      : 'Cliquez sur « Ajouter un enfant » ci-dessus pour associer un enfant à cet événement et suivre sa cagnotte et ses envies.'}
                  </p>
                  {childrenList.length === 0 && (
                    <button
                      type="button"
                      onClick={onNavigateToChildren}
                      className="mt-4 inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#14332B] text-white text-sm font-medium hover:bg-[#1D473C] cursor-pointer"
                    >
                      <UserPlus className="w-4 h-4" />
                      Enregistrer mes enfants
                    </button>
                  )}
                </div>
              ) : (
                <>
                  {/* Active Child 3-Metric Budget Strip */}
                  <div className="rounded-xl bg-white border border-[#E5E0D5] p-5">
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-6">
                      <div>
                        <div className="text-xs font-medium text-[#5C6660]">
                          Argent reçu ({activeChild.name})
                        </div>
                        <div className="mt-1 text-2xl font-mono font-semibold tabular-nums text-[#14532D]">
                          {formatEuros(activeStats.received)}
                        </div>
                      </div>

                      <div>
                        <div className="text-xs font-medium text-[#5C6660]">
                          Envies estimées
                        </div>
                        <div className="mt-1 text-2xl font-mono font-semibold tabular-nums text-[#18221E]">
                          {formatEuros(activeStats.wished)}
                        </div>
                      </div>

                      <div>
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-medium text-[#5C6660]">
                            Budget restant
                          </span>
                          <span
                            className={`text-xs font-semibold ${
                              activeStats.remaining >= 0
                                ? 'text-[#14532D]'
                                : 'text-[#B91C1C]'
                            }`}
                          >
                            {activeStats.remaining >= 0
                              ? 'Disponible'
                              : 'Dépassement'}
                          </span>
                        </div>
                        <div
                          className={`mt-1 text-2xl font-mono font-semibold tabular-nums ${
                            activeStats.remaining >= 0
                              ? 'text-[#14532D]'
                              : 'text-[#B91C1C]'
                          }`}
                        >
                          {formatEuros(activeStats.remaining)}
                        </div>
                      </div>
                    </div>

                    {/* Budget progress bar */}
                    <div className="mt-4">
                      <div className="h-2 w-full rounded-full bg-[#EFECE4] overflow-hidden">
                        <div
                          className={`h-full transition-all duration-200 ${
                            activeStats.remaining >= 0
                              ? 'bg-[#14532D]'
                              : 'bg-[#B91C1C]'
                          }`}
                          style={{width: `${budgetUsagePercent}%`}}
                        />
                      </div>
                      <div className="mt-1.5 flex items-center justify-between text-xs text-[#5C6660] tabular-nums">
                        <span>
                          Budget utilisé à {budgetUsagePercent} %
                        </span>
                        {activeChild.notes && (
                          <span className="truncate max-w-md">
                            Mémo : {activeChild.notes}
                          </span>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* Tableau 1: Argent reçu */}
                  <MoneyGiftsTable
                    eventId={activeEvent._id}
                    childId={activeChild._id}
                    childName={activeChild.name}
                    gifts={activeChildMoneyGifts}
                    totalReceivedCents={activeStats.received}
                  />

                  {/* Tableau 2: Cadeaux souhaités + images */}
                  <WishItemsTable
                    eventId={activeEvent._id}
                    childId={activeChild._id}
                    childName={activeChild.name}
                    wishes={activeChildWishes}
                    totalReceivedCents={activeStats.received}
                    totalWishedCents={activeStats.wished}
                  />

                  {/* Bilan des remboursements par source */}
                  <ReimbursementSummary
                    eventId={activeEvent._id}
                    childId={activeChild._id}
                    childName={activeChild.name}
                    gifts={activeChildMoneyGifts}
                    wishes={activeChildWishes}
                    reimbursements={activeChildReimbursements}
                  />
                </>
              )}

              {/* A4 Print Synthesis Modal */}
              <PrintSynthesisModal
                open={isPrintModalOpen}
                onClose={() => setIsPrintModalOpen(false)}
                event={activeEvent}
                participantChildren={participantChildren}
                activeChildId={activeChild?._id ?? null}
                moneyGifts={workspace?.moneyGifts ?? []}
                wishItems={workspace?.wishItems ?? []}
                reimbursements={workspace?.reimbursements ?? []}
              />
            </>
          )}
        </main>
      </div>
    </div>
  );
};
