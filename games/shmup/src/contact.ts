import type { EntityId } from "@gwenjs/core";

/** The id of the other entity of a contact. */
export function otherOf(self: EntityId, contact: { entityA: EntityId; entityB: EntityId }): EntityId {
  return contact.entityA === self ? contact.entityB : contact.entityA;
}
