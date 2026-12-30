/**
 * Damage of a hit (Kurzregeln 1.0, p. 19–21; #76, #77): what an attack check causes, and what is left of it once it
 * reaches the defender.
 * Pure functions without Foundry dependencies. Available as game.kristallpunk.rules.damage.
 */

import * as check from "./check.mjs";
import { MAX_WOUNDS } from "./cost.mjs";

/**
 * An effect bought with sixes instead of more damage, e.g. disarming. Which ones there are is up to the attack.
 * @typedef {object} DamageEffect
 * @property {string} key    Identifies the effect.
 * @property {number} cost   Number of sixes it costs, at least 1.
 */

/**
 * Evaluate the damage of an attack check (Kurzregeln 1.0, p. 19–20). A failed check does nothing.
 * - Damage: the base damage plus 1 for every six that is not exchanged for effects.
 * - Injuries: one for every full triple of a face from 2 to 6. A triple of sixes keeps its injury even if
 *   some of its sixes are exchanged.
 * - Exchanging: every six can be exchanged, including those the grade needs to succeed (open question in #17).
 * Armor and ward are not considered here, see resolve, nor is the domain: it does not change the calculation.
 * @param {object} data
 * @param {number[]} data.faces            The rolled faces of the attack check, 1 to 6.
 * @param {string} data.grade              Key of its grade: carefree, daring or fateful.
 * @param {number} data.baseDamage         Base damage of the weapon, at least 0; 1 if unarmed.
 * @param {DamageEffect[]} [data.effects]  The effects bought with sixes.
 * @returns {{success: boolean, damage: number, injuries: number, spendable: number, effects: DamageEffect[]}}
 *   `spendable`: how many sixes can be exchanged in total, whatever is already bought.
 * @throws {TypeError}                     If the base damage or a cost is not an integer.
 * @throws {RangeError}                    If one of them is too low, or the effects cost more sixes than can be
 *                                         exchanged.
 */
export function evaluate({ faces, grade, baseDamage, effects = [] }) {
  const checkResult = check.evaluate({ faces, grade });

  assertRange(baseDamage, "baseDamage", { min: 0 });

  for (const effect of effects) {
    assertRange(effect.cost, `cost of effect "${effect.key}"`, { min: 1 });
  }

  const totalEffectCost = effects.reduce((partialSum, e) => partialSum + e.cost, 0);

  if (!checkResult.success) {
    if (totalEffectCost > 0) throw new RangeError("A failed check can't have effects.");
    return { success: false, damage: 0, injuries: 0, spendable: 0, effects: [] };
  }

  const damage = checkResult.successes + baseDamage;
  let injuries = 0;
  for (let face = 2; face <= 6; face++) {
    injuries += Math.floor(faces.filter(f => f === face).length / check.TRIPLE);
  }
  const spendable = checkResult.successes;
  if (totalEffectCost > spendable)
    throw new RangeError(
      `The cost of all effects (${totalEffectCost}) is higher than the available sixes (${spendable})`
    );

  return { success: true, damage: damage - totalEffectCost, injuries, spendable, effects };
}

/**
 * Protection that counts against a hit: armor plus cover against body damage, the ward alone against mind damage
 * (Kurzregeln 1.0, p. 7, 15–16).
 * @param {object} data
 * @param {string} data.domain      Domain of the damage: body or mind.
 * @param {number} [data.armor=0]   Armor of the figure, at least 0.
 * @param {number} [data.ward=0]    Ward of the figure, at least 0.
 * @param {number} [data.cover=0]   Cover that protects, at least 0: 1 for wood, 2 for metal, 3 for stone.
 * @returns {number}
 * @throws {TypeError}              If one of the values is not an integer, even if the domain does not use it.
 * @throws {RangeError}             If one of them is negative, or the domain is unknown.
 */
export function resolveProtection({ domain, armor = 0, ward = 0, cover = 0 }) {
  assertRange(armor, "armor", { min: 0 });
  assertRange(ward, "ward", { min: 0 });
  assertRange(cover, "cover", { min: 0 });

  switch (domain) {
    case "body":
      return armor + cover;

    case "mind":
      return ward;

    default:
      throw new RangeError(`Domain "${domain}" is not a valid domain.`);
  }
}

/**
 * Resolve a hit against a figure (Kurzregeln 1.0, p. 7–9, 15–16, 19–21, 23): its stamina and wounds afterwards.
 * - Stamina: the damage less the protection, see resolveProtection. What the stamina of the domain cannot take
 *   costs the other one twice as much, similar to straining; what that cannot take either is lost (open question
 *   in #17).
 * - Injuries: any protection prevents one of them per hit, and an armor or ward wears by 1 doing so. They do not
 *   depend on the stamina damage, so they also happen if the protection absorbs all of it.
 * - Wounds: at most 3 per domain; further ones become wounds of the other domain. The protection of that domain
 *   does not help against them. The 7th is deadly.
 * The given objects are not changed.
 * @param {object} data
 * @param {string} data.domain                         Domain of the damage: body or mind.
 * @param {number} data.damage                         Stamina damage of the hit, see evaluate.
 * @param {number} data.injuries                       Injuries caused by the hit, see evaluate.
 * @param {number} [data.armor=0]                      Armor of the figure, before it wears from this hit.
 * @param {number} [data.ward=0]                       Ward of the figure, before it wears from this hit.
 * @param {number} [data.cover=0]                      Cover that protects from this hit.
 * @param {{body: number, mind: number}} data.stamina  Current stamina.
 * @param {{body: number, mind: number}} data.wounds   Wounds the figure already has, 0 to 3 per domain.
 * @returns {{stamina: {body: number, mind: number}, wounds: {body: number, mind: number}, prevented: number,
 *   wear: number, unconscious: boolean, dead: boolean}}
 *   `stamina` and `wounds`: the new values. `prevented`: injuries kept off, 0 or 1. `wear`: how much the armor
 *   (body) or ward (mind) wears, 0 or 1; always 0 if only cover protected. `unconscious`: both stamina are at 0.
 * @throws {TypeError}                                 If one of the numbers is not an integer.
 * @throws {RangeError}                                If one of them is out of range, or the domain is unknown.
 */
export function resolve({ domain, damage, injuries, armor = 0, ward = 0, cover = 0, stamina, wounds }) {
  // Resolve protection and validate armor, ward and cover
  const protection = resolveProtection({ domain, armor, ward, cover });

  // Validate damage, injuries, wounds and stamina
  assertRange(damage, "damage", { min: 0 });
  assertRange(injuries, "injuries", { min: 0 });

  assertRange(wounds.body, "wounds.body", { min: 0, max: MAX_WOUNDS });
  assertRange(wounds.mind, "wounds.mind", { min: 0, max: MAX_WOUNDS });

  assertRange(stamina.body, "stamina.body", { min: 0 });
  assertRange(stamina.mind, "stamina.mind", { min: 0 });

  // Store other domain
  const otherDomain = domain === "body" ? "mind" : "body";

  // Clone Stamina
  const newStamina = { ...stamina };
  // Apply damage with applied protection
  newStamina[domain] = stamina[domain] - Math.max(damage - protection, 0);
  // Roll over damage if stamina drops below 0
  if (newStamina[domain] < 0) {
    newStamina[otherDomain] = Math.max(newStamina[otherDomain] + newStamina[domain] * 2, 0);
    newStamina[domain] = 0;
  }
  // Decide whether the protagonist is unconscious
  const unconscious = newStamina[domain] === 0 && newStamina[otherDomain] === 0;

  // Clone wounds
  const newWounds = { ...wounds };
  // Calculate actual applied injuries, prevented injuries and wear
  let actualInjuries = injuries;
  let prevented = 0;
  let wear = 0;
  if (injuries > 0 && protection > 0) {
    actualInjuries--;
    prevented++;
  }
  if (prevented > 0 && (domain === "body" ? armor : ward) > 0) {
    wear++;
  }
  // Apply injuries
  newWounds[domain] += actualInjuries;

  // Roll over injuries if wounds exceed MAX_WOUNDS
  if (newWounds[domain] > MAX_WOUNDS) {
    newWounds[otherDomain] += newWounds[domain] - MAX_WOUNDS;
    newWounds[domain] = MAX_WOUNDS;
  }
  // Cap other wounds and mark protagonist dead
  let dead = false;
  if (newWounds[otherDomain] > MAX_WOUNDS) {
    newWounds[otherDomain] = MAX_WOUNDS;
    dead = true;
  }

  return { stamina: newStamina, wounds: newWounds, prevented, wear, unconscious, dead };
}

/**
 * Make sure that a value is an integer within a range, both ends included.
 * @param {*} value
 * @param {string} name                                 Name of the value for the error message.
 * @param {{min?: number, max?: number}} [range]        Unlimited where nothing is given.
 * @throws {TypeError}                                  If the value is not an integer.
 * @throws {RangeError}                                 If the value is out of range.
 */
function assertRange(value, name, { min = -Infinity, max = Infinity } = {}) {
  if (!Number.isInteger(value)) throw new TypeError(`${name} must be an integer, got ${value}`);
  if (value < min || value > max) throw new RangeError(`${name} out of range: ${value}`);
}
