/**
 * Reaction "parry" (Parieren): a melee combat check against melee attacks with body damage, costs 1 body stamina.
 * Needs an equipped melee weapon, whose defense value is added when rolling. (KR p. 16)
 */

/** @import { KristallpunkReaction, Attack } from "./_module.mjs" */
/** @import { Actor } from "@client/documents/_module.mjs" */

/** @type {KristallpunkReaction} */
export const parry = {
  label: "KRISTALLPUNK.Reaction.Parry",
  icon: "fa-solid fa-swords",
  sort: 120,
  check: "meleeCombat",
  attackTypes: new Set(["melee"]),
  damageDomains: new Set(["body"]),
  /**
   * Whether the defender has an equipped melee weapon to parry with.
   * @param {object} context
   * @param {Actor} context.defender - The figure that is attacked.
   * @param {Attack} context.attack - The attack it reacts to.
   * @returns {boolean}
   */
  isAvailable({ defender, attack }) {
    return defender.itemTypes.weapon.some(w => w.system.equipped && w.system.isMelee);
  }
};
