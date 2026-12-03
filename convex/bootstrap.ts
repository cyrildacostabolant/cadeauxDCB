import {query} from './_generated/server';

/**
 * Requête d'amorçage légère : charge uniquement les métadonnées des enfants
 * et la liste des événements (sans cadeaux ni images) pour minimiser la bande passante.
 */
export const getBootstrap = query({
  args: {},
  handler: async (ctx) => {
    const [children, events] = await Promise.all([
      ctx.db.query('children').collect(),
      ctx.db.query('events').withIndex('by_date').order('desc').collect(),
    ]);

    children.sort((a, b) => a.name.localeCompare(b.name, 'fr'));
    return {children, events};
  },
});
