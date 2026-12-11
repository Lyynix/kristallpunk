/**
 * Action "pass": the active combatant does nothing and ends the turn. (#73)
 */

/** @import { Combat, Combatant } from "@client/documents/_module.mjs" */
/** @import { KristallpunkAction } from "./_module.mjs" */
import { postActionMessage } from "../api/action-message.mjs";

/** @type {KristallpunkAction} */
export const pass = {
  label: "KRISTALLPUNK.Action.Pass.Label",
  icon: "fa-solid fa-forward",
  sort: 0,

  /**
   * Whether the combatant may pass right now. Whether the combat has started, the combatant is active and the user
   * owns it is checked by the API before.
   * @param {object} context
   * @param {Combatant} context.combatant - The active combatant.
   * @param {Combat} context.combat - The combat the combatant belongs to.
   * @returns {boolean}
   */
  isAvailable({ combatant, combat }) {
    return true;
  },

  /**
   * Posts the message and ends the turn.
   * @param {object} context
   * @param {Combatant} context.combatant - The active combatant.
   * @param {KristallpunkCombat} context.combat - The combat the combatant belongs to.
   * @returns {Promise<void>}
   */
  async perform({ combatant, combat }) {
    await postActionMessage(combatant, "KRISTALLPUNK.Action.Pass.Message");
    await combat.nextTurn();
  }
};
