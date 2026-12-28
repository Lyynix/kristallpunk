/**
 * Reaction "toughness" (Härte): a check on the derived value against body damage of any attack.
 * Costs no stamina, so it is always left when nothing else is possible. (KR p. 15–16)
 */

/** @import { KristallpunkReaction } from "./_module.mjs" */

/** @type {KristallpunkReaction} */
export const toughness = {
  label: "KRISTALLPUNK.Derived.Toughness",
  icon: "fa-solid fa-shield-halved",
  sort: 20,
  check: "toughness",
  attackTypes: new Set(["melee", "ranged", "spell", "psychological"]),
  damageDomains: new Set(["body"])
};
