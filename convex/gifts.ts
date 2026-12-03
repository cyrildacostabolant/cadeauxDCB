import {v} from 'convex/values';
import {mutation, query} from './_generated/server';

/**
 * Requête ciblée sur l'événement actif uniquement :
 * évite de souscrire aux événements archivés ou futurs et économise la bande passante.
 */
export const getEventWorkspace = query({
  args: {eventId: v.id('events')},
  handler: async (ctx, args) => {
    const [eventChildren, moneyGifts, wishItems, reimbursements] =
      await Promise.all([
        ctx.db
          .query('eventChildren')
          .withIndex('by_event', (q) => q.eq('eventId', args.eventId))
          .collect(),
        ctx.db
          .query('moneyGifts')
          .withIndex('by_event', (q) => q.eq('eventId', args.eventId))
          .collect(),
        ctx.db
          .query('wishItems')
          .withIndex('by_event', (q) => q.eq('eventId', args.eventId))
          .collect(),
        ctx.db
          .query('reimbursements')
          .withIndex('by_event', (q) => q.eq('eventId', args.eventId))
          .collect(),
      ]);

    const wishItemsWithUrls = await Promise.all(
      wishItems.map(async (item) => ({
        ...item,
        imageUrl: item.imageStorageId
          ? await ctx.storage.getUrl(item.imageStorageId)
          : null,
      })),
    );

    moneyGifts.sort((a, b) => b.date.localeCompare(a.date));
    wishItemsWithUrls.sort((a, b) => b.date.localeCompare(a.date));

    return {
      participantChildIds: eventChildren.map((ec) => ec.childId),
      moneyGifts,
      wishItems: wishItemsWithUrls,
      reimbursements,
    };
  },
});

export const generateUploadUrl = mutation({
  args: {},
  handler: async (ctx) => {
    return await ctx.storage.generateUploadUrl();
  },
});

export const addMoneyGift = mutation({
  args: {
    eventId: v.id('events'),
    childId: v.id('children'),
    date: v.string(),
    person: v.string(),
    amountCents: v.number(),
  },
  handler: async (ctx, args) => {
    const person = args.person.trim();
    if (!person) {
      throw new Error('Le nom de la personne est obligatoire.');
    }
    return await ctx.db.insert('moneyGifts', {
      eventId: args.eventId,
      childId: args.childId,
      date: args.date,
      person,
      amountCents: Math.max(0, Math.round(args.amountCents)),
    });
  },
});

export const updateMoneyGift = mutation({
  args: {
    id: v.id('moneyGifts'),
    date: v.string(),
    person: v.string(),
    amountCents: v.number(),
  },
  handler: async (ctx, args) => {
    const person = args.person.trim();
    if (!person) {
      throw new Error('Le nom de la personne est obligatoire.');
    }
    await ctx.db.patch(args.id, {
      date: args.date,
      person,
      amountCents: Math.max(0, Math.round(args.amountCents)),
    });
  },
});

export const deleteMoneyGift = mutation({
  args: {id: v.id('moneyGifts')},
  handler: async (ctx, args) => {
    await ctx.db.delete(args.id);
  },
});

export const addWishItem = mutation({
  args: {
    eventId: v.id('events'),
    childId: v.id('children'),
    date: v.string(),
    title: v.string(),
    estimatedPriceCents: v.number(),
    paidBy: v.optional(v.string()),
    paidPriceCents: v.optional(v.number()),
    imageStorageId: v.optional(v.id('_storage')),
  },
  handler: async (ctx, args) => {
    const title = args.title.trim();
    if (!title) {
      throw new Error("Le nom du cadeau souhaité est obligatoire.");
    }
    const cleanPaidBy = args.paidBy?.trim() || undefined;
    const estCents = Math.max(0, Math.round(args.estimatedPriceCents));
    return await ctx.db.insert('wishItems', {
      eventId: args.eventId,
      childId: args.childId,
      date: args.date,
      title,
      estimatedPriceCents: estCents,
      purchased: Boolean(cleanPaidBy),
      paidBy: cleanPaidBy,
      paidPriceCents:
        args.paidPriceCents !== undefined
          ? Math.max(0, Math.round(args.paidPriceCents))
          : cleanPaidBy
            ? estCents
            : undefined,
      imageStorageId: args.imageStorageId,
    });
  },
});

export const updateWishItem = mutation({
  args: {
    id: v.id('wishItems'),
    date: v.optional(v.string()),
    title: v.optional(v.string()),
    estimatedPriceCents: v.optional(v.number()),
    purchased: v.optional(v.boolean()),
    paidBy: v.optional(v.string()),
    clearPaidBy: v.optional(v.boolean()),
    paidPriceCents: v.optional(v.number()),
    imageStorageId: v.optional(v.id('_storage')),
    clearImage: v.optional(v.boolean()),
  },
  handler: async (ctx, args) => {
    const existing = await ctx.db.get(args.id);
    if (!existing) return;

    if ((args.clearImage || args.imageStorageId) && existing.imageStorageId) {
      if (existing.imageStorageId !== args.imageStorageId) {
        await ctx.storage.delete(existing.imageStorageId);
      }
    }

    const patch: {
      date?: string;
      title?: string;
      estimatedPriceCents?: number;
      purchased?: boolean;
      paidBy?: string;
      paidPriceCents?: number;
      imageStorageId?: typeof existing.imageStorageId;
    } = {};

    if (args.date !== undefined) patch.date = args.date;
    if (args.title !== undefined) {
      const trimmed = args.title.trim();
      if (!trimmed) throw new Error("Le nom du cadeau est obligatoire.");
      patch.title = trimmed;
    }
    if (args.estimatedPriceCents !== undefined) {
      patch.estimatedPriceCents = Math.max(0, Math.round(args.estimatedPriceCents));
    }
    if (args.clearPaidBy) {
      patch.paidBy = undefined;
      patch.paidPriceCents = undefined;
      patch.purchased = false;
    } else if (args.paidBy !== undefined) {
      const cleanPaidBy = args.paidBy.trim() || undefined;
      patch.paidBy = cleanPaidBy;
      patch.purchased = Boolean(cleanPaidBy);
      if (cleanPaidBy && existing.paidPriceCents === undefined && args.paidPriceCents === undefined) {
        patch.paidPriceCents =
          patch.estimatedPriceCents ?? existing.estimatedPriceCents;
      }
    } else if (args.purchased !== undefined) {
      patch.purchased = args.purchased;
    }

    if (args.paidPriceCents !== undefined) {
      patch.paidPriceCents = Math.max(0, Math.round(args.paidPriceCents));
    }

    if (args.clearImage) {
      patch.imageStorageId = undefined;
    } else if (args.imageStorageId !== undefined) {
      patch.imageStorageId = args.imageStorageId;
    }

    await ctx.db.patch(args.id, patch);
  },
});

export const deleteWishItem = mutation({
  args: {id: v.id('wishItems')},
  handler: async (ctx, args) => {
    const existing = await ctx.db.get(args.id);
    if (existing?.imageStorageId) {
      await ctx.storage.delete(existing.imageStorageId);
    }
    await ctx.db.delete(args.id);
  },
});

export const markReimbursementSettled = mutation({
  args: {
    eventId: v.id('events'),
    childId: v.id('children'),
    source: v.string(),
    settledAmountCents: v.number(),
    settledAt: v.string(),
  },
  handler: async (ctx, args) => {
    const existing = await ctx.db
      .query('reimbursements')
      .withIndex('by_event_child_source', (q) =>
        q
          .eq('eventId', args.eventId)
          .eq('childId', args.childId)
          .eq('source', args.source),
      )
      .first();

    const cleanAmount = Math.max(0, Math.round(args.settledAmountCents));
    if (existing) {
      await ctx.db.patch(existing._id, {
        settledAmountCents: cleanAmount,
        settledAt: args.settledAt,
      });
      return existing._id;
    }

    return await ctx.db.insert('reimbursements', {
      eventId: args.eventId,
      childId: args.childId,
      source: args.source,
      settledAmountCents: cleanAmount,
      settledAt: args.settledAt,
    });
  },
});

export const unmarkReimbursementSettled = mutation({
  args: {
    eventId: v.id('events'),
    childId: v.id('children'),
    source: v.string(),
  },
  handler: async (ctx, args) => {
    const existing = await ctx.db
      .query('reimbursements')
      .withIndex('by_event_child_source', (q) =>
        q
          .eq('eventId', args.eventId)
          .eq('childId', args.childId)
          .eq('source', args.source),
      )
      .first();
    if (existing) {
      await ctx.db.delete(existing._id);
    }
  },
});
