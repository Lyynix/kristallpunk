/**
 * Reaction "dodge" (Ausweichen): a check on the skill against body damage of melee, ranged and spell attacks, costs 1 body stamina.
 * Whether the defender sees the attack and has room to move is up to the table. (KR p. 15–16)
 */

/** @import { KristallpunkReaction } from "./_module.mjs" */

/** @type {KristallpunkReaction} */
export const dodge = {
  label: "KRISTALLPUNK.Skill.Dodge",
  icon: "fa-solid fa-wind",
  sort: 110,
  check: "dodge",
  attackTypes: new Set(["melee", "ranged", "spell"]),
  damageDomains: new Set(["body"])
};
