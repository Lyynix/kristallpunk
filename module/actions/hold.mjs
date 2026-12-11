/**
 * Action "hold": the active combatant holds indefinitely, without a fixed place to step back in,
 * until the end of the round. (KR p. 14, #73)
 */

/** @import { Combat, Combatant } from "@client/documents/_module.mjs" */
/** @import KristallpunkCombat from "../documents/combat.mjs" */
/** @import { KristallpunkAction } from "./_module.mjs" */
import { canMove } from "../rules/combat.mjs";
import { postActionMessage } from "../api/action-message.mjs";

/** @type {KristallpunkAction} */
export const hold = {
  label: "KRISTALLPUNK.Action.Hold.Label",
  icon: "fa-solid fa-hourglass-half",
  sort: 10,

  /**
   * Whether the combatant may hold right now. Whether the combat has started, the combatant is active and the user
   * owns it is checked by the API before.
   * @param {object} context
   * @param {Combatant} context.combatant - The active combatant.
   * @param {Combat} context.combat - The combat the combatant belongs to.
   * @returns {boolean}
   */
  isAvailable({ combatant, combat }) {
    return canMove({
      initiative: combatant.initiative,
      from: combat.turn,
      turn: combat.turn
    });
  },

  /**
   * Posts the message and lets the combatant hold indefinitely, which also ends the turn.
   * @param {object} context
   * @param {Combatant} context.combatant - The active combatant.
   * @param {KristallpunkCombat} context.combat - The combat the combatant belongs to.
   * @returns {Promise<void>}
   */
  async perform({ combatant, combat }) {
    await postActionMessage(combatant, "KRISTALLPUNK.Action.Hold.Message");
    await combat.holdIndefinitely(combatant);
  }
};
