/**
 * Reactions of the defender (#75). Foundry layer: finds the reactions a figure can use against an attack
 * and rolls the chosen one as a check.
 * Available as game.kristallpunk.api.availableReactions and game.kristallpunk.api.rollReaction.
 */

import ReactionDialog from "../apps/reaction-dialog.mjs";
import { checkCost, rollCheck } from "./check.mjs";

/** @import { Actor } from "@client/documents/_module.mjs" */
/** @import { Attack } from "../reactions/_module.mjs" */

/**
 * An available reaction as returned by availableReactions.
 * @typedef {object} AvailableReaction
 * @property {string} key      The key in CONFIG.KRISTALLPUNK.reactions, e.g. "dodge".
 * @property {string} label    Localization key of the name; localized where it is shown.
 * @property {string} icon     Font Awesome classes.
 */

export const REACTION_SORT_DEFAULT = 100;

/**
 * The reactions a figure can use against an attack, ordered by their `sort` (highest first,
 * REACTION_SORT_DEFAULT if unset); equal values keep the order of CONFIG.KRISTALLPUNK.reactions.
 * A reaction is available if
 * - the attack's type is in its `attackTypes` and the attack's damage domain in its `damageDomains`,
 * - its `isAvailable` agrees, if it has one,
 * - and the figure can pay for its check (see checkCost): an unconscious figure has no reaction at all;
 *   whether the stamina suffices only counts while the "autoCost" setting is on.
 * Whether the current user may roll for the figure is not checked here, but when rolling.
 * @param {Actor} actor     The figure that is attacked.
 * @param {Attack} attack   The attack it reacts to.
 * @returns {AvailableReaction[]}
 */
export function availableReactions(actor, attack) {
  return Object.entries(CONFIG.KRISTALLPUNK.reactions)
    .filter(
      ([, reaction]) =>
        reaction.attackTypes.has(attack.type) &&
        reaction.damageDomains.has(attack.damageDomain) &&
        (!reaction.isAvailable || reaction.isAvailable({ defender: actor, attack })) &&
        checkCost(actor, reaction.check).possible
    )
    .sort(([, a0], [, a1]) => (a1.sort ?? REACTION_SORT_DEFAULT) - (a0.sort ?? REACTION_SORT_DEFAULT))
    .map(([key, reaction]) => ({ key, label: reaction.label, icon: reaction.icon }));
}

/**
 * Roll a reaction of the defender against an attack (#75).
 * Shows a dialog to choose among the available reactions (see availableReactions), even if there is only one,
 * and then rolls the chosen reaction's check via rollCheck, so the check dialog follows.
 * Warns and rolls nothing if the current user does not own the figure, if no reaction is available,
 * or if the given reaction is not available.
 * @param {Actor} actor                       The figure that is attacked.
 * @param {Attack} attack                     The attack it reacts to.
 * @param {object} [options]                  Also passed on to rollCheck (grade, modifiers, messageMode, …).
 * @param {string} [options.reaction]         Key in CONFIG.KRISTALLPUNK.reactions. With the dialog it is only
 *                                            preselected (the first reaction if it is not available);
 *                                            without the dialog it is required.
 * @param {boolean} [options.dialog=true]     Show the selection dialog and the check dialog.
 *                                            Pass false to roll options.reaction directly, e.g. from a macro.
 * @returns {Promise<{roll: Roll, pool: object, result: object, cost: object, message: ChatMessage}|null>}
 *   The result of rollCheck; null if nothing was rolled or one of the dialogs was closed.
 */
export async function rollReaction(actor, attack, options = {}) {
  if (!actor?.isOwner) {
    ui.notifications.warn("KRISTALLPUNK.Reaction.Warning.NotOwner", { localize: true });
    return null;
  }

  const reactions = availableReactions(actor, attack);
  if (reactions.length === 0) {
    ui.notifications.warn("KRISTALLPUNK.Reaction.Warning.NoReactions", { localize: true });
    return null;
  }

  const key =
    options.dialog === false
      ? options.reaction
      : await ReactionDialog.wait({ attack, reactions, selected: options.reaction });
  if (key === null) return null;

  const reaction = reactions.find(r => r.key === key);
  if (!reaction) {
    ui.notifications.warn("KRISTALLPUNK.Reaction.Warning.ReactionNotAvailable", { localize: true });
    return null;
  }

  return rollCheck(actor, CONFIG.KRISTALLPUNK.reactions[key].check, {
    ...options,
    reaction: { key, attack }
  });
}
