/**
 * Actions of the active combatant (#73). Foundry layer: finds the actions a combatant can choose right now and
 * performs them. Every place that offers actions (combat tracker, token hotbar, macros) goes through these functions.
 * Available as game.kristallpunk.api.availableActions and game.kristallpunk.api.performAction.
 */

import { KRISTALLPUNK } from "../config.mjs";

/** @import { Combatant } from "@client/documents/_module.mjs" */
/** @import { ActionContext } from "../actions/_module.mjs" */

/**
 * An available action as returned by availableActions.
 * @typedef {object} AvailableAction
 * @property {string} key      The key in CONFIG.KRISTALLPUNK.actions, e.g. "pass".
 * @property {string} label    Localization key of the name; localized where the button is built.
 * @property {string} icon     Font Awesome classes.
 */

export const ACTION_SORT_DEFAULT = 100;

/**
 * The actions a combatant can choose right now, in the order of CONFIG.KRISTALLPUNK.actions.
 * Empty unless the combat has started, the combatant is the active one and the current user owns it (or is a GM).
 * @param {Combatant} combatant
 * @returns {AvailableAction[]}
 */
export function availableActions(combatant) {
  const context = actionContext(combatant);
  if (!context) return [];

  return Object.entries(CONFIG.KRISTALLPUNK.actions)
    .filter(([, action]) => action.isAvailable(context))
    .sort(([, a0], [, a1]) => (a1.sort ?? ACTION_SORT_DEFAULT) - (a0.sort ?? ACTION_SORT_DEFAULT))
    .map(([key, action]) => ({ key, label: action.label, icon: action.icon }));
}

/**
 * Perform an action of the active combatant. Checks the same conditions as availableActions first and
 * warns instead of performing if the action is not available.
 * @param {Combatant} combatant
 * @param {string} key                The key in CONFIG.KRISTALLPUNK.actions, e.g. "hold".
 * @returns {Promise<boolean>}        Whether the action was performed.
 * @throws {Error}                    If there is no action with this key.
 */
export async function performAction(combatant, key) {
  const context = actionContext(combatant);

  if (!Object.hasOwn(CONFIG.KRISTALLPUNK.actions, key)) throw new Error(`Unknown action ${key}`);
  if (!context) {
    ui.notifications.warn("KRISTALLPUNK.Action.Warning.NotAvailable", { localize: true });
    return false;
  }

  const action = CONFIG.KRISTALLPUNK.actions[key];
  if (!action.isAvailable(context)) {
    ui.notifications.warn("KRISTALLPUNK.Action.Warning.NotAvailable", { localize: true });
    return false;
  }

  await action.perform(context);
  return true;
}

/**
 * The context for isAvailable and perform, or null if the current user may not choose an action for the
 * combatant right now: the combat has not started, the combatant is not the active one, or the user does not own it.
 * @param {Combatant} combatant
 * @returns {ActionContext|null}
 */
function actionContext(combatant) {
  const combat = combatant.combat;
  if (!combat?.started) return null;
  if (combat.combatant?.id !== combatant.id) return null;
  if (!combatant.isOwner) return null;

  return { combatant, combat };
}
