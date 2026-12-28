/**
 * Reaction "parry" (Parieren): a melee combat check against melee attacks with body damage, costs 1 body stamina.
 * Needs an equipped melee weapon, whose defense value is added when rolling. (KR p. 16)
 */

/** @import { KristallpunkReaction, Attack, ReactionContext, ReactionChoice, ReactionChoiceContext } from "./_module.mjs" */
/** @import { CheckModifier } from "../api/check.mjs" */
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
  },

  /**
   * The equipped melee weapons to parry with, highest defense value first; equal values keep the item order.
   * @param {ReactionContext} context
   * @returns {ReactionChoice[]}  value: id of the weapon, label: its name and defense value.
   */
  choices({ defender }) {
    return defender.itemTypes.weapon
      .filter(w => w.system.equipped && w.system.isMelee)
      .sort((a, b) => b.system.defense - a.system.defense || a.sort - b.sort)
      .map(w => ({
        value: w.id,
        label: game.i18n.format("KRISTALLPUNK.Reaction.ParryWeapon", { weapon: w.name, defense: w.system.defense })
      }));
  },

  /**
   * The defense value of the chosen weapon (KR p. 16), labeled with its name. Nothing if the value is 0,
   * or if the chosen item is not found or not an equipped melee weapon.
   * @param {ReactionChoiceContext} context
   * @returns {CheckModifier[]}
   */
  modifiers({ defender, choice }) {
    const weapon = defender.items.get(choice);
    if (!weapon || !weapon.system.isMelee || !weapon.system.equipped || !weapon.system.defense) return [];
    return [{ value: weapon.system.defense, label: weapon.name }];
  }
};
