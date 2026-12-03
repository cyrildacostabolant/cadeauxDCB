import type {ApiFromModules, FilterApi, FunctionReference} from 'convex/server';
import type * as bootstrap from '../bootstrap.js';
import type * as children from '../children.js';
import type * as events from '../events.js';
import type * as gifts from '../gifts.js';

declare const fullApi: ApiFromModules<{
  bootstrap: typeof bootstrap;
  children: typeof children;
  events: typeof events;
  gifts: typeof gifts;
}>;

export declare const api: FilterApi<
  typeof fullApi,
  FunctionReference<any, 'public'>
>;
export declare const internal: FilterApi<
  typeof fullApi,
  FunctionReference<any, 'internal'>
>;
