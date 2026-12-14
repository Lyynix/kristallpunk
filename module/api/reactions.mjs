/**
 * Reactions of the defender (#75). Foundry layer: finds the reactions a figure can use against an attack.
 * Available as game.kristallpunk.api.availableReactions.
 */

import { checkCost } from "./check.mjs";

/** @import { Actor } from "@client/documents/_module.mjs" */
/** @import { Attack } from "../reactions/_module.mjs" */

/**
 * An available reaction as returned by availableReactions.
 * @typedef {object} AvailableReaction
 * @property {string} key      The key in CONFIG.KRISTALLPUNK.reactions, e.g. "dodge".
 * @property {string} label    Localization key of the name; localized where it is shown.
 * @property {string} icon     Font Awesome classes.
 */

/**
 * The reactions a figure can use against an attack, in the order of CONFIG.KRISTALLPUNK.reactions.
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
    .map(([key, reaction]) => ({ key, label: reaction.label, icon: reaction.icon }));
}
