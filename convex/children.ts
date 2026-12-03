import {v} from 'convex/values';
import {mutation} from './_generated/server';

export const createChild = mutation({
  args: {
    name: v.string(),
    birthDate: v.optional(v.string()),
    avatarColor: v.string(),
    notes: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const trimmedName = args.name.trim();
    if (!trimmedName) {
      throw new Error("Le prénom de l'enfant est obligatoire.");
    }
    return await ctx.db.insert('children', {
      name: trimmedName,
      birthDate: args.birthDate || undefined,
      avatarColor: args.avatarColor,
      notes: args.notes?.trim() || undefined,
    });
  },
});

export const updateChild = mutation({
  args: {
    id: v.id('children'),
    name: v.string(),
    birthDate: v.optional(v.string()),
    avatarColor: v.string(),
    notes: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const trimmedName = args.name.trim();
    if (!trimmedName) {
      throw new Error("Le prénom de l'enfant est obligatoire.");
    }
    await ctx.db.patch(args.id, {
      name: trimmedName,
      birthDate: args.birthDate || undefined,
      avatarColor: args.avatarColor,
      notes: args.notes?.trim() || undefined,
    });
  },
});

export const deleteChild = mutation({
  args: {id: v.id('children')},
  handler: async (ctx, args) => {
    const memberships = await ctx.db
      .query('eventChildren')
      .withIndex('by_child', (q) => q.eq('childId', args.id))
      .collect();

    for (const membership of memberships) {
      const [gifts, wishes, reimbursements] = await Promise.all([
        ctx.db
          .query('moneyGifts')
          .withIndex('by_event_child', (q) =>
            q.eq('eventId', membership.eventId).eq('childId', args.id),
          )
          .collect(),
        ctx.db
          .query('wishItems')
          .withIndex('by_event_child', (q) =>
            q.eq('eventId', membership.eventId).eq('childId', args.id),
          )
          .collect(),
        ctx.db
          .query('reimbursements')
          .withIndex('by_event_child', (q) =>
            q.eq('eventId', membership.eventId).eq('childId', args.id),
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
      await ctx.db.delete(membership._id);
    }

    await ctx.db.delete(args.id);
  },
});
