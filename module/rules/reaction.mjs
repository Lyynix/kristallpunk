/**
 * Reactions of the defender (Kurzregeln 1.0, p. 15–17; #75): how the defender's check affects the attack.
 * Pure functions without Foundry dependencies. Available as game.kristallpunk.rules.reaction.
 */

/**
 * Evaluate the defender's reaction check for the attacker (Kurzregeln 1.0, p. 15):
 * - every six of the reaction is a penalty of 1 for the attacker;
 * - a critical success repels the attack completely; then there is neither penalty nor bonus;
 * - a critical failure gives the attacker a bonus of 1.
 * Penalty and bonus are returned apart; the Foundry layer turns them into modifiers of the attacker's check,
 * which are only netted (and capped) in rules.check.pool.
 * A roll with both a critical success and a critical failure repels the attack (#68, #75).
 * Takes the result of rules.check.evaluate as it is.
 * @param {object} result
 * @param {number} result.successes          Number of sixes of the reaction.
 * @param {boolean} result.criticalSuccess   Whether the reaction contains a triple of sixes.
 * @param {boolean} result.criticalFailure   Whether the reaction contains a triple of ones.
 * @returns {{repelled: boolean, penalty: number, bonus: number}}
 *   `repelled`: whether the attack is repelled. `penalty`: modifier for the attacker from the sixes, 0 or negative.
 *   `bonus`: modifier for the attacker from a critical failure, 0 or 1.
 */
export function evaluate({ successes, criticalSuccess, criticalFailure }) {
  const result = { repelled: false, penalty: 0, bonus: 0 };
  if (criticalSuccess) return { ...result, repelled: true };
  if (criticalFailure) result.bonus = 1;
  if (successes > 0) result.penalty = -successes;
  return result;
}
