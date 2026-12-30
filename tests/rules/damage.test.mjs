import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { evaluate, resolve, resolveProtection } from "../../module/rules/damage.mjs";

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

describe("resolveProtection (KR p. 7, 15-16)", () => {
  it("adds armor and cover against body damage and ignores the ward", () => {
    const protection = resolveProtection({ domain: "body", armor: 2, ward: 1, cover: 1 });
    assert.equal(protection, 3);
  });
  it("only counts the ward against mind damage", () => {
    const protection = resolveProtection({ domain: "mind", armor: 2, ward: 1, cover: 1 });
    assert.equal(protection, 1);
  });
  it("counts cover without any armor", () => {
    const protection = resolveProtection({ domain: "body", cover: 2 });
    assert.equal(protection, 2);
  });
  it("is 0 without any protection", () => {
    const protectionBody = resolveProtection({ domain: "body" });
    const protectionMind = resolveProtection({ domain: "mind" });
    assert.equal(protectionBody, 0);
    assert.equal(protectionMind, 0);
  });
  it("rejects an unknown domain", () => {
    assert.throws(() => {
      resolveProtection({ domain: "soul" });
    }, RangeError);
  });
  it("rejects values that are no integers of at least 0, even if the domain does not use them", () => {
    assert.throws(() => {
      resolveProtection({ domain: "body", armor: -1 });
    }, RangeError);
    assert.throws(() => {
      resolveProtection({ domain: "body", ward: -1 });
    }, RangeError);
    assert.throws(() => {
      resolveProtection({ domain: "body", cover: -1 });
    }, RangeError);

    assert.throws(() => {
      resolveProtection({ domain: "body", armor: 1.5 });
    }, TypeError);
    assert.throws(() => {
      resolveProtection({ domain: "body", ward: 1.5 });
    }, TypeError);
    assert.throws(() => {
      resolveProtection({ domain: "body", cover: 1.5 });
    }, TypeError);

    assert.throws(() => {
      resolveProtection({ domain: "body", armor: "1" });
    }, TypeError);
    assert.throws(() => {
      resolveProtection({ domain: "body", ward: "1" });
    }, TypeError);
    assert.throws(() => {
      resolveProtection({ domain: "body", cover: "1" });
    }, TypeError);
  });
});

/** A hit without any effect on an unhurt figure without protection; tests override what they need. */
function hit(overrides = {}) {
  return resolve({
    domain: "body",
    damage: 0,
    injuries: 0,
    armor: 0,
    ward: 0,
    cover: 0,
    stamina: { body: 6, mind: 5 },
    wounds: { body: 0, mind: 0 },
    ...overrides
  });
}

// Notation: stamina 6/5 and wounds 1/0 mean body/mind. If nothing else is given: stamina 6/5, wounds 0/0,
// injuries 0 and no protection
describe("resolve", () => {
  describe("stamina (KR p. 7, 19-21)", () => {
    it("reduces the body stamina by the damage less the armor", () => {
      const result = hit({ domain: "body", damage: 4, armor: 2 });
      assert.deepEqual(result.stamina, { body: 4, mind: 5 });
    });
    it("reduces the mind stamina by the damage less the ward", () => {
      const result = hit({ domain: "mind", damage: 3, ward: 1 });
      assert.deepEqual(result.stamina, { body: 6, mind: 3 });
    });
    it("does not change the stamina if the protection exceeds the damage", () => {
      const result = hit({ domain: "body", damage: 2, armor: 3 });
      assert.deepEqual(result.stamina, { body: 6, mind: 5 });
    });
    it("leaves the other stamina alone if the damage uses up the own one exactly", () => {
      const result = hit({ domain: "body", damage: 6 });
      assert.deepEqual(result.stamina, { body: 0, mind: 5 });
    });
  });

  describe("damage beyond the stamina (#17)", () => {
    it("takes twice the remaining damage from the other stamina", () => {
      const result = hit({ domain: "body", damage: 5, stamina: { body: 2, mind: 10 } });
      assert.deepEqual(result.stamina, { body: 0, mind: 4 }); // (3 left over, twice as much: 6)
    });
    it("works the same way from mind to body", () => {
      const result = hit({ domain: "mind", damage: 5, stamina: { body: 10, mind: 2 } });
      assert.deepEqual(result.stamina, { body: 4, mind: 0 });
    });
    it("takes twice the whole damage from the other stamina if the own one is already at 0", () => {
      const result = hit({ domain: "body", damage: 3, stamina: { body: 0, mind: 10 } });
      assert.deepEqual(result.stamina, { body: 0, mind: 4 });
    });
    it("subtracts the protection before anything is passed on", () => {
      const result = hit({ domain: "body", damage: 5, armor: 2, stamina: { body: 2, mind: 10 } });
      assert.deepEqual(result.stamina, { body: 0, mind: 8 });
    });
    it("does not reduce the passed on damage by the protection of the other domain", () => {
      const result = hit({ domain: "body", damage: 5, ward: 3, stamina: { body: 2, mind: 10 } });
      assert.deepEqual(result.stamina, { body: 0, mind: 4 });
    });
    it("does not drop the other stamina below 0", () => {
      const result = hit({ domain: "body", damage: 5, stamina: { body: 2, mind: 3 } });
      assert.deepEqual(result.stamina, { body: 0, mind: 0 });
    });
  });

  describe("injuries and protection (KR p. 7, 15-16, 19-21)", () => {
    it("adds the injuries to the wounds of the domain without protection", () => {
      const result = hit({ domain: "body", injuries: 1, wounds: { body: 1, mind: 0 } });
      assert.deepEqual(result.wounds, { body: 2, mind: 0 });
      assert.equal(result.prevented, 0);
      assert.equal(result.wear, 0);
    });
    it("prevents an injury with armor or ward, which wears by 1", () => {
      const resultBody = hit({ domain: "body", injuries: 1, armor: 2 });
      assert.deepEqual(resultBody.wounds, { body: 0, mind: 0 });
      assert.equal(resultBody.prevented, 1);
      assert.equal(resultBody.wear, 1);

      const resultMind = hit({ domain: "mind", injuries: 1, ward: 2 });
      assert.deepEqual(resultMind.wounds, { body: 0, mind: 0 });
      assert.equal(resultMind.prevented, 1);
      assert.equal(resultMind.wear, 1);
    });
    it("prevents only one injury per hit", () => {
      const result = hit({ domain: "body", injuries: 2, armor: 3 });
      assert.deepEqual(result.wounds, { body: 1, mind: 0 });
      assert.equal(result.prevented, 1);
      assert.equal(result.wear, 1);
    });
    it("causes injuries even if the protection absorbs all the damage", () => {
      const result = hit({ domain: "body", damage: 2, injuries: 2, armor: 3 });
      assert.deepEqual(result.stamina, { body: 6, mind: 5 });
      assert.deepEqual(result.wounds, { body: 1, mind: 0 });
    });
    it("does not wear the armor without an injury", () => {
      const result = hit({ domain: "body", damage: 4, injuries: 0, armor: 2 });
      assert.equal(result.prevented, 0);
      assert.equal(result.wear, 0);
    });
    it("prevents an injury by cover alone without any wear", () => {
      const result = hit({ domain: "body", injuries: 1, cover: 2 });
      assert.deepEqual(result.wounds, { body: 0, mind: 0 });
      assert.equal(result.prevented, 1);
      assert.equal(result.wear, 0);
    });
    it("wears the armor if there is cover as well", () => {
      const result = hit({ domain: "body", injuries: 1, armor: 1, cover: 2 });
      assert.equal(result.prevented, 1);
      assert.equal(result.wear, 1);
    });
    it("does not prevent an injury by the protection of the other domain", () => {
      const result = hit({ domain: "mind", injuries: 1, armor: 2, cover: 3 });
      assert.deepEqual(result.wounds, { body: 0, mind: 1 });
      assert.equal(result.prevented, 0);
      assert.equal(result.wear, 0);
    });
  });

  describe("wounds beyond the third of a domain (KR p. 20, 23)", () => {
    it("turns the fourth wound of a domain into one of the other domain", () => {
      const resultBody = hit({ domain: "body", injuries: 1, wounds: { body: 3, mind: 0 } });
      assert.deepEqual(resultBody.wounds, { body: 3, mind: 1 });

      const resultMind = hit({ domain: "mind", injuries: 1, wounds: { body: 0, mind: 3 } });
      assert.deepEqual(resultMind.wounds, { body: 1, mind: 3 });
    });
    it("splits the injuries of one hit between the domains", () => {
      const resultBody = hit({ domain: "body", injuries: 3, wounds: { body: 2, mind: 0 } });
      assert.deepEqual(resultBody.wounds, { body: 3, mind: 2 });

      const resultMind = hit({ domain: "mind", injuries: 3, wounds: { body: 0, mind: 2 } });
      assert.deepEqual(resultMind.wounds, { body: 2, mind: 3 });
    });
    it("does not prevent a turned wound by the protection of the other domain", () => {
      const resultBody = hit({ domain: "body", injuries: 1, ward: 2, wounds: { body: 3, mind: 0 } });
      assert.deepEqual(resultBody.wounds, { body: 3, mind: 1 });
      assert.equal(resultBody.prevented, 0);
      assert.equal(resultBody.wear, 0);

      const resultMind = hit({ domain: "mind", injuries: 1, armor: 2, wounds: { body: 0, mind: 3 } });
      assert.deepEqual(resultMind.wounds, { body: 1, mind: 3 });
      assert.equal(resultMind.prevented, 0);
      assert.equal(resultMind.wear, 0);
    });
  });

  describe("unconscious and dead (KR p. 8-9, 20, 23)", () => {
    it("is unconscious only if both stamina are at 0", () => {
      const resultAwake = hit({ domain: "body", damage: 2, stamina: { body: 2, mind: 1 } });
      assert.deepEqual(resultAwake.stamina, { body: 0, mind: 1 });
      assert.equal(resultAwake.unconscious, false);

      const resultUnconscious = hit({ domain: "body", damage: 3, stamina: { body: 2, mind: 1 } });
      assert.deepEqual(resultUnconscious.stamina, { body: 0, mind: 0 });
      assert.equal(resultUnconscious.unconscious, true);

      const resultOtherEmpty = hit({ domain: "body", damage: 1, stamina: { body: 6, mind: 0 } });
      assert.deepEqual(resultOtherEmpty.stamina, { body: 5, mind: 0 });
      assert.equal(resultOtherEmpty.unconscious, false);
    });
    it("survives the sixth wound", () => {
      const result = hit({ domain: "body", injuries: 1, wounds: { body: 2, mind: 3 } });
      assert.deepEqual(result.wounds, { body: 3, mind: 3 });
      assert.equal(result.dead, false);
    });
    it("dies from the seventh wound, whatever its domain", () => {
      const resultBody = hit({ domain: "body", injuries: 1, wounds: { body: 3, mind: 3 } });
      assert.deepEqual(resultBody.wounds, { body: 3, mind: 3 });
      assert.equal(resultBody.dead, true);

      const resultMind = hit({ domain: "mind", injuries: 1, wounds: { body: 3, mind: 3 } });
      assert.deepEqual(resultMind.wounds, { body: 3, mind: 3 });
      assert.equal(resultMind.dead, true);
    });
    it("dies if one hit causes more wounds than there is room for", () => {
      const result = hit({ domain: "body", injuries: 3, wounds: { body: 3, mind: 2 } });
      assert.deepEqual(result.wounds, { body: 3, mind: 3 });
      assert.equal(result.dead, true);
    });
    it("survives if the protection prevents the seventh wound", () => {
      const result = hit({ domain: "body", injuries: 1, armor: 1, wounds: { body: 3, mind: 3 } });
      assert.deepEqual(result.wounds, { body: 3, mind: 3 });
      assert.equal(result.prevented, 1);
      assert.equal(result.dead, false);
    });
  });

  it("does not change the given objects", () => {
    const stamina = { body: 6, mind: 5 };
    const wounds = { body: 0, mind: 0 };
    hit({ damage: 4, injuries: 1, stamina, wounds });
    assert.deepEqual(stamina, { body: 6, mind: 5 });
    assert.deepEqual(wounds, { body: 0, mind: 0 });
  });

  describe("invalid input", () => {
    it("rejects an unknown domain", () => {
      assert.throws(() => hit({ domain: "soul" }), RangeError);
    });
    it("rejects damage and injuries that are no integers of at least 0", () => {
      for (const key of ["damage", "injuries"]) {
        assert.throws(() => hit({ [key]: -1 }), RangeError, `${key}: -1`);
        assert.throws(() => hit({ [key]: 1.5 }), TypeError, `${key}: 1.5`);
        assert.throws(() => hit({ [key]: "1" }), TypeError, `${key}: "1"`);
      }
    });
    it("rejects invalid protection", () => {
      for (const key of ["armor", "ward", "cover"]) {
        assert.throws(() => hit({ [key]: -1 }), RangeError, `${key}: -1`);
      }
    });
    it("rejects stamina that is no integer of at least 0", () => {
      assert.throws(() => hit({ stamina: { body: -1, mind: 5 } }), RangeError);
      assert.throws(() => hit({ stamina: { body: 6, mind: -1 } }), RangeError);
      assert.throws(() => hit({ stamina: { body: 1.5, mind: 5 } }), TypeError);
      assert.throws(() => hit({ stamina: { body: 6, mind: 1.5 } }), TypeError);
      assert.throws(() => hit({ stamina: { mind: 5 } }), TypeError);
      assert.throws(() => hit({ stamina: { body: 6 } }), TypeError);
    });
    it("rejects wounds that are no integers from 0 to 3", () => {
      for (const value of [-1, 4]) {
        assert.throws(() => hit({ wounds: { body: value, mind: 0 } }), RangeError, `body: ${value}`);
        assert.throws(() => hit({ wounds: { body: 0, mind: value } }), RangeError, `mind: ${value}`);
      }
      assert.throws(() => hit({ wounds: { body: 1.5, mind: 0 } }), TypeError);
      assert.throws(() => hit({ wounds: { body: 0, mind: 1.5 } }), TypeError);
      assert.throws(() => hit({ wounds: { mind: 0 } }), TypeError);
      assert.throws(() => hit({ wounds: { body: 0 } }), TypeError);
    });
  });
});
