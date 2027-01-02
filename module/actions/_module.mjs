/**
 * Index of the system's own actions (#73), registered as CONFIG.KRISTALLPUNK.actions.
 * The name of each export is the key of the action.
 */

/** @import { Combatant } from "@client/documents/_module.mjs" */
/** @import KristallpunkCombat from "../documents/combat.mjs" */

/**
 * An action as registered in CONFIG.KRISTALLPUNK.actions.
 * @typedef {object} KristallpunkAction
 * @property {string} label                                         Localization key of the name.
 * @property {string} icon                                          Font Awesome classes, e.g. "fa-solid fa-forward".
 * @property {number} [sort=ACTION_SORT_DEFAULT]                    A value to order the actions by. Low means at the end.
 * @property {(context: ActionContext) => boolean} isAvailable      Whether it can be chosen right now.
 * @property {(context: ActionContext) => Promise<void>} perform    What it does, including its chat message.
 */

/**
 * What isAvailable and perform receive.
 * @typedef {object} ActionContext
 * @property {Combatant} combatant           The active combatant.
 * @property {KristallpunkCombat} combat     The combat the combatant belongs to.
 */

export { pass } from "./pass.mjs";
export { hold } from "./hold.mjs";
export { meleeAttack } from "./melee-attack.mjs";
