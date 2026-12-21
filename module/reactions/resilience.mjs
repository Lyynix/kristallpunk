/**
 * Reaction "resilience" (Seelenhalt): a check on the derived value against mind damage of any attack.
 * Costs no stamina, so it is always left when nothing else is possible. (KR p. 15–17)
 */

/** @import { KristallpunkReaction } from "./_module.mjs" */

/** @type {KristallpunkReaction} */
export const resilience = {
  label: "KRISTALLPUNK.Derived.Resilience",
  icon: "fa-solid fa-brain",
  sort: 20,
  check: "resilience",
  attackTypes: new Set(["melee", "ranged", "spell", "psychological"]),
  damageDomains: new Set(["mind"])
};
