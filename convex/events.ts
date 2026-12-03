import {v} from 'convex/values';
import {mutation} from './_generated/server';

export const createEvent = mutation({
  args: {
    title: v.string(),
    type: v.union(v.literal('christmas'), v.literal('birthday'), v.literal('other')),
    date: v.string(),
    year: v.number(),
  },
  handler: async (ctx, args) => {
    const trimmedTitle = args.title.trim();
    if (!trimmedTitle) {
      throw new Error("Le nom de l'événement est obligatoire.");
    }
    return await ctx.db.insert('events', {
      title: trimmedTitle,
      type: args.type,
      date: args.date,
      year: args.year,
    });
  },
});

export const updateEvent = mutation({
  args: {
    id: v.id('events'),
    title: v.string(),
    type: v.union(v.literal('christmas'), v.literal('birthday'), v.literal('other')),
    date: v.string(),
    year: v.number(),
  },
  handler: async (ctx, args) => {
    const trimmedTitle = args.title.trim();
    if (!trimmedTitle) {
      throw new Error("Le nom de l'événement est obligatoire.");
    }
    await ctx.db.patch(args.id, {
      title: trimmedTitle,
      type: args.type,
      date: args.date,
      year: args.year,
    });
  },
});

export const deleteEvent = mutation({
  args: {id: v.id('events')},
  handler: async (ctx, args) => {
    const [memberships, gifts, wishes, reimbursements] = await Promise.all([
      ctx.db
        .query('eventChildren')
        .withIndex('by_event', (q) => q.eq('eventId', args.id))
        .collect(),
      ctx.db
        .query('moneyGifts')
        .withIndex('by_event', (q) => q.eq('eventId', args.id))
        .collect(),
      ctx.db
        .query('wishItems')
        .withIndex('by_event', (q) => q.eq('eventId', args.id))
        .collect(),
      ctx.db
        .query('reimbursements')
        .withIndex('by_event', (q) => q.eq('eventId', args.id))
        .collect(),
    ]);

    for (const gift of gifts) {
      await ctx.db.delete(gift._id);
    }
    for (const wish of wishes) {
      if (wish.imageStorageId) {
        await ctx.storage.delete(wish.imageStorageId);
      }
      await ctx.db.delete(wish._id);
    }
    for (const r of reimbursements) {
      await ctx.db.delete(r._id);
    }
    for (const membership of memberships) {
      await ctx.db.delete(membership._id);
    }
    await ctx.db.delete(args.id);
  },
});

export const addChildToEvent = mutation({
  args: {
    eventId: v.id('events'),
    childId: v.id('children'),
  },
  handler: async (ctx, args) => {
    const existing = await ctx.db
      .query('eventChildren')
      .withIndex('by_event_child', (q) =>
        q.eq('eventId', args.eventId).eq('childId', args.childId),
      )
      .first();

    if (existing) {
      return existing._id;
    }

    return await ctx.db.insert('eventChildren', {
      eventId: args.eventId,
      childId: args.childId,
    });
  },
});

export const removeChildFromEvent = mutation({
  args: {
    eventId: v.id('events'),
    childId: v.id('children'),
  },
  handler: async (ctx, args) => {
    const [membership, gifts, wishes, reimbursements] = await Promise.all([
      ctx.db
        .query('eventChildren')
        .withIndex('by_event_child', (q) =>
          q.eq('eventId', args.eventId).eq('childId', args.childId),
        )
        .first(),
      ctx.db
        .query('moneyGifts')
        .withIndex('by_event_child', (q) =>
          q.eq('eventId', args.eventId).eq('childId', args.childId),
        )
        .collect(),
      ctx.db
        .query('wishItems')
        .withIndex('by_event_child', (q) =>
          q.eq('eventId', args.eventId).eq('childId', args.childId),
        )
        .collect(),
      ctx.db
        .query('reimbursements')
        .withIndex('by_event_child', (q) =>
          q.eq('eventId', args.eventId).eq('childId', args.childId),
        )
        .collect(),
    ]);

    for (const gift of gifts) {
      await ctx.db.delete(gift._id);
    }
    for (const wish of wishes) {
      if (wish.imageStorageId) {
        await ctx.storage.delete(wish.imageStorageId);
      }
      await ctx.db.delete(wish._id);
    }
    for (const r of reimbursements) {
      await ctx.db.delete(r._id);
    }
    if (membership) {
      await ctx.db.delete(membership._id);
    }
  },
});
