import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { evaluate } from "../../module/rules/damage.mjs";

describe("evaluate", () => {
  describe("damage (KR p. 19)", () => {
    it("adds 1 to the base damage for every six", () => {
      const result = evaluate({
        faces: [6, 6, 2],
        grade: "daring",
        baseDamage: 3
      });
      assert.equal(result.success, true);
      assert.equal(result.damage, 5);
    });
    it("only counts the sixes with a base damage of 0", () => {
      const result = evaluate({
        faces: [6, 3, 2],
        grade: "daring",
        baseDamage: 0
      });
      assert.equal(result.success, true);
      assert.equal(result.damage, 1);
    });
    it("does the base damage if a carefree check succeeds without a six", () => {
      const result = evaluate({
        faces: [2, 3, 4],
        grade: "carefree",
        baseDamage: 2
      });
      assert.equal(result.success, true);
      assert.equal(result.damage, 2);
    });
  });

  describe("injuries (KR p. 19-20, 23)", () => {
    it("causes no injury without a triple", () => {
      const result = evaluate({
        faces: [6, 3, 3],
        grade: "daring",
        baseDamage: 0
      });
      assert.equal(result.success, true);
      assert.equal(result.injuries, 0);
    });
    it("causes an injury for a triple of any face from 2 to 5", () => {
      const result2 = evaluate({
        faces: [6, 2, 2, 2],
        grade: "daring",
        baseDamage: 0
      });
      const result3 = evaluate({
        faces: [6, 3, 3, 3],
        grade: "daring",
        baseDamage: 0
      });
      const result4 = evaluate({
        faces: [6, 4, 4, 4],
        grade: "daring",
        baseDamage: 0
      });
      const result5 = evaluate({
        faces: [6, 5, 5, 5],
        grade: "daring",
        baseDamage: 0
      });
      assert.equal(result2.success, true);
      assert.equal(result2.injuries, 1);
      assert.equal(result3.success, true);
      assert.equal(result3.injuries, 1);
      assert.equal(result4.success, true);
      assert.equal(result4.injuries, 1);
      assert.equal(result5.success, true);
      assert.equal(result5.injuries, 1);
    });
    it("causes an injury for a triple of sixes, on top of their damage", () => {
      const result = evaluate({
        faces: [6, 6, 6],
        grade: "daring",
        baseDamage: 2
      });
      assert.equal(result.success, true);
      assert.equal(result.damage, 5);
      assert.equal(result.injuries, 1);
    });
    it("causes only one injury for four equal faces", () => {
      const result = evaluate({
        faces: [6, 4, 4, 4, 4],
        grade: "daring",
        baseDamage: 0
      });
      assert.equal(result.success, true);
      assert.equal(result.injuries, 1);
    });
    it("causes an injury for each of several triples", () => {
      const result = evaluate({
        faces: [6, 3, 3, 3, 5, 5, 5],
        grade: "daring",
        baseDamage: 0
      });
      assert.equal(result.success, true);
      assert.equal(result.injuries, 2);
    });
    it("counts six equal faces as two triples (#17)", () => {
      const result = evaluate({
        faces: [6, 3, 3, 3, 3, 3, 3],
        grade: "daring",
        baseDamage: 0
      });
      assert.equal(result.success, true);
      assert.equal(result.injuries, 2);
    });
    it("causes no injury for a triple of ones", () => {
      const result = evaluate({
        faces: [6, 6, 6, 1, 1, 1],
        grade: "daring",
        baseDamage: 0
      });
      assert.equal(result.success, true);
      assert.equal(result.injuries, 1);
    });
  });

  describe("failed check (KR p. 19)", () => {
    it("causes neither damage nor injuries without a six, even with a triple", () => {
      const result = evaluate({
        faces: [5, 3, 3, 3],
        grade: "daring",
        baseDamage: 2
      });
      assert.equal(result.success, false);
      assert.equal(result.damage, 0);
      assert.equal(result.injuries, 0);
      assert.equal(result.spendable, 0);
      assert.deepEqual(result.effects, []);
    });
    it("causes neither damage nor injuries on a critical failure, even with sixes", () => {
      const result = evaluate({
        faces: [6, 6, 1, 1, 1],
        grade: "daring",
        baseDamage: 2
      });
      assert.equal(result.success, false);
      assert.equal(result.damage, 0);
      assert.equal(result.injuries, 0);
      assert.equal(result.spendable, 0);
      assert.deepEqual(result.effects, []);
    });
    it("causes neither damage nor injuries if the grade needs more sixes", () => {
      const result = evaluate({
        faces: [6, 4, 4, 4],
        grade: "fateful",
        baseDamage: 2
      });
      assert.equal(result.success, false);
      assert.equal(result.damage, 0);
      assert.equal(result.injuries, 0);
      assert.equal(result.spendable, 0);
      assert.deepEqual(result.effects, []);
    });
  });

  describe("exchanging sixes for effects (KR p. 19)", () => {
    it("exchanges nothing by default and tells how many sixes can be exchanged", () => {
      const result = evaluate({
        faces: [6, 6, 2],
        grade: "daring",
        baseDamage: 0
      });
      assert.equal(result.success, true);
      assert.equal(result.spendable, 2);
      assert.deepEqual(result.effects, []);
    });
    it("reduces the damage by the cost of an effect and returns the effect", () => {
      const result = evaluate({
        faces: [6, 6, 2],
        grade: "daring",
        baseDamage: 2,
        effects: [{ key: "test", cost: 1 }]
      });
      assert.equal(result.success, true);
      assert.equal(result.damage, 3);
      assert.equal(result.spendable, 2);
      assert.deepEqual(result.effects, [{ key: "test", cost: 1 }]);
    });
    it("adds up the costs of several effects, down to the base damage", () => {
      const result = evaluate({
        faces: [6, 6, 6, 2],
        grade: "daring",
        baseDamage: 2,
        effects: [
          { key: "test1", cost: 2 },
          { key: "test2", cost: 1 }
        ]
      });
      assert.equal(result.success, true);
      assert.equal(result.damage, 2);
      assert.equal(result.spendable, 3);
      assert.deepEqual(result.effects, [
        { key: "test1", cost: 2 },
        { key: "test2", cost: 1 }
      ]);
    });
    it("keeps the injury of a triple of sixes when some of them are exchanged (#76)", () => {
      const result = evaluate({
        faces: [6, 6, 6],
        grade: "daring",
        baseDamage: 2,
        effects: [{ key: "test", cost: 2 }]
      });
      assert.equal(result.success, true);
      assert.equal(result.damage, 3);
      assert.equal(result.injuries, 1);
      assert.equal(result.spendable, 3);
      assert.deepEqual(result.effects, [{ key: "test", cost: 2 }]);
    });
    it("rejects effects that cost more than the sixes that can be exchanged", () => {
      assert.throws(
        () => evaluate({ faces: [6, 2, 3], grade: "daring", baseDamage: 2, effects: [{ key: "test", cost: 2 }] }),
        RangeError
      );
    });
    it("rejects effects if the check failed", () => {
      assert.throws(
        () => evaluate({ faces: [5, 3, 2], grade: "daring", baseDamage: 2, effects: [{ key: "test", cost: 1 }] }),
        RangeError
      );
    });
  });

  describe("invalid input", () => {
    it("rejects a base damage that is no integer of at least 0", () => {
      assert.throws(() => evaluate({ faces: [6, 2, 3], grade: "daring", baseDamage: -1 }), RangeError);
      assert.throws(() => evaluate({ faces: [6, 2, 3], grade: "daring", baseDamage: 1.5 }), TypeError);
      assert.throws(() => evaluate({ faces: [6, 2, 3], grade: "daring", baseDamage: "2" }), TypeError);
    });
    it("rejects an effect whose cost is no positive integer", () => {
      assert.throws(
        () => evaluate({ faces: [6, 2, 3], grade: "daring", baseDamage: 0, effects: [{ key: "test", cost: 0 }] }),
        RangeError
      );
      assert.throws(
        () => evaluate({ faces: [6, 2, 3], grade: "daring", baseDamage: 0, effects: [{ key: "test", cost: -1 }] }),
        RangeError
      );
      assert.throws(
        () => evaluate({ faces: [6, 2, 3], grade: "daring", baseDamage: 0, effects: [{ key: "test", cost: 1.5 }] }),
        TypeError
      );
      assert.throws(
        () => evaluate({ faces: [6, 2, 3], grade: "daring", baseDamage: 0, effects: [{ key: "test", cost: "1" }] }),
        TypeError
      );
    });
  });
});
