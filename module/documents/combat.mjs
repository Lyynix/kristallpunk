import * as rules from "../rules/combat.mjs";

/**
 * KristallpunkCombat
 * Extends the base Combat document to provide custom sorting of combatants and handling of new rounds.
 * (Kurzregeln 1.0, p. 14; #61)
 */
export default class KristallpunkCombat extends foundry.documents.Combat {
  /** @override */
  _sortCombatants(a, b) {
    const orderA = rules.sortOrder(KristallpunkCombat._getCombatantValues(a));
    const orderB = rules.sortOrder(KristallpunkCombat._getCombatantValues(b));

    if (orderA === orderB) return super._sortCombatants(a, b);
    return orderB - orderA;
  }

  /**
   * Removes holds after a new round has started. Only executed for the active GM. (KR p. 14, #61)
   * @param {CombatRoundEventContext} context - The context of the round that just started.
   * @override
   */
  async _onStartRound(context) {
    await super._onStartRound(context);

    const holdingCombatants = this.combatants.filter(c => c.system.hold !== null);
    if (!holdingCombatants.length) return;
    const updates = holdingCombatants.map(c => ({ _id: c.id, "system.hold": null }));

    let combatTurn = 0;
    if (this.settings.skipDefeated) {
      const nextRoundTurns = this.#turnsOfNextRound().map(c => KristallpunkCombat._getCombatantValues(c));
      combatTurn = rules.nextTurnIndex({ order: nextRoundTurns, turn: null, skipDefeated: true }) ?? 0;
    }

    // TODO: Foundry dispatches the start of turn for the first combatant of the old order after this,
    // so it receives a spurious end and start of turn. Matters once effects or conditions hook into turn events.
    await this.updateEmbeddedDocuments("Combatant", updates, { combatTurn });
  }

  /**
   * The combatant who has the next turn, skipping combatants who hold indefinitely.
   * Continues with the first combatant of the next round at the end of the turn order. (KR p. 14, #73)
   * @type {Combatant|null}
   * @override
   */
  get nextCombatant() {
    const order = this.turns.map(c => KristallpunkCombat._getCombatantValues(c));
    const skipDefeated = this.settings.skipDefeated;
    const nextIndex = rules.nextTurnIndex({ order, turn: this.turn, skipDefeated });
    if (nextIndex !== null) return this.turns[nextIndex];

    const nextRoundTurns = this.#turnsOfNextRound();
    const cloneOrder = nextRoundTurns.map(c => KristallpunkCombat._getCombatantValues(c));
    const nextIndexRound = rules.nextTurnIndex({ order: cloneOrder, turn: null, skipDefeated });
    if (nextIndexRound === null) return null;
    return this.combatants.get(nextRoundTurns[nextIndexRound].id);
  }

  /**
   * Let a combatant hold indefinitely, without a fixed place to step back in, until the end of the round.
   * The turn index stays the same, so the next combatant takes over if the active one holds;
   * if the active combatant is then one who holds indefinitely, the turn advances. (KR p. 14, #73)
   * Does nothing before the combat has started
   * @param {Combatant} combatant - The combatant who holds.
   * @returns {Promise<this>}
   */
  async holdIndefinitely(combatant) {
    if (!this.started) return this;

    await combatant.update({ "system.hold": rules.HOLD_INDEFINITELY }, { combatTurn: this.turn });
    if (this.combatant?.system.hold === rules.HOLD_INDEFINITELY) await this.nextTurn();
    return this;
  }

  /**
   * Rewind the combat to the previous round, onto the last combatant who may act.
   * Skips combatants who hold indefinitely. (KR p. 14, #73)
   * Unlike Foundry, defeated combatants are also skipped when skipDefeated is set, the same as moving forward.
   * @returns {Promise<this>}
   * @override
   */
  async previousRound() {
    if (this.round === 0) return this;

    const order = this.turns.map(c => KristallpunkCombat._getCombatantValues(c));
    const skipDefeated = this.settings.skipDefeated;
    const turn =
      this.round === 1 || this.turn === null ? null : rules.previousTurnIndex({ order, turn: null, skipDefeated });
    const targetRound = this.round - 1;

    return this.#goTo(targetRound, turn, -1);
  }

  /**
   * Advance the combat to the next turn, skipping combatants who hold indefinitely.
   * Starts the next round if no combatant may act after the current one. (KR p. 14, #73)
   * @returns {Promise<this>}
   * @override
   */
  async nextTurn() {
    if (this.round === 0) return this.nextRound();

    const order = this.turns.map(c => KristallpunkCombat._getCombatantValues(c));
    const skipDefeated = this.settings.skipDefeated;
    const nextIndex = rules.nextTurnIndex({ order, turn: this.turn, skipDefeated });

    if (nextIndex === null) return this.nextRound();
    return this.#goTo(this.round, nextIndex, 1);
  }

  /**
   * Rewind the combat to the previous turn, skipping combatants who hold indefinitely.
   * Rewinds to the previous round if no combatant may act before the current one. (KR p. 14, #73)
   * Unlike Foundry, defeated combatants are also skipped when skipDefeated is set, the same as moving forward.
   * @returns {Promise<this>}
   * @override
   */
  async previousTurn() {
    if (this.round === 0) return this;

    const order = this.turns.map(c => KristallpunkCombat._getCombatantValues(c));
    const skipDefeated = this.settings.skipDefeated;
    const previousIndex = rules.previousTurnIndex({ order, turn: this.turn, skipDefeated });

    if (previousIndex === null) return this.previousRound();
    return this.#goTo(this.round, previousIndex, -1);
  }

  /**
   * Moves the combat to the given round and turn the way Foundry's own turn methods do:
   * advances the world time, calls the combatTurn hook (or combatRound if the round changes)
   * so that modules can adjust the update, and updates the combat. (#73)
   * @param {number} round - The round to move to.
   * @param {number|null} turn - The index in this.turns to move to, or null for no active combatant.
   * @param {1|-1} direction - 1 when moving forward, -1 when moving back.
   * @returns {Promise<this>}
   */
  async #goTo(round, turn, direction) {
    const advanceTime = this.getTimeDelta(this.round, this.turn, round, turn);

    // Update the document, passing data through a hook first
    const updateData = { round, turn };
    const updateOptions = { direction, worldTime: { delta: advanceTime } };
    Hooks.callAll(round !== this.round ? "combatRound" : "combatTurn", this, updateData, updateOptions);
    await this.update(updateData, updateOptions);
    return this;
  }

  /**
   * The turn order of the next round: holds expire when a round starts, so every hold is removed
   * on a clone of this combat and its turns are sorted again. This combat stays unchanged. (KR p. 14, #61, #73)
   * The combatants are those of the clone; get the real ones by id from this.combatants.
   * @returns {Combatant[]} - The combatants of the clone in the turn order of the next round.
   */
  #turnsOfNextRound() {
    const clone = this.clone();
    const updates = clone.combatants.map(c => ({ _id: c.id, "system.hold": null }));
    clone.updateSource({ combatants: updates });
    clone.setupTurns();
    return clone.turns;
  }

  /**
   * Collects the values of a combatant that the rule functions in rules/combat.mjs need. (#61, #73)
   * @param {Combatant} combatant - The combatant.
   * @returns {{initiative: number|null, isProtagonist: boolean, tieOrder: number, hold: number|null, isDefeated: boolean}}
   *   - The values of the combatant, in the shape of an entry of `order`.
   */
  static _getCombatantValues(combatant) {
    return {
      initiative: combatant.initiative,
      isProtagonist: combatant.actor?.type === "protagonist",
      tieOrder: combatant.system.tieOrder,
      hold: combatant.system.hold,
      isDefeated: combatant.isDefeated
    };
  }
}
