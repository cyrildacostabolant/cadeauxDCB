import {defineSchema, defineTable} from 'convex/server';
import {v} from 'convex/values';

export default defineSchema({
  children: defineTable({
    name: v.string(),
    birthDate: v.optional(v.string()),
    avatarColor: v.string(),
    notes: v.optional(v.string()),
  }),

  events: defineTable({
    title: v.string(),
    type: v.union(v.literal('christmas'), v.literal('birthday'), v.literal('other')),
    date: v.string(),
    year: v.number(),
  }).index('by_date', ['date']),

  eventChildren: defineTable({
    eventId: v.id('events'),
    childId: v.id('children'),
  })
    .index('by_event', ['eventId'])
    .index('by_event_child', ['eventId', 'childId'])
    .index('by_child', ['childId']),

  moneyGifts: defineTable({
    eventId: v.id('events'),
    childId: v.id('children'),
    date: v.string(),
    person: v.string(),
    amountCents: v.number(),
  })
    .index('by_event', ['eventId'])
    .index('by_event_child', ['eventId', 'childId']),

  wishItems: defineTable({
    eventId: v.id('events'),
    childId: v.id('children'),
    date: v.string(),
    title: v.string(),
    estimatedPriceCents: v.number(),
    purchased: v.boolean(),
    paidBy: v.optional(v.string()),
    paidPriceCents: v.optional(v.number()),
    imageStorageId: v.optional(v.id('_storage')),
  })
    .index('by_event', ['eventId'])
    .index('by_event_child', ['eventId', 'childId']),

  reimbursements: defineTable({
    eventId: v.id('events'),
    childId: v.id('children'),
    source: v.string(),
    settledAmountCents: v.number(),
    settledAt: v.string(),
  })
    .index('by_event', ['eventId'])
    .index('by_event_child', ['eventId', 'childId'])
    .index('by_event_child_source', ['eventId', 'childId', 'source']),
});
