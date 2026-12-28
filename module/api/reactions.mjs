/**
 * Reactions of the defender (#75). Foundry layer: finds the reactions a figure can use against an attack
 * and rolls the chosen one as a check.
 * Available as game.kristallpunk.api.availableReactions and game.kristallpunk.api.rollReaction.
 */

import ReactionDialog from "../apps/reaction-dialog.mjs";
import { checkCost, rollCheck } from "./check.mjs";

/** @import { Actor } from "@client/documents/_module.mjs" */
/** @import { Attack, ReactionChoice } from "../reactions/_module.mjs" */

/**
 * An available reaction as returned by availableReactions.
 * @typedef {object} AvailableReaction
 * @property {string} key                   The key in CONFIG.KRISTALLPUNK.reactions, e.g. "dodge".
 * @property {string} label                 Localization key of the name; localized where it is shown.
 * @property {string} icon                  Font Awesome classes.
 * @property {ReactionChoice[]} [choices]   What the figure can choose between within the reaction, e.g. the weapons
 *                                          to parry with; undefined if there is nothing to choose.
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
    .map(([key, reaction]) => ({
      key,
      label: reaction.label,
      icon: reaction.icon,
      choices: reaction.choices?.({ defender: actor, attack })
    }));
}

/**
 * Roll a reaction of the defender against an attack (#75).
 * Shows a dialog to choose among the available reactions (see availableReactions), even if there is only one,
 * and then rolls the chosen reaction's check via rollCheck, so the check dialog follows.
 * What the reaction itself adds, e.g. the defense value of the weapon to parry with, joins the given modifiers.
 * Warns and rolls nothing if the current user does not own the figure, if no reaction is available,
 * or if the given reaction is not available.
 * @param {Actor} actor                       The figure that is attacked.
 * @param {Attack} attack                     The attack it reacts to.
 * @param {object} [options]                  Also passed on to rollCheck (grade, modifiers, messageMode, …).
 * @param {string} [options.reaction]         Key in CONFIG.KRISTALLPUNK.reactions. With the dialog it is only
 *                                            preselected (the first reaction if it is not available);
 *                                            without the dialog it is required.
 * @param {string} [options.choice]           `value` of one of the reaction's choices, e.g. the id of the weapon to
 *                                            parry with. With the dialog it is only preselected. The first choice
 *                                            applies if it is not given.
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

  const selection =
    options.dialog === false
      ? { key: options.reaction, choice: options.choice }
      : await ReactionDialog.wait({
          attack,
          reactions,
          selected: options.reaction,
          choice: options.choice
        });
  if (selection === null) return null;

  const { key, choice } = selection;

  const reaction = reactions.find(r => r.key === key);
  if (!reaction) {
    ui.notifications.warn("KRISTALLPUNK.Reaction.Warning.ReactionNotAvailable", { localize: true });
    return null;
  }

  const modifiers =
    CONFIG.KRISTALLPUNK.reactions[key].modifiers?.({
      defender: actor,
      attack,
      choice: choice ?? reaction.choices?.[0]?.value
    }) ?? [];

  return rollCheck(actor, CONFIG.KRISTALLPUNK.reactions[key].check, {
    ...options,
    modifiers: [...(options.modifiers ?? []), ...modifiers],
    reaction: { key, attack }
  });
}
