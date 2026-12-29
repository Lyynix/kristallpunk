/**
 * Damage of a hit (Kurzregeln 1.0, p. 19–20; #76): what a successful attack check does to the defender.
 * Pure functions without Foundry dependencies. Available as game.kristallpunk.rules.damage.
 */

import * as check from "./check.mjs";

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
 * Armor and ward are not considered here, nor is the domain: it does not change the calculation.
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

  if (!Number.isInteger(baseDamage))
    throw new TypeError(`Base Damage needs to be an integer greater than or equal to 0. Got ${baseDamage}`);
  if (baseDamage < 0) throw new RangeError(`Base Damage needs to be greater than or equal to 0. Got ${baseDamage}`);

  for (const effect of effects) {
    if (!Number.isInteger(effect.cost))
      throw new TypeError(`Cost of effect "${effect.key}" needs to be an integer greater than 0.`);
    if (effect.cost <= 0) throw new RangeError(`Cost of effect "${effect.key}" needs to be greater than 0.`);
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
