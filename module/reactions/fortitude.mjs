/**
 * Reaction "fortitude" (Standhaftigkeit): an authority check against psychological attacks, costs 1 mind stamina.
 * Needs the competence Standhaftigkeit, which also lets the ones be rerolled. (KR p. 17)
 * It is the only reaction a competence brings, so the competence is recognized by its name
 * (KRISTALLPUNK.ItemName.Fortitude) instead of a field of its own. Checked by tests/packs/item-names.test.mjs.
 */

/** @import { KristallpunkReaction, Attack } from "./_module.mjs" */
/** @import { Actor } from "@client/documents/_module.mjs" */

/** @type {KristallpunkReaction} */
export const fortitude = {
  label: "KRISTALLPUNK.ItemName.Fortitude",
  icon: "fa-solid fa-mountain",
  sort: 120,
  check: "authority",
  attackTypes: new Set(["psychological"]),
  damageDomains: new Set(["mind"]),
  /**
   * Whether the defender has the competence Standhaftigkeit, recognized by its localized name.
   * @param {object} context
   * @param {Actor} context.defender - The figure that is attacked.
   * @param {Attack} context.attack - The attack it reacts to.
   * @returns {boolean}
   */
  isAvailable({ defender, attack }) {
    const fortitudeName = game.i18n.localize("KRISTALLPUNK.ItemName.Fortitude");
    return defender.itemTypes.competence.some(i => i.name === fortitudeName);
  }
};
