import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { evaluate } from "../../module/rules/reaction.mjs";

describe("evaluate", () => {
  describe("penalty for the attacker (KR p. 15)", () => {
    it("gives no penalty and no bonus without sixes", () => {
      const result = evaluate({ successes: 0, criticalSuccess: false, criticalFailure: false });
      assert.equal(result.penalty, 0);
      assert.equal(result.bonus, 0);
    });
    it("gives a penalty of minus the number of sixes", () => {
      const result0 = evaluate({ successes: 0, criticalSuccess: false, criticalFailure: false });
      const result1 = evaluate({ successes: 1, criticalSuccess: false, criticalFailure: false });
      const result2 = evaluate({ successes: 2, criticalSuccess: false, criticalFailure: false });
      assert.equal(result0.penalty, 0);
      assert.equal(result1.penalty, -1);
      assert.equal(result2.penalty, -2);
    });
    it("does not repel the attack without a critical success", () => {
      const result = evaluate({ successes: 1, criticalSuccess: false, criticalFailure: false });
      assert.equal(result.repelled, false);
    });
  });

  describe("critical success (KR p. 15)", () => {
    it("repels the attack with a triple of sixes", () => {
      const result = evaluate({ successes: 3, criticalSuccess: true, criticalFailure: false });
      assert.equal(result.repelled, true);
    });
    it("gives neither penalty nor bonus when the attack is repelled", () => {
      const result = evaluate({ successes: 3, criticalSuccess: true, criticalFailure: false });
      assert.equal(result.penalty, 0);
      assert.equal(result.bonus, 0);
    });
    it("repels the attack with more than three sixes", () => {
      const result = evaluate({ successes: 5, criticalSuccess: true, criticalFailure: false });
      assert.equal(result.repelled, true);
    });
  });

  describe("critical failure (KR p. 15)", () => {
    it("gives the attacker a bonus of 1 with a triple of ones", () => {
      const result = evaluate({ successes: 0, criticalSuccess: false, criticalFailure: true });
      assert.equal(result.bonus, 1);
    });
    it("gives both the penalty for the sixes and the bonus for the critical failure", () => {
      const result = evaluate({ successes: 2, criticalSuccess: false, criticalFailure: true });
      assert.equal(result.penalty, -2);
      assert.equal(result.bonus, 1);
    });
  });

  describe("critical success and critical failure in one roll (#68, #75)", () => {
    it("repels the attack", () => {
      const result = evaluate({ successes: 3, criticalSuccess: true, criticalFailure: true });
      assert.equal(result.repelled, true);
    });
  });
});
