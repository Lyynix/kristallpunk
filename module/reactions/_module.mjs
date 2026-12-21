/**
 * Index of the system's own reactions of the defender (#75), registered as CONFIG.KRISTALLPUNK.reactions.
 * The name of each export is the key of the reaction.
 */

/** @import { Actor } from "@client/documents/_module.mjs" */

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
 */

/**
 * What isAvailable receives.
 * @typedef {object} ReactionContext
 * @property {Actor} defender   The figure that is attacked.
 * @property {Attack} attack    The attack it reacts to.
 */

export { toughness } from "./toughness.mjs";
export { resilience } from "./resilience.mjs";
export { dodge } from "./dodge.mjs";
export { parry } from "./parry.mjs";
export { fortitude } from "./fortitude.mjs";
