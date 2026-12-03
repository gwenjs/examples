/** Something the ship's bullets can damage and the ship can crash into: enemies, the boss, enemy bullets. */
export interface Hostile {
  readonly alive: boolean;
  /** A player bullet hit it. */
  damage(amount: number): void;
  /** The ship touched it: it disappears (the boss does not). */
  crash(): void;
}

/** A bullet fired by the ship. */
export interface PlayerBullet {
  readonly alive: boolean;
  /** It hit something: back to its pool. */
  consume(): void;
}

// physics2d reports a contact as two entity ids: these maps turn an id into the actor behind it.
export const hostiles = new Map<bigint, Hostile>();
export const playerBullets = new Map<bigint, PlayerBullet>();

/** The id of the other entity of a contact. */
export function otherOf(self: bigint, contact: { entityA: bigint; entityB: bigint }): bigint {
  return contact.entityA === self ? contact.entityB : contact.entityA;
}
