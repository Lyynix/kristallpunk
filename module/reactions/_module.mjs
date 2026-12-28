/**
 * Index of the system's own reactions of the defender (#75), registered as CONFIG.KRISTALLPUNK.reactions.
 * The name of each export is the key of the reaction.
 */

/** @import { Actor } from "@client/documents/_module.mjs" */
/** @import { CheckModifier } from "../api/check.mjs" */

/**
 * An attack as far as reactions need to know it.
 * @typedef {object} Attack
 * @property {string} type           Key in CONFIG.KRISTALLPUNK.attackTypes: "melee", "ranged", "spell" or "psychological".
 * @property {string} damageDomain   The domain the attack damages: "body" or "mind".
 */

/**
 * A reaction as registered in CONFIG.KRISTALLPUNK.reactions.
 * Which attacks it can be used against is set by `attackTypes` and `damageDomains`; both have to match.
 * Conditions on the defender go into `isAvailable`. Whether the defender can pay for the check is checked by the
 * API for all reactions alike.
 * @typedef {object} KristallpunkReaction
 * @property {string} label                                             Localization key of the name.
 * @property {string} icon                                              Font Awesome classes, e.g. "fa-solid fa-shield".
 * @property {number} [sort=REACTION_SORT_DEFAULT]                        A value to order the reactions by. Low means at the end.
 * @property {string} check                                             Key of the check that is rolled: a skill
 *                                                                      (e.g. "dodge") or a derived value (e.g. "toughness").
 * @property {Set<string>} attackTypes                                  The attack types it can be used against.
 * @property {Set<string>} damageDomains                                The damage domains it can be used against.
 * @property {(context: ReactionContext) => boolean} [isAvailable]      Whether the defender can use it, if that depends
 *                                                                      on more than the attack.
 * @property {(context: ReactionContext) => ReactionChoice[]} [choices] What the defender chooses between within the
 *                                                                      reaction, e.g. the weapon to parry with. The
 *                                                                      first one is preselected, so put the most
 *                                                                      fitting first. Without it, there is nothing
 *                                                                      to choose.
 * @property {(context: ReactionChoiceContext) => CheckModifier[]} [modifiers]  Bonuses and penalties of the check that
 *                                                                      follow from the reaction and the choice, e.g.
 *                                                                      the weapon's defense value. They are added to
 *                                                                      the check's modifiers and can be changed in
 *                                                                      the check dialog.
 */

/**
 * What isAvailable and choices receive.
 * @typedef {object} ReactionContext
 * @property {Actor} defender   The figure that is attacked.
 * @property {Attack} attack    The attack it reacts to.
 */

/**
 * One option within a reaction, as returned by its choices.
 * @typedef {object} ReactionChoice
 * @property {string} value   Identifies the option, e.g. the id of a weapon.
 * @property {string} label   Shown in the dialog; a localization key or a name.
 */

/**
 * What modifiers receives: the same as ReactionContext plus the chosen option.
 * @typedef {object} ReactionChoiceContext
 * @property {Actor} defender   The figure that is attacked.
 * @property {Attack} attack    The attack it reacts to.
 * @property {string} [choice]  The `value` of the chosen ReactionChoice; undefined if the reaction has no choices.
 */

export { toughness } from "./toughness.mjs";
export { resilience } from "./resilience.mjs";
export { dodge } from "./dodge.mjs";
export { parry } from "./parry.mjs";
export { fortitude } from "./fortitude.mjs";
