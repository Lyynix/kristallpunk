import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  TIE_ORDER,
  sortOrder,
  RESOLVE_TURN_ORDER_TYPE,
  HOLD_INDEFINITELY,
  resolveTurnOrderChange,
  canMove,
  INITIATIVE_STEP,
  nextTurnIndex,
  previousTurnIndex
} from "../../module/rules/combat.mjs";

describe("HOLD_INDEFINITELY", () => {
  it("survives storage unchanged (JSON round trip), unlike -Infinity", () => {
    const json = JSON.stringify({ hold: HOLD_INDEFINITELY });
    const parsed = JSON.parse(json);
    assert.equal(parsed.hold, HOLD_INDEFINITELY);
  });
  it("is a finite number, so it counts as holding where holds are recognized by Number.isFinite", () => {
    assert.ok(Number.isFinite(HOLD_INDEFINITELY));
  });
});

describe("sortOrder", () => {
  describe("initiative", () => {
    it("is higher for a higher initiative (Kurzregeln 1.0, p. 14)", () => {
      assert.ok(
        sortOrder({ initiative: 2, isProtagonist: false }) > sortOrder({ initiative: 1, isProtagonist: false })
      );
    });
    it("orders negative initiatives below zero and positive ones (p. 8)", () => {
      assert.ok(
        sortOrder({ initiative: 1, isProtagonist: false }) > sortOrder({ initiative: -1, isProtagonist: false })
      );
      assert.ok(
        sortOrder({ initiative: 0, isProtagonist: false }) > sortOrder({ initiative: -1, isProtagonist: false })
      );
      assert.ok(
        sortOrder({ initiative: 1, isProtagonist: false }) > sortOrder({ initiative: 0, isProtagonist: false })
      );
    });
    it("is -Infinity without initiative (null, NaN or left out)", () => {
      assert.equal(sortOrder({ initiative: null, isProtagonist: false }), -Infinity);
      assert.equal(sortOrder({ isProtagonist: false }), -Infinity);
      assert.equal(sortOrder({ initiative: NaN, isProtagonist: false }), -Infinity);
    });
    it("infinite initiative gets passed through", () => {
      assert.equal(sortOrder({ initiative: Infinity, isProtagonist: false }), Infinity);
      assert.equal(sortOrder({ initiative: -Infinity, isProtagonist: false }), -Infinity);
    });
  });

  describe("protagonists", () => {
    it("puts a protagonist before another figure with the same initiative (p. 14)", () => {
      assert.ok(sortOrder({ initiative: 1, isProtagonist: true }) > sortOrder({ initiative: 1, isProtagonist: false }));
    });
    it("never puts a protagonist before a higher initiative", () => {
      assert.ok(sortOrder({ initiative: 2, isProtagonist: false }) > sortOrder({ initiative: 1, isProtagonist: true }));
    });
    it("keeps the order at the border between negative and positive initiatives", () => {
      assert.ok(
        sortOrder({ initiative: 0, isProtagonist: false }) > sortOrder({ initiative: -1, isProtagonist: true })
      );
    });
    it("is -Infinity without initiative, even for a protagonist", () => {
      assert.equal(sortOrder({ initiative: null, isProtagonist: true }), -Infinity);
    });
  });

  describe("tie order", () => {
    it("puts a higher tie order first within the same initiative and status", () => {
      assert.ok(
        sortOrder({ initiative: 1, isProtagonist: false, tieOrder: 2 }) >
          sortOrder({ initiative: 1, isProtagonist: false, tieOrder: 1 })
      );
    });
    it("never lets the tie order outrank the protagonist status", () => {
      assert.ok(
        sortOrder({ initiative: 1, isProtagonist: true, tieOrder: TIE_ORDER.min }) >
          sortOrder({ initiative: 1, isProtagonist: false, tieOrder: TIE_ORDER.max })
      );
    });
    it("never lets the tie order outrank a higher initiative", () => {
      assert.ok(
        sortOrder({ initiative: 2, isProtagonist: false, tieOrder: TIE_ORDER.min }) >
          sortOrder({ initiative: 1, isProtagonist: true, tieOrder: TIE_ORDER.max })
      );
    });
    it("treats a missing tie order as the middle of its range", () => {
      assert.equal(
        sortOrder({ initiative: 1, isProtagonist: false, tieOrder: null }),
        sortOrder({ initiative: 1, isProtagonist: false, tieOrder: (TIE_ORDER.min + TIE_ORDER.max) / 2 })
      );
      assert.equal(
        sortOrder({ initiative: 1, isProtagonist: false }),
        sortOrder({ initiative: 1, isProtagonist: false, tieOrder: (TIE_ORDER.min + TIE_ORDER.max) / 2 })
      );
    });
    it("treats a NaN tie order as the middle of its range", () => {
      assert.equal(
        sortOrder({ initiative: 1, isProtagonist: false, tieOrder: NaN }),
        sortOrder({ initiative: 1, isProtagonist: false, tieOrder: (TIE_ORDER.min + TIE_ORDER.max) / 2 })
      );
    });
    it("caps a tie order outside its range", () => {
      assert.equal(
        sortOrder({ initiative: 1, isProtagonist: false, tieOrder: -1 }),
        sortOrder({ initiative: 1, isProtagonist: false, tieOrder: TIE_ORDER.min })
      );
      assert.equal(
        sortOrder({ initiative: 1, isProtagonist: false, tieOrder: -Infinity }),
        sortOrder({ initiative: 1, isProtagonist: false, tieOrder: TIE_ORDER.min })
      );
      assert.equal(
        sortOrder({ initiative: 1, isProtagonist: false, tieOrder: 101 }),
        sortOrder({ initiative: 1, isProtagonist: false, tieOrder: TIE_ORDER.max })
      );
      assert.equal(
        sortOrder({ initiative: 1, isProtagonist: false, tieOrder: Infinity }),
        sortOrder({ initiative: 1, isProtagonist: false, tieOrder: TIE_ORDER.max })
      );
    });
  });

  describe("hold", () => {
    it("returns the hold value instead of the calculation", () => {
      assert.equal(sortOrder({ initiative: 1, isProtagonist: false, hold: 5 }), 5);
    });
    it("takes a hold value of 0", () => {
      assert.equal(sortOrder({ initiative: 1, isProtagonist: false, hold: 0 }), 0);
    });
    it("ignores initiative, status and tie order while holding", () => {
      assert.equal(sortOrder({ initiative: 1, isProtagonist: false, tieOrder: 2, hold: 5 }), 5);
    });
    it("is -Infinity without initiative, even while holding", () => {
      assert.equal(sortOrder({ initiative: null, isProtagonist: false, hold: 5 }), -Infinity);
    });
    it("ignores a NaN hold value", () => {
      assert.equal(
        sortOrder({ initiative: 1, isProtagonist: false, hold: NaN }),
        sortOrder({ initiative: 1, isProtagonist: false })
      );
    });
  });

  describe("hold indefinitely (KR p. 14, #73)", () => {
    it("returns HOLD_INDEFINITELY for a combatant holding indefinitely", () => {
      assert.equal(sortOrder({ initiative: 2, isProtagonist: false, hold: HOLD_INDEFINITELY }), HOLD_INDEFINITELY);
    });
    it("puts it behind every combatant with initiative, also negative initiatives and other holds", () => {
      const withIni = sortOrder({ initiative: 2, isProtagonist: false });
      const withNeg = sortOrder({ initiative: -2, isProtagonist: false });
      const withHold = sortOrder({ initiative: 1, isProtagonist: false, hold: -5000 });
      const indefinite = sortOrder({ initiative: 2, isProtagonist: false, hold: HOLD_INDEFINITELY });
      assert.ok(withIni > indefinite);
      assert.ok(withNeg > indefinite);
      assert.ok(withHold > indefinite);
    });
    it("puts it before combatants without initiative", () => {
      const withoutIni = sortOrder({ initiative: null, isProtagonist: false });
      const withNegInfIni = sortOrder({ initiative: -Infinity, isProtagonist: false });
      const indefinite = sortOrder({ initiative: 2, isProtagonist: false, hold: HOLD_INDEFINITELY });
      assert.ok(indefinite > withoutIni);
      assert.ok(indefinite > withNegInfIni);
    });
    it("gives the same sort value to several combatants holding indefinitely (the document breaks the tie)", () => {
      const prot0 = sortOrder({ initiative: 2, isProtagonist: true, hold: HOLD_INDEFINITELY });
      const prot1 = sortOrder({ initiative: 0, isProtagonist: false, tieOrder: 2, hold: HOLD_INDEFINITELY });
      const prot2 = sortOrder({ initiative: -3, isProtagonist: false, hold: HOLD_INDEFINITELY });
      assert.equal(prot0, prot1);
      assert.equal(prot1, prot2);
    });
  });
});

/**
 * Emulates the initiative order with only necessary data for testing the turn order resolution.
 */
class TestTurnOrder {
  constructor() {
    this.combatants = [];
  }

  /**
   * Add a protagonist to the combatants list and sort it according to the sortOrder function
   * @param {string} name - The name of the combatant.
   * @param {number} initiative - The initiative value of the combatant.
   * @param {number} [tieOrder] - The tie order value of the combatant.
   * @param {number} [hold] - A hold value for this round, if any.
   */
  pg(name, initiative, tieOrder, hold) {
    this._addData({ name, initiative, tieOrder, isProtagonist: true, hold });
    return this;
  }

  /**
   * Add an npc to the combatants list and sort it according to the sortOrder function
   * @param {string} name - The name of the combatant.
   * @param {number} initiative - The initiative value of the combatant.
   * @param {number} [tieOrder] - The tie order value of the combatant.
   * @param {number} [hold] - A hold value for this round, if any.
   */
  npc(name, initiative, tieOrder, hold) {
    this._addData({ name, initiative, tieOrder, isProtagonist: false, hold });
    return this;
  }
  _addData(data = { name, initiative, tieOrder, isProtagonist, hold }) {
    this.combatants.push(data);
    this.combatants.sort((a, b) => {
      const orderA = sortOrder(a);
      const orderB = sortOrder(b);

      if (orderA === orderB) return 0;
      return orderB - orderA;
    });
  }

  /**
   * Returns the index of the combatant with the specified name.
   * @param {string} name - Name of the combatant to find.
   * @returns {number} - The index of the combatant.
   * @throws {Error} - If the combatant with the specified name is not found.
   */
  indexOf(name) {
    const index = this.combatants.findIndex(c => c.name === name);
    if (index === -1) throw new Error(`Combatant with name "${name}" not found.`);
    return index;
  }

  /**
   * Returns the combatant with the specified name.
   * @param {string} name - Name of the combatant to find.
   * @returns {Object} - The combatant object.
   * @throws {Error} - If the combatant with the specified name is not found.
   */
  get(name) {
    return this.combatants[this.indexOf(name)];
  }

  /**
   * Returns the index that is needed to move a combatant to the position before the targeted entry.
   * @param {string} name - name of the targeted entry
   * @returns {number} - The index of the targeted entry.
   * @throws {Error} - If the combatant with the specified name is not found.
   */
  indexBefore(name) {
    return this.indexOf(name);
  }

  /**
   * Returns the index that is needed to move a combatant to the position after the targeted entry.
   * @param {string} name - name of the targeted entry
   * @returns {number} - The index of the targeted entry + 1.
   * @throws {Error} - If the combatant with the specified name is not found.
   */
  indexAfter(name) {
    return this.indexOf(name) + 1;
  }
}

describe("resolveTurnOrderChange", () => {
  describe("no change", () => {
    it("does nothing when dropped onto its own place (to === from)", () => {
      const turnOrder = new TestTurnOrder().pg("A", 1).pg("B", 1).pg("C", 1);
      const from = turnOrder.indexOf("B");
      const to = turnOrder.indexBefore("B");
      const result = resolveTurnOrderChange({ order: turnOrder.combatants, from, to, turn: 0 });
      assert.equal(result.type, RESOLVE_TURN_ORDER_TYPE.NO_CHANGE);
    });
    it("does nothing when dropped right below itself (to === from + 1)", () => {
      const turnOrder = new TestTurnOrder().pg("A", 1).pg("B", 1).pg("C", 1);
      const from = turnOrder.indexOf("B");
      const to = turnOrder.indexAfter("B");
      const result = resolveTurnOrderChange({ order: turnOrder.combatants, from, to, turn: 0 });
      assert.equal(result.type, RESOLVE_TURN_ORDER_TYPE.NO_CHANGE);
    });
  });

  describe("tie order", () => {
    it("moves up within the tie group, between its new neighbors", () => {
      const turnOrder = new TestTurnOrder().pg("A", 2, 1).pg("B", 1, 3).pg("C", 1, 2).pg("D", 1, 1);
      const from = turnOrder.indexOf("D");
      const to = turnOrder.indexAfter("B");
      const result = resolveTurnOrderChange({ order: turnOrder.combatants, from, to, turn: 0 });
      assert.equal(result.type, RESOLVE_TURN_ORDER_TYPE.TIE_ORDER);
      assert.ok(result.value < turnOrder.get("B").tieOrder);
      assert.ok(result.value > turnOrder.get("C").tieOrder);
    });
    it("moves down within the tie group, between its new neighbors", () => {
      const turnOrder = new TestTurnOrder().pg("A", 2, 1).pg("B", 1, 3).pg("C", 1, 2).pg("D", 1, 1);
      const from = turnOrder.indexOf("B");
      const to = turnOrder.indexAfter("C");
      const result = resolveTurnOrderChange({ order: turnOrder.combatants, from, to, turn: 0 });
      assert.equal(result.type, RESOLVE_TURN_ORDER_TYPE.TIE_ORDER);
      assert.ok(result.value < turnOrder.get("C").tieOrder);
      assert.ok(result.value > turnOrder.get("D").tieOrder);
    });
    it("moves to the top of the tie group, between the top value and the maximum", () => {
      const turnOrder = new TestTurnOrder().pg("A", 2, 1).pg("B", 1, 3).pg("C", 1, 2).pg("D", 1, 1);
      const from = turnOrder.indexOf("C");
      const to = turnOrder.indexBefore("B");
      const result = resolveTurnOrderChange({ order: turnOrder.combatants, from, to, turn: 0 });
      assert.equal(result.type, RESOLVE_TURN_ORDER_TYPE.TIE_ORDER);
      assert.ok(result.value < TIE_ORDER.max);
      assert.ok(result.value > turnOrder.get("B").tieOrder);
    });
    it("moves to the bottom of the tie group, between the bottom value and the minimum", () => {
      const turnOrder = new TestTurnOrder().pg("A", 2, 1).pg("B", 1, 3).pg("C", 1, 2).pg("D", 1, 1);
      const from = turnOrder.indexOf("B");
      const to = turnOrder.indexAfter("D");
      const result = resolveTurnOrderChange({ order: turnOrder.combatants, from, to, turn: 1 });
      assert.equal(result.type, RESOLVE_TURN_ORDER_TYPE.TIE_ORDER);
      assert.ok(result.value < turnOrder.get("D").tieOrder);
      assert.ok(result.value > TIE_ORDER.min);
    });
    it("stays a tie order when dropped between its group and the next lower one", () => {
      const turnOrder = new TestTurnOrder().pg("A", 2, 3).pg("B", 2, 2).pg("C", 2, 1).pg("D", 1, 1);
      const from = turnOrder.indexOf("B");
      const to = turnOrder.indexAfter("C");
      const result = resolveTurnOrderChange({ order: turnOrder.combatants, from, to, turn: 0 });
      assert.equal(result.type, RESOLVE_TURN_ORDER_TYPE.TIE_ORDER);
      assert.ok(result.value < turnOrder.get("C").tieOrder);
      assert.ok(result.value > TIE_ORDER.min);
    });
    it("lets the active combatant move within its group (until announcing, #67)", () => {
      const turnOrder = new TestTurnOrder().pg("A", 2, 1).pg("B", 1, 3).pg("C", 1, 2).pg("D", 1, 1);
      const from = turnOrder.indexOf("B");
      const to = turnOrder.indexAfter("D");
      const result = resolveTurnOrderChange({ order: turnOrder.combatants, from, to, turn: 1 });
      assert.equal(result.type, RESOLVE_TURN_ORDER_TYPE.TIE_ORDER);
    });
    it("lets others move ahead of the active combatant within their group", () => {
      const turnOrder = new TestTurnOrder().pg("A", 2, 1).pg("B", 1, 3).pg("C", 1, 2).pg("D", 1, 1);
      const from = turnOrder.indexOf("C");
      const to = turnOrder.indexBefore("B");
      const result = resolveTurnOrderChange({ order: turnOrder.combatants, from, to, turn: 1 });
      assert.equal(result.type, RESOLVE_TURN_ORDER_TYPE.TIE_ORDER);
    });
    it("lands between a holding neighbor and the group member above", () => {
      const turnOrder = new TestTurnOrder().pg("A", 1, 4).pg("B", 1, 3).pg("C", 1, 2);
      const holdVal = (sortOrder(turnOrder.get("B")) + sortOrder(turnOrder.get("C"))) / 2;
      turnOrder.pg("holder", 3, 8, holdVal);
      assert.ok(sortOrder(turnOrder.get("B")) > sortOrder(turnOrder.get("holder")));
      assert.ok(sortOrder(turnOrder.get("C")) < sortOrder(turnOrder.get("holder")));

      const from = turnOrder.indexOf("A");
      const to = turnOrder.indexAfter("B");
      const result = resolveTurnOrderChange({ order: turnOrder.combatants, from, to, turn: 0 });

      assert.equal(result.type, RESOLVE_TURN_ORDER_TYPE.TIE_ORDER);
      assert.ok(result.value < turnOrder.get("B").tieOrder);
      assert.ok(result.value > turnOrder.get("C").tieOrder);

      const newData = { ...turnOrder.get("A"), tieOrder: result.value };
      assert.ok(sortOrder(newData) > sortOrder(turnOrder.get("holder")));
    });
  });

  describe("hold", () => {
    it("holds when a player moves behind the own initiative", () => {
      const turnOrder = new TestTurnOrder().pg("A", 2, 1).pg("B", 1, 2).pg("C", 1, 1);
      const from = turnOrder.indexOf("A");
      const to = turnOrder.indexAfter("B");
      const result = resolveTurnOrderChange({ order: turnOrder.combatants, from, to, turn: 0 });

      assert.equal(result.type, RESOLVE_TURN_ORDER_TYPE.HOLD);
    });
    it("holds when moved into a lower group of protagonists or other figures", () => {
      const turnOrder = new TestTurnOrder().pg("A", 2, 1).pg("B", 1, 2).pg("C", 1, 1).npc("D", 1, 2).npc("E", 1, 1);
      const from = turnOrder.indexOf("A");
      const to = turnOrder.indexAfter("D");
      const result = resolveTurnOrderChange({ order: turnOrder.combatants, from, to, turn: 0 });
      assert.equal(result.type, RESOLVE_TURN_ORDER_TYPE.HOLD);
      assert.ok(sortOrder(turnOrder.get("D")) > result.value);
      assert.ok(sortOrder(turnOrder.get("E")) < result.value);
    });
    it("puts the hold value between the sort values of the new neighbors", () => {
      const turnOrder = new TestTurnOrder().pg("A", 2, 1).pg("B", 1, 2).pg("C", 1, 1);
      const from = turnOrder.indexOf("A");
      const to = turnOrder.indexAfter("B");
      const result = resolveTurnOrderChange({ order: turnOrder.combatants, from, to, turn: 0 });

      assert.equal(result.type, RESOLVE_TURN_ORDER_TYPE.HOLD);
      assert.ok(sortOrder(turnOrder.get("B")) > result.value);
      assert.ok(sortOrder(turnOrder.get("C")) < result.value);
    });
    it("always holds with forceHold, also within a tie group", () => {
      const turnOrder = new TestTurnOrder().pg("A", 1, 3).pg("B", 1, 2).pg("C", 1, 1);
      const from = turnOrder.indexOf("A");
      const to = turnOrder.indexAfter("B");
      const result = resolveTurnOrderChange({ order: turnOrder.combatants, from, to, turn: 0, forceHold: true });

      assert.equal(result.type, RESOLVE_TURN_ORDER_TYPE.HOLD);
    });
    it("holds in front of the active combatant (stepping in 'now')", () => {
      const turnOrder = new TestTurnOrder().pg("A", 3, 1).pg("B", 2, 1).pg("C", 1, 1);
      const holdVal = (sortOrder(turnOrder.get("B")) + sortOrder(turnOrder.get("C"))) / 2;
      turnOrder.pg("holder", 4, 1, holdVal);
      assert.ok(sortOrder(turnOrder.get("B")) > sortOrder(turnOrder.get("holder")));
      assert.ok(sortOrder(turnOrder.get("C")) < sortOrder(turnOrder.get("holder")));

      const from = turnOrder.indexOf("holder");
      const to = turnOrder.indexBefore("B");
      const result = resolveTurnOrderChange({ order: turnOrder.combatants, from, to, turn: 1 });
      assert.equal(result.type, RESOLVE_TURN_ORDER_TYPE.HOLD);
      assert.ok(sortOrder(turnOrder.get("A")) > result.value);
      assert.ok(sortOrder(turnOrder.get("B")) < result.value);
    });
    it("holds before the first combatant with initiative", () => {
      const turnOrder = new TestTurnOrder().pg("A", 3, 1).pg("B", 2, 1).pg("C", 1, 1);
      const from = turnOrder.indexOf("C");
      const to = turnOrder.indexBefore("A");
      const result = resolveTurnOrderChange({
        order: turnOrder.combatants,
        from,
        to,
        turn: 0,
        forceHold: true,
        acrossGroups: true
      });
      assert.equal(result.type, RESOLVE_TURN_ORDER_TYPE.HOLD);
      assert.ok(sortOrder(turnOrder.get("A")) < result.value);
    });
    it("holds behind the last combatant with initiative", () => {
      const turnOrder = new TestTurnOrder().pg("A", 3, 1).pg("B", 2, 1).pg("C", 1, 1);
      const from = turnOrder.indexOf("A");
      const to = turnOrder.indexAfter("C");
      const result = resolveTurnOrderChange({ order: turnOrder.combatants, from, to, turn: 0 });
      assert.equal(result.type, RESOLVE_TURN_ORDER_TYPE.HOLD);
      assert.ok(sortOrder(turnOrder.get("C")) > result.value);
    });
  });

  describe("forbidden", () => {
    it("forbids a player to move ahead of the own initiative", () => {
      const turnOrder = new TestTurnOrder().pg("A", 3, 1).pg("B", 2, 1).pg("C", 1, 1);
      const from = turnOrder.indexOf("C");
      const to = turnOrder.indexAfter("A");
      const result = resolveTurnOrderChange({ order: turnOrder.combatants, from, to, turn: 0 });
      assert.equal(result.type, RESOLVE_TURN_ORDER_TYPE.FORBIDDEN);
    });
    it("forbids moving a figure that has already acted this round", () => {
      const turnOrder = new TestTurnOrder().pg("A", 3, 1).pg("B", 2, 1).pg("C", 1, 1);
      const from = turnOrder.indexOf("A");
      const to = turnOrder.indexAfter("C");
      const result = resolveTurnOrderChange({ order: turnOrder.combatants, from, to, turn: 1 });
      assert.equal(result.type, RESOLVE_TURN_ORDER_TYPE.FORBIDDEN);
    });
    it("forbids moving to a place that has already acted this round, also with forceHold and acrossGroups", () => {
      const turnOrder = new TestTurnOrder().pg("A", 1, 3).pg("B", 1, 2).pg("C", 1, 1);
      const from = turnOrder.indexOf("C");
      const to = turnOrder.indexBefore("A");
      const resultProt = resolveTurnOrderChange({ order: turnOrder.combatants, from, to, turn: 1 });
      const resultGM = resolveTurnOrderChange({
        order: turnOrder.combatants,
        from,
        to,
        turn: 1,
        forceHold: true,
        acrossGroups: true
      });
      assert.equal(resultProt.type, RESOLVE_TURN_ORDER_TYPE.FORBIDDEN);
      assert.equal(resultGM.type, RESOLVE_TURN_ORDER_TYPE.FORBIDDEN);
    });
    it("forbids moving a figure without initiative", () => {
      const turnOrder = new TestTurnOrder().pg("A", 3, 1).pg("B", 2, 1).pg("C", null);
      const from = turnOrder.indexOf("C");
      const to = turnOrder.indexAfter("A");
      const result = resolveTurnOrderChange({ order: turnOrder.combatants, from, to, turn: 0 });
      assert.equal(result.type, RESOLVE_TURN_ORDER_TYPE.FORBIDDEN);
    });
    it("forbids dropping among or behind figures without initiative", () => {
      const turnOrder = new TestTurnOrder().pg("A", 3, 1).pg("B", null).pg("C", null);
      const from = turnOrder.indexOf("A");
      const toAmong = turnOrder.indexAfter("B");
      const toBehind = turnOrder.indexAfter("C");
      const resultAmong = resolveTurnOrderChange({ order: turnOrder.combatants, from, to: toAmong, turn: 0 });
      const resultBehind = resolveTurnOrderChange({ order: turnOrder.combatants, from, to: toBehind, turn: 0 });
      assert.equal(resultAmong.type, RESOLVE_TURN_ORDER_TYPE.FORBIDDEN);
      assert.equal(resultBehind.type, RESOLVE_TURN_ORDER_TYPE.FORBIDDEN);
    });
    it("forbids moving a figure with infinite initiative", () => {
      const turnOrder = new TestTurnOrder().pg("A", Infinity).pg("B", 2, 1).pg("C", 1, 1);
      const from = turnOrder.indexOf("A");
      const to = turnOrder.indexAfter("C");
      const result = resolveTurnOrderChange({ order: turnOrder.combatants, from, to, turn: 0 });
      assert.equal(result.type, RESOLVE_TURN_ORDER_TYPE.FORBIDDEN);
    });
    it("forbids every move before the combat has started (turn null), also with forceHold and acrossGroups (#61)", () => {
      const turnOrder = new TestTurnOrder().pg("A", 3, 1).pg("B", 2, 1).pg("C", 1, 1);
      const from = turnOrder.indexOf("A");
      const to = turnOrder.indexAfter("C");
      const resultPlayer = resolveTurnOrderChange({ order: turnOrder.combatants, from, to, turn: null });
      const resultGM = resolveTurnOrderChange({
        order: turnOrder.combatants,
        from,
        to,
        turn: null,
        forceHold: true,
        acrossGroups: true
      });
      assert.equal(resultPlayer.type, RESOLVE_TURN_ORDER_TYPE.FORBIDDEN);
      assert.equal(resultGM.type, RESOLVE_TURN_ORDER_TYPE.FORBIDDEN);
    });
    it("forbids dropping onto its own place before the combat has started, instead of no change", () => {
      const turnOrder = new TestTurnOrder().pg("A", 3, 1).pg("B", 2, 1).pg("C", 1, 1);
      const from = turnOrder.indexOf("B");
      const toBefore = turnOrder.indexBefore("B");
      const toAfter = turnOrder.indexAfter("B");
      const resultBefore = resolveTurnOrderChange({ order: turnOrder.combatants, from, to: toBefore, turn: null });
      const resultAfter = resolveTurnOrderChange({ order: turnOrder.combatants, from, to: toAfter, turn: null });
      assert.equal(resultBefore.type, RESOLVE_TURN_ORDER_TYPE.FORBIDDEN);
      assert.equal(resultAfter.type, RESOLVE_TURN_ORDER_TYPE.FORBIDDEN);
    });
  });

  describe("forceHold alone", () => {
    it("still forbids moving ahead of the own initiative", () => {
      const turnOrder = new TestTurnOrder().pg("A", 3, 1).pg("B", 2, 1).pg("C", 1, 1);
      const from = turnOrder.indexOf("C");
      const to = turnOrder.indexAfter("A");
      const result = resolveTurnOrderChange({ order: turnOrder.combatants, from, to, turn: 0, forceHold: true });
      assert.equal(result.type, RESOLVE_TURN_ORDER_TYPE.FORBIDDEN);
    });
    it("holds in front of the active combatant of the own group", () => {
      const turnOrder = new TestTurnOrder().pg("A", 2, 1).pg("B", 1, 3).pg("C", 1, 2).pg("D", 1, 1);
      const from = turnOrder.indexOf("D");
      const to = turnOrder.indexBefore("B");
      const resultTieOrder = resolveTurnOrderChange({ order: turnOrder.combatants, from, to, turn: 1 });
      assert.equal(resultTieOrder.type, RESOLVE_TURN_ORDER_TYPE.TIE_ORDER);
      const resultHold = resolveTurnOrderChange({ order: turnOrder.combatants, from, to, turn: 1, forceHold: true });
      assert.equal(resultHold.type, RESOLVE_TURN_ORDER_TYPE.HOLD);
    });
  });

  describe("acrossGroups alone", () => {
    it("allows moving ahead of the own initiative, as a hold", () => {
      const turnOrder = new TestTurnOrder().pg("A", 3, 1).pg("B", 2, 1).pg("C", 1, 1);
      const from = turnOrder.indexOf("C");
      const to = turnOrder.indexBefore("B");
      const result = resolveTurnOrderChange({ order: turnOrder.combatants, from, to, turn: 0, acrossGroups: true });
      assert.equal(result.type, RESOLVE_TURN_ORDER_TYPE.HOLD);
    });
    it("still changes the tie order within the own group", () => {
      const turnOrder = new TestTurnOrder().pg("A", 2, 1).pg("B", 1, 3).pg("C", 1, 2).pg("D", 1, 1);
      const from = turnOrder.indexOf("D");
      const to = turnOrder.indexAfter("B");
      const resultTieOrder = resolveTurnOrderChange({ order: turnOrder.combatants, from, to, turn: 0 });
      assert.equal(resultTieOrder.type, RESOLVE_TURN_ORDER_TYPE.TIE_ORDER);
      const resultAcrossGroups = resolveTurnOrderChange({
        order: turnOrder.combatants,
        from,
        to,
        turn: 0,
        acrossGroups: true
      });
      assert.equal(resultAcrossGroups.type, RESOLVE_TURN_ORDER_TYPE.TIE_ORDER);
    });
  });

  describe("hold indefinitely as a neighbor (KR p. 14, #73)", () => {
    it("treats them as no lower neighbor: dropping above them gives the same result as without them in the list", () => {
      const turnOrder0 = new TestTurnOrder().pg("A", 4, 1).pg("B", 3, 1).pg("C", 2, 1);
      const turnOrder1 = new TestTurnOrder().pg("A", 4, 1).pg("B", 3, 1).pg("C", 2, 1).pg("D", 1, 1, HOLD_INDEFINITELY);
      const turn = turnOrder0.indexOf("A");
      const from = turnOrder0.indexOf("B");
      const to0 = turnOrder0.indexAfter("C");
      const to1 = turnOrder1.indexBefore("D");
      const result0 = resolveTurnOrderChange({ order: turnOrder0.combatants, from, to: to0, turn });
      const result1 = resolveTurnOrderChange({ order: turnOrder1.combatants, from, to: to1, turn });

      assert.deepEqual(result1, result0);
    });
    it("holds right behind the last regular combatant, at most two initiative steps below it", () => {
      const turnOrder = new TestTurnOrder().pg("A", 4, 1).pg("B", 3, 1).pg("C", 2, 1).pg("D", 1, 1, HOLD_INDEFINITELY);
      const turn = turnOrder.indexOf("A");
      const from = turnOrder.indexOf("B");
      const to = turnOrder.indexAfter("C");
      const result = resolveTurnOrderChange({ order: turnOrder.combatants, from, to, turn });

      assert.ok(result.value < sortOrder(turnOrder.get("C")));
      assert.ok(result.value > sortOrder(turnOrder.get("C")) - 2 * INITIATIVE_STEP);
    });
    it("moves to the bottom of the last tie group above them as a tie order, between the bottom value and the minimum", () => {
      const turnOrder = new TestTurnOrder().pg("A", 3, 1).pg("B", 2, 2).pg("C", 2, 1).pg("D", 1, 1, HOLD_INDEFINITELY);
      const turn = turnOrder.indexOf("A");
      const from = turnOrder.indexOf("B");
      const to = turnOrder.indexAfter("C");
      const result = resolveTurnOrderChange({ order: turnOrder.combatants, from, to, turn });

      assert.equal(result.type, RESOLVE_TURN_ORDER_TYPE.TIE_ORDER);
      assert.ok(result.value > TIE_ORDER.min);
      assert.ok(result.value < turnOrder.get("C").tieOrder);
    });
    it("never returns HOLD_INDEFINITELY or another non-finite value as the result", () => {
      const turnOrder = new TestTurnOrder()
        .pg("A", 4, 1)
        .pg("B", 3, 1)
        .npc("C", 3, 1)
        .pg("D", 2, 1)
        .pg("E", 1, 1, HOLD_INDEFINITELY)
        .npc("F", 1, 1, HOLD_INDEFINITELY);
      const order = turnOrder.combatants;
      const flagSets = [{}, { forceHold: true }, { acrossGroups: true }, { forceHold: true, acrossGroups: true }];

      for (let from = 0; from < order.length; from++) {
        for (let to = 0; to <= order.length; to++) {
          for (const flags of flagSets) {
            const result = resolveTurnOrderChange({ order, from, to, turn: 0, ...flags });
            if (!("value" in result)) continue;
            const where = `from ${order[from].name}, to ${to}, ${JSON.stringify(flags)}: ${result.value}`;
            assert.notEqual(result.value, HOLD_INDEFINITELY, where);
            assert.ok(Number.isFinite(result.value), where);
          }
        }
      }
    });
  });

  describe("positions among indefinite holds (KR p. 14, #73)", () => {
    it("forbids dropping between or behind them, also with forceHold and acrossGroups", () => {
      const turnOrder = new TestTurnOrder()
        .pg("A", 3, 1)
        .pg("B", 2, 2)
        .pg("C", 2, 1)
        .pg("D", 5, 1, HOLD_INDEFINITELY)
        .pg("E", 4, 1, HOLD_INDEFINITELY);
      const turn = turnOrder.indexOf("A");
      const from = turnOrder.indexOf("B");
      const toBetween = turnOrder.indexAfter("D");
      const toAfter = turnOrder.indexAfter("E");
      const flagSets = [{}, { forceHold: true }, { acrossGroups: true }, { forceHold: true, acrossGroups: true }];
      for (const flags of flagSets) {
        const resultBetween = resolveTurnOrderChange({
          order: turnOrder.combatants,
          from,
          to: toBetween,
          turn,
          ...flags
        });
        const resultAfter = resolveTurnOrderChange({
          order: turnOrder.combatants,
          from,
          to: toAfter,
          turn,
          ...flags
        });

        assert.equal(resultBetween.type, RESOLVE_TURN_ORDER_TYPE.FORBIDDEN);
        assert.equal(resultAfter.type, RESOLVE_TURN_ORDER_TYPE.FORBIDDEN);
      }
    });
    it("forbids the own place of a combatant holding indefinitely instead of no change (to === from + 1 inside the block)", () => {
      const turnOrder = new TestTurnOrder()
        .pg("A", 3, 1)
        .pg("B", 2, 2)
        .pg("C", 2, 1)
        .pg("D", 5, 1, HOLD_INDEFINITELY)
        .pg("E", 4, 1, HOLD_INDEFINITELY);
      const turn = turnOrder.indexOf("A");
      const from = turnOrder.indexOf("D");
      const to = turnOrder.indexBefore("E");

      const result = resolveTurnOrderChange({ order: turnOrder.combatants, from, to, turn });
      assert.equal(result.type, RESOLVE_TURN_ORDER_TYPE.FORBIDDEN);
    });
  });

  describe("moving an indefinite hold into the list (KR p. 14, #73)", () => {
    it("holds within its own tie group, without forceHold (no tie order)", () => {
      const turnOrder = new TestTurnOrder()
        .pg("A", 3, 1)
        .pg("B", 2, 2)
        .pg("C", 2, 1)
        .pg("D", 5, 1, HOLD_INDEFINITELY)
        .pg("E", 2, 3, HOLD_INDEFINITELY);
      const turn = turnOrder.indexOf("A");
      const from = turnOrder.indexOf("E");
      const to = turnOrder.indexBefore("C");

      const result = resolveTurnOrderChange({ order: turnOrder.combatants, from, to, turn });
      assert.equal(result.type, RESOLVE_TURN_ORDER_TYPE.HOLD);
    });
    it("holds in the gap above the block, although it is its own lower neighbor (no 'no change')", () => {
      const turnOrder = new TestTurnOrder()
        .pg("A", 3, 1)
        .pg("B", 2, 2)
        .pg("C", 2, 1)
        .pg("D", 5, 1, HOLD_INDEFINITELY)
        .pg("E", 4, 1, HOLD_INDEFINITELY);
      const turn = turnOrder.indexOf("A");
      const from = turnOrder.indexOf("D");
      const to = turnOrder.indexAfter("C");

      const result = resolveTurnOrderChange({ order: turnOrder.combatants, from, to, turn });
      assert.equal(result.type, RESOLVE_TURN_ORDER_TYPE.HOLD);
    });
    it("still forbids a player to move it ahead of its own initiative", () => {
      const turnOrder = new TestTurnOrder()
        .pg("A", 3, 2)
        .pg("B", 3, 1)
        .pg("C", 2, 2)
        .pg("D", 2, 1)
        .pg("E", 2, 3, HOLD_INDEFINITELY)
        .pg("F", 4, 1, HOLD_INDEFINITELY);
      const turn = turnOrder.indexOf("A");
      const from = turnOrder.indexOf("E");
      const to = turnOrder.indexBefore("B");

      const result = resolveTurnOrderChange({ order: turnOrder.combatants, from, to, turn });
      assert.equal(result.type, RESOLVE_TURN_ORDER_TYPE.FORBIDDEN);
    });
    it("holds ahead of its own initiative with acrossGroups", () => {
      const turnOrder = new TestTurnOrder()
        .pg("A", 3, 2)
        .pg("B", 3, 1)
        .pg("C", 2, 2)
        .pg("D", 2, 1)
        .pg("E", 2, 3, HOLD_INDEFINITELY)
        .pg("F", 4, 1, HOLD_INDEFINITELY);
      const turn = turnOrder.indexOf("A");
      const from = turnOrder.indexOf("E");
      const to = turnOrder.indexBefore("B");

      const result = resolveTurnOrderChange({ order: turnOrder.combatants, from, to, turn, acrossGroups: true });
      assert.equal(result.type, RESOLVE_TURN_ORDER_TYPE.HOLD);
    });
    it("can step in 'now' in front of the active combatant", () => {
      const turnOrder = new TestTurnOrder()
        .pg("A", 3, 2)
        .pg("B", 3, 1)
        .pg("C", 2, 2)
        .pg("D", 2, 1)
        .pg("E", 2, 3, HOLD_INDEFINITELY)
        .pg("F", 4, 1, HOLD_INDEFINITELY);
      const turn = turnOrder.indexOf("C");
      const from = turnOrder.indexOf("E");
      const to = turnOrder.indexBefore("C");

      const result = resolveTurnOrderChange({ order: turnOrder.combatants, from, to, turn, forceHold: true });
      assert.equal(result.type, RESOLVE_TURN_ORDER_TYPE.HOLD);
    });
  });
});

describe("canMove", () => {
  describe("before the combat has started", () => {
    it("forbids moving before the combat has started (turn null), even with initiative (#61)", () => {
      assert.equal(canMove({ initiative: 4, from: 2, turn: null }), false);
    });
  });

  describe("position relative to the turn", () => {
    it("allows moving a combatant that has not acted yet this round (from > turn) (Kurzregeln 1.0, p. 14)", () => {
      assert.equal(canMove({ initiative: 4, from: 2, turn: 1 }), true);
    });
    it("allows moving the active combatant (from === turn), until announcing an action", () => {
      assert.equal(canMove({ initiative: 4, from: 2, turn: 2, actionAnnounced: false }), true);
    });
    it("forbids moving a combatant that has already acted this round (from < turn)", () => {
      assert.equal(canMove({ initiative: 4, from: 1, turn: 2 }), false);
    });
    it("forbids moving after announcing an action for the active combatant (#67)", () => {
      assert.equal(canMove({ initiative: 4, from: 2, turn: 2, actionAnnounced: true }), false);
    });
    it("treats turn 0 as a started combat, not like null", () => {
      assert.equal(canMove({ initiative: 4, from: 0, turn: 0 }), true);
    });
  });

  describe("initiative", () => {
    it("forbids moving without initiative (null, undefined or NaN)", () => {
      assert.equal(canMove({ initiative: null, from: 2, turn: 1 }), false);
      assert.equal(canMove({ initiative: undefined, from: 2, turn: 1 }), false);
      assert.equal(canMove({ initiative: Number.NaN, from: 2, turn: 1 }), false);
    });
    it("forbids moving with infinite initiative", () => {
      assert.equal(canMove({ initiative: -Number.Infinity, from: 2, turn: 1 }), false);
      assert.equal(canMove({ initiative: Number.Infinity, from: 2, turn: 1 }), false);
    });
    it("allows moving with an initiative of 0 or below (p. 8)", () => {
      assert.equal(canMove({ initiative: 0, from: 2, turn: 1 }), true);
      assert.equal(canMove({ initiative: -2, from: 2, turn: 1 }), true);
    });
  });
});

describe("nextTurnIndex", () => {
  it("goes to the next combatant", () => {
    const turnOrder = new TestTurnOrder().pg("A", 4, 1).pg("B", 3, 1).pg("C", 2, 1).pg("D", 1, 1);
    const turn = turnOrder.indexOf("A");
    const nextIndex = nextTurnIndex({ order: turnOrder.combatants, turn });

    assert.equal(nextIndex, turnOrder.indexOf("B"));
  });
  it("skips combatants holding indefinitely, also several in a row", () => {
    const turnOrder = new TestTurnOrder()
      .pg("A", 4, 1)
      .pg("B", 3, 1, HOLD_INDEFINITELY)
      .pg("C", 2, 1, HOLD_INDEFINITELY)
      .pg("D", null);
    const turn = turnOrder.indexOf("A");
    const nextIndex = nextTurnIndex({ order: turnOrder.combatants, turn });

    assert.equal(nextIndex, turnOrder.indexOf("D"));
  });
  it("gives combatants without initiative behind the indefinite holds their turn", () => {
    const turnOrder = new TestTurnOrder().pg("A", 4, 1).pg("B", 3, 1).pg("C", 2, 1, HOLD_INDEFINITELY).pg("D", null);
    const turn = turnOrder.indexOf("B");
    const nextIndex = nextTurnIndex({ order: turnOrder.combatants, turn });

    assert.equal(nextIndex, turnOrder.indexOf("D"));
  });
  it("returns null when only indefinite holds follow (next round)", () => {
    const turnOrder = new TestTurnOrder()
      .pg("A", 4, 1)
      .pg("B", 3, 1)
      .pg("C", 2, 1, HOLD_INDEFINITELY)
      .pg("D", 1, 1, HOLD_INDEFINITELY);
    const turn = turnOrder.indexOf("B");
    const nextIndex = nextTurnIndex({ order: turnOrder.combatants, turn });

    assert.equal(nextIndex, null);
  });
  it("returns null at the end of the list (next round)", () => {
    const turnOrder = new TestTurnOrder().pg("A", 4, 1).pg("B", 3, 1).pg("C", 2, 1).pg("D", 1, 1);
    const turn = turnOrder.indexOf("D");
    const nextIndex = nextTurnIndex({ order: turnOrder.combatants, turn });

    assert.equal(nextIndex, null);
  });
  it("skips defeated combatants only with skipDefeated", () => {
    const turnOrder = new TestTurnOrder().pg("A", 4, 1).pg("B", 3, 1).pg("C", 2, 1).pg("D", 1, 1);
    turnOrder.get("B").isDefeated = true;
    const turn = turnOrder.indexOf("A");
    const nextIndex = nextTurnIndex({ order: turnOrder.combatants, turn });
    const nextIndexSkip = nextTurnIndex({ order: turnOrder.combatants, turn, skipDefeated: true });

    assert.equal(nextIndex, turnOrder.indexOf("B"));
    assert.equal(nextIndexSkip, turnOrder.indexOf("C"));
  });
  it("skips a defeated combatant holding indefinitely also without skipDefeated", () => {
    const turnOrder = new TestTurnOrder().pg("A", 4, 1).pg("B", 3, 1).pg("C", 2, 1).pg("D", 1, 1, HOLD_INDEFINITELY);
    turnOrder.get("D").isDefeated = true;
    const turn = turnOrder.indexOf("C");
    const nextIndex = nextTurnIndex({ order: turnOrder.combatants, turn });

    assert.equal(nextIndex, null);
  });
  it("returns the first combatant that may act when the combat has not started (turn null)", () => {
    const turnOrder = new TestTurnOrder().pg("A", 4, 1).pg("B", 3, 1).pg("C", 2, 1).pg("D", 1, 1);
    turnOrder.get("A").isDefeated = true;
    const turn = null;
    const nextIndex = nextTurnIndex({ order: turnOrder.combatants, turn });
    const nextIndexSkip = nextTurnIndex({ order: turnOrder.combatants, turn, skipDefeated: true });

    assert.equal(nextIndex, turnOrder.indexOf("A"));
    assert.equal(nextIndexSkip, turnOrder.indexOf("B"));
  });
  it("returns null when no combatant may act at all", () => {
    const turnOrder = new TestTurnOrder().pg("A", 2, 1).pg("B", 1, 1);
    turnOrder.combatants.forEach(c => (c.isDefeated = true));
    const turn = turnOrder.indexOf("A");
    const nextIndex = nextTurnIndex({ order: turnOrder.combatants, turn, skipDefeated: true });

    assert.equal(nextIndex, null);
  });
});

describe("previousTurnIndex", () => {
  it("goes to the previous combatant", () => {
    const turnOrder = new TestTurnOrder().pg("A", 4, 1).pg("B", 3, 1).pg("C", 2, 1).pg("D", 1, 1);
    const turn = turnOrder.indexOf("C");
    const previousIndex = previousTurnIndex({ order: turnOrder.combatants, turn });

    assert.equal(previousIndex, turnOrder.indexOf("B"));
  });
  it("skips combatants holding indefinitely, from a combatant without initiative back to the last regular one", () => {
    const turnOrder = new TestTurnOrder()
      .pg("A", 4, 1)
      .pg("B", 3, 1)
      .pg("C", 2, 1, HOLD_INDEFINITELY)
      .pg("D", 1, 1, HOLD_INDEFINITELY)
      .pg("E", null);
    const turn = turnOrder.indexOf("E");
    const previousIndex = previousTurnIndex({ order: turnOrder.combatants, turn });

    assert.equal(previousIndex, turnOrder.indexOf("B"));
  });
  it("returns null at the start of the list (previous round)", () => {
    const turnOrder = new TestTurnOrder().pg("A", 4, 1).pg("B", 3, 1).pg("C", 2, 1).pg("D", 1, 1);
    const turn = turnOrder.indexOf("A");
    const previousIndex = previousTurnIndex({ order: turnOrder.combatants, turn });

    assert.equal(previousIndex, null);
  });
  it("skips defeated combatants only with skipDefeated", () => {
    const turnOrder = new TestTurnOrder().pg("A", 4, 1).pg("B", 3, 1).pg("C", 2, 1).pg("D", 1, 1);
    turnOrder.get("B").isDefeated = true;
    const turn = turnOrder.indexOf("C");
    const previousIndex = previousTurnIndex({ order: turnOrder.combatants, turn });
    const previousIndexSkip = previousTurnIndex({ order: turnOrder.combatants, turn, skipDefeated: true });

    assert.equal(previousIndex, turnOrder.indexOf("B"));
    assert.equal(previousIndexSkip, turnOrder.indexOf("A"));
  });
  it("returns the last combatant that may act for turn null (previous round)", () => {
    const turnOrder = new TestTurnOrder().pg("A", 4, 1).pg("B", 3, 1).pg("C", 2, 1, HOLD_INDEFINITELY);
    turnOrder.get("B").isDefeated = true;
    const turn = null;
    const previousIndex = previousTurnIndex({ order: turnOrder.combatants, turn });
    const previousIndexSkip = previousTurnIndex({ order: turnOrder.combatants, turn, skipDefeated: true });

    assert.equal(previousIndex, turnOrder.indexOf("B"));
    assert.equal(previousIndexSkip, turnOrder.indexOf("A"));
  });
  it("returns null when no combatant may act at all", () => {
    const turnOrder = new TestTurnOrder().pg("A", 2, 1).pg("B", 1, 1, HOLD_INDEFINITELY);
    turnOrder.get("A").isDefeated = true;
    const turn = null;
    const previousIndex = previousTurnIndex({ order: turnOrder.combatants, turn, skipDefeated: true });

    assert.equal(previousIndex, null);
  });
});
