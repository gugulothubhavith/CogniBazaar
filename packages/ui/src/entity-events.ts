/**
 * Entity-change events — the client half of the contract.
 *
 * The API decides which resource a mutated route belongs to (see
 * `apps/api/src/realtime/entity-events.ts`) and sends the resolved token. Clients
 * only need the event name and the payload shape, so the mapping table is
 * deliberately *not* shared: a second copy that never runs is a second copy to
 * drift.
 */

export const ENTITY_CHANGED_EVENT = "entity:changed";

export type EntityAction = "create" | "update" | "delete";

export type EntityChange = {
  /** Cache-key token the admin invalidates, e.g. "ads". */
  resource: string;
  action: EntityAction;
  /** ISO timestamp, so a client can ignore events older than its own last write. */
  at: string;
};
