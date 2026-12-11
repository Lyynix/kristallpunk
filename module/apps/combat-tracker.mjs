import { postActionMessage } from "../api/action-message.mjs";
import { availableActions, performAction } from "../api/actions.mjs";
import {
  canMove,
  HOLD_INDEFINITELY,
  previousTurnIndex,
  RESOLVE_TURN_ORDER_TYPE,
  resolveTurnOrderChange
} from "../rules/combat.mjs";

const TEMPLATES = "systems/kristallpunk/templates/combat";

/**
 * Modifies the CombatTracker to enable changing the initiative order through dragging.
 * This can be done by changing the order of combatants within the same initiative value
 * or by holding the turn until later position.
 * (KR p. 14, #61)
 */
export default class KristallpunkCombatTracker extends foundry.applications.sidebar.tabs.CombatTracker {
  static PARTS = {
    ...super.PARTS,
    tracker: {
      ...super.PARTS.tracker,
      template: `${TEMPLATES}/tracker.hbs`
    }
  };

  static DEFAULT_OPTIONS = {
    actions: {
      stepIn: KristallpunkCombatTracker.#onStepIn,
      performAction: KristallpunkCombatTracker.#onPerformAction
    }
  };

  /**
   * Stores the calculated changes when dragged.
   * `to` is the gap index under the pointer, or "indefinite" over the area of indefinite holds (#73).
   * `indefiniteResult` is the result of a drop on that area.
   * @type {{combatantId: string, from: number, to: number|"indefinite"|undefined, order: Array, turn: number|null, results: Array, stepInGap: number|null, indefiniteResult: object}|null}
   */
  #drag = null;

  /**
   * Top positions of the combatant rows before rendering, by combatant id. Used to animate the rows.
   * @type {Map<string, number>}
   */
  #lastTops = new Map();

  /**
   * Prepare render context for the tracker part.
   * Adds information for combatants that can step in and where they can. (#61)
   * Moves combatants holding indefinitely from `turns` to `indefiniteHolds`, shown as tiles below the rows. (#73)
   * @param {ApplicationRenderContext} context
   * @param {HandlebarsRenderOptions} options
   * @returns {Promise<void>}
   * @protected
   * @override
   */
  async _prepareTrackerContext(context, options) {
    await super._prepareTrackerContext(context, options);

    // Check whether combat exists.
    const combat = this.viewed;
    if (!combat) return;
    const combatants = combat.turns;

    // Images of all combatants, before indefinite holds are split off (needed for step-ins)
    const images = new Map(context.turns.map(t => [t.id, t.img]));

    const [rows, indefiniteHolds] = context.turns.partition(t => t.isHoldingIndefinitely);
    context.turns = rows;
    context.indefiniteHolds = indefiniteHolds;

    // Check whether combat has started.
    const turn = KristallpunkCombatTracker.#getTurn(combat);
    const stepInGap = KristallpunkCombatTracker.#getStepInGap(combat);
    if (turn === null) return;
    if (stepInGap === null) return;

    // Get combatant values and filter for combatants that are able to step in. Exit if empty.
    const order = combatants.map(combatant => CONFIG.Combat.documentClass._getCombatantValues(combatant));
    const ableToStepIn = combatants.filter(
      (combatant, index) =>
        KristallpunkCombatTracker.#getStepInResult({ combatant, order, from: index, to: stepInGap, turn }) !== null
    );
    if (ableToStepIn.length === 0) return;

    // Get the first visible line at or after the step-in gap or the last line if there is none.
    const firstVisibleAtGap = combatants.slice(stepInGap).find(c => c.visible);
    let stepInTurn = context.turns.find(t => t.id === firstVisibleAtGap?.id);
    const stepInBelow = !stepInTurn;
    if (stepInBelow) stepInTurn = context.turns.at(-1);

    // Write holding combatants (stepIns) and whether the cursor will be below a row (stepInBelow) into the context of that row.
    stepInTurn.stepIns = ableToStepIn.map(c => ({ id: c.id, name: c.name, img: images.get(c.id) }));
    stepInTurn.stepInBelow = stepInBelow;
  }

  /**
   * Prepare render context for a single entry in the combat tracker.
   * Adds whether the user can move the combatant. (#61)
   * @param {Combat} combat - The active combat.
   * @param {Combatant} combatant - The Combatant whose turn is being prepared.
   * @param {number} index - The index of this entry in the turn order.
   * @returns {Promise<object>}
   * @protected
   * @override
   */
  async _prepareTurnContext(combat, combatant, index) {
    const turnContext = await super._prepareTurnContext(combat, combatant, index);

    const turn = KristallpunkCombatTracker.#getTurn(combat);

    const movable = canMove({
      initiative: combatant.initiative,
      from: index,
      turn
    });

    turnContext.canMove = movable && combatant.isOwner;
    turnContext.isHolding = Number.isFinite(combatant.system.hold);
    turnContext.isHoldingIndefinitely = combatant.system.hold === HOLD_INDEFINITELY;
    turnContext.availableActions = availableActions(combatant);

    return turnContext;
  }

  async _preRender(context, options) {
    await super._preRender(context, options);

    if (!this.element) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    this.#lastTops.clear();
    const combatantElements = this.element.querySelectorAll("li.combatant[data-combatant-id]");
    combatantElements.forEach(element => {
      this.#lastTops.set(element.dataset.combatantId, element.getBoundingClientRect().top);
    });
  }

  async _onRender(context, options) {
    await super._onRender(context, options);
    this.#drag = null;

    const dragDrop = new foundry.applications.ux.DragDrop.implementation({
      dragSelector: `li.combatant[data-combatant-id] i.kp-handle:not(.kp-hidden), .kp-indefinite-hold.kp-movable[data-kp-combatant-id]`,
      dropSelector: `li.combatant[data-combatant-id], li.kp-indefinite-holds`,
      callbacks: {
        dragstart: this.#onDragStart.bind(this),
        dragover: this.#onDragOver.bind(this),
        dragend: this.#onDragEnd.bind(this),
        drop: this.#onDrop.bind(this)
      }
    });
    dragDrop.bind(this.element);

    // Animate after all render hooks have run: Dice So Nice rearranges the rows in its renderCombatTracker hook
    // while initiative dice are still rolling, and the positions measured before that would be wrong. (#73)
    const lastTops = new Map(this.#lastTops);
    this.#lastTops.clear();
    requestAnimationFrame(() => {
      if (this.element.querySelector(".dsn-initiative-pending")) return;

      const combatantElements = this.element.querySelectorAll("li.combatant[data-combatant-id]");
      combatantElements.forEach(element => {
        if (!lastTops.has(element.dataset.combatantId)) return;
        element.animate(
          [
            {
              transform: `translateY(${lastTops.get(element.dataset.combatantId) - element.getBoundingClientRect().top}px)`
            },
            { transform: "translateY(0)" }
          ],
          { duration: 200, easing: "ease-out" }
        );
      });
    });
  }

  /**
   * Data for the possible types to generate the visual drop effect.
   */
  static #DROP_TYPES = {
    noChange: { icon: "fa-equals", line: "KRISTALLPUNK.Combat.Drop.NoChange" },
    forbidden: { icon: "fa-ban", line: "KRISTALLPUNK.Combat.Drop.Forbidden" },
    tieOrder: {
      icon: "fa-arrows-up-down",
      line: "KRISTALLPUNK.Combat.Drop.TieOrder",
      zone: "KRISTALLPUNK.Combat.Zone.TieOrder"
    },
    hold: { icon: "fa-hourglass-half", line: "KRISTALLPUNK.Combat.Drop.Hold", zone: "KRISTALLPUNK.Combat.Zone.Hold" },
    stepIn: { icon: "fa-bolt", line: "KRISTALLPUNK.Combat.Drop.StepIn" }
  };

  #onDragStart(event) {
    const targetEl = event.currentTarget.closest("[data-combatant-id], [data-kp-combatant-id]");

    const image = targetEl.querySelector("img.token-image");
    event.dataTransfer.setDragImage(image, image.width / 2, image.height / 2);

    const combatantId = targetEl.dataset.combatantId ?? targetEl.dataset.kpCombatantId;
    const combat = this.viewed;
    const from = combat.turns.findIndex(combatant => combatant.id === combatantId);
    const order = combat.turns.map(combatant => CONFIG.Combat.documentClass._getCombatantValues(combatant));
    const turn = KristallpunkCombatTracker.#getTurn(combat);

    event.dataTransfer.setData("text/plain", combatantId);

    this.#drag = {
      from,
      order,
      turn,
      combatantId,
      results: Array.from({ length: combat.turns.length + 1 }, (_, i) => {
        return resolveTurnOrderChange({
          order,
          from,
          to: i,
          turn,
          forceHold: game.user.isGM,
          acrossGroups: game.user.isGM
        });
      }),
      stepInGap: KristallpunkCombatTracker.#getStepInGap(combat),
      indefiniteResult:
        combat.turns[from].system.hold === HOLD_INDEFINITELY
          ? { type: RESOLVE_TURN_ORDER_TYPE.NO_CHANGE, value: null }
          : canMove({ initiative: combat.turns[from].initiative, from, turn })
            ? { type: RESOLVE_TURN_ORDER_TYPE.HOLD, value: HOLD_INDEFINITELY }
            : { type: RESOLVE_TURN_ORDER_TYPE.FORBIDDEN, value: null }
    };

    const types = this.#drag.results.map(r => r.type);
    const zones = KristallpunkCombatTracker.#turnOrderZones(types);

    const list = this.element.querySelector("ol.combat-tracker");
    list.classList.add("kp-dragging");

    // add zone elements later so that the drag-image is rendered without the frame in the way
    requestAnimationFrame(() => {
      if (!this.#drag) return;

      zones.forEach(zone => {
        const liZone = document.createElement("li");
        liZone.classList.add("kp-drop-zone");
        liZone.dataset.kpType = zone.type;

        const dropType = KristallpunkCombatTracker.#DROP_TYPES[zone.type];
        const spanZone = document.createElement("span");
        spanZone.textContent = game.i18n.localize(dropType.zone);
        liZone.appendChild(spanZone);

        const gridLineFrom = this._gridLine(zone.from);
        const gridLineTo = this._gridLine(zone.to);
        liZone.style.gridRow = `${gridLineFrom} / ${gridLineTo}`;
        if (gridLineFrom === gridLineTo) liZone.classList.add("single");

        list.appendChild(liZone);
      });
    });
  }

  #onDragOver(event) {
    if (!this.#drag) return;

    const holdsEl = this.element.querySelector(".kp-indefinite-holds");
    const lineEl = this.#getDropLine();

    // Over the area of indefinite holds: color the area instead of showing the line (#73)
    if (event.currentTarget === holdsEl) {
      const result = this.#drag.indefiniteResult;
      event.dataTransfer.dropEffect = result.type === RESOLVE_TURN_ORDER_TYPE.FORBIDDEN ? "none" : "move";
      if (this.#drag.to === "indefinite") return;
      this.#drag.to = "indefinite";

      holdsEl.dataset.kpType = result.type;
      lineEl.hidden = true;
      return;
    }

    // Over a row: show the line in the gap
    const combatantId = event.currentTarget.dataset.combatantId;
    const lineIndex = this.viewed.turns.findIndex(combatant => combatant.id === combatantId);
    if (lineIndex === -1) return;

    const rect = event.currentTarget.getBoundingClientRect();
    const below = event.clientY > rect.top + rect.height / 2;
    const toIndex = below ? lineIndex + 1 : lineIndex;

    // Indefinite holds are not shown as rows, so the gaps above and below their block look like one gap.
    // Use the one directly below the last row above that is not an indefinite hold. (#73)
    // previousTurnIndex returns the index of that row, the gap is the one after it.
    const to = (previousTurnIndex({ order: this.#drag.order, turn: toIndex }) ?? -1) + 1;

    const result = this.#drag.results[to];
    event.dataTransfer.dropEffect = result.type === RESOLVE_TURN_ORDER_TYPE.FORBIDDEN ? "none" : "move";
    if (this.#drag.to === to) return;
    this.#drag.to = to;

    delete holdsEl.dataset.kpType;
    lineEl.hidden = false;

    let dropType = KristallpunkCombatTracker.#DROP_TYPES[result.type];
    if (this.#isStepIn(result, to)) dropType = KristallpunkCombatTracker.#DROP_TYPES.stepIn;

    lineEl.style.gridRow = `${this._gridLine(to)}`;
    lineEl.dataset.kpType = result.type;
    lineEl.querySelector("span").innerHTML =
      `<i class="fa-solid ${dropType.icon}" aria-hidden="true"></i>${game.i18n.localize(dropType.line)}`;
  }

  /**
   * Returns the drop line of the current drag and creates it on first use. (#61, #73)
   * @returns {HTMLLIElement}
   */
  #getDropLine() {
    let lineEl = this.element.querySelector(".kp-drop-line");
    if (lineEl) return lineEl;

    lineEl = document.createElement("li");
    lineEl.classList.add("kp-drop-line");
    lineEl.appendChild(document.createElement("span"));
    this.element.querySelector("ol.combat-tracker").appendChild(lineEl);
    return lineEl;
  }

  #onDragEnd() {
    const list = this.element.querySelector("ol.combat-tracker");
    if (!list) return;

    list.querySelectorAll(".kp-drop-zone").forEach(zoneEl => zoneEl.remove());
    list.querySelectorAll(".kp-drop-line").forEach(zoneEl => zoneEl.remove());
    list.classList.remove("kp-dragging");
    delete list.querySelector("li.kp-indefinite-holds").dataset.kpType;
    this.#drag = null;
  }

  async #onDrop(event) {
    if (!this.#drag) return;

    const result = this.#drag.to === "indefinite" ? this.#drag.indefiniteResult : this.#drag.results[this.#drag.to];
    const combatant = this.viewed.combatants.get(this.#drag.combatantId);

    if (this.#drag.to === "indefinite" && result.type === RESOLVE_TURN_ORDER_TYPE.HOLD) {
      await this.viewed.holdIndefinitely(combatant);
    } else {
      const isStepIn = this.#isStepIn(result, this.#drag.to);
      await KristallpunkCombatTracker.#applyTurnOrderChange(combatant, result, this.#drag.turn);
      if (isStepIn) await postActionMessage(combatant, "KRISTALLPUNK.Combat.StepInMessage");
    }
  }

  /**
   * Whether a drop at a gap is a step-in: a hold right in front of the active combatant, who is interrupted. (#61, #73)
   * Reads the step-in gap from the current drag, so it must be called before the drag is cleared.
   * @param {object} result - The result of resolveTurnOrderChange for that gap.
   * @param {number|"indefinite"} to - The gap index, or "indefinite" for the area of indefinite holds.
   * @returns {boolean}
   */
  #isStepIn(result, to) {
    return result.type === RESOLVE_TURN_ORDER_TYPE.HOLD && to === this.#drag.stepInGap;
  }

  /**
   * Handles a click on an action button of the active combatant and performs that action. (#73)
   * @param {PointerEvent} event
   * @param {HTMLElement} target - The button, carrying the action key in data-kp-action-key.
   * @returns {Promise<void>}
   */
  static async #onPerformAction(event, target) {
    const combatantId = target.closest("[data-combatant-id]").dataset.combatantId;
    const combatant = this.viewed.combatants.get(combatantId);
    const key = target.dataset.kpActionKey;

    await performAction(combatant, key);
  }

  /**
   * Handles the step-in action when a combatant is clicked to step in. (#61)
   * @param {PointerEvent} event
   * @param {HTMLElement} target
   * @returns {Promise<void>}
   */
  static async #onStepIn(event, target) {
    const stepInId = target.dataset.stepInId;

    // Check whether combat exists.
    const combat = this.viewed;
    if (!combat) return;
    const combatants = combat.turns;

    // Get from index. And exit if not found.
    const from = combatants.findIndex(c => c.id === stepInId);
    if (from < 0) return;

    // Get combatant.
    const combatant = combatants[from];

    // Check whether combat has started.
    const turn = KristallpunkCombatTracker.#getTurn(combat);
    const stepInGap = KristallpunkCombatTracker.#getStepInGap(combat);
    if (turn === null) return;
    if (stepInGap === null) return;

    const order = combatants.map(c => CONFIG.Combat.documentClass._getCombatantValues(c));

    const turnOrderChangeResult = KristallpunkCombatTracker.#getStepInResult({
      combatant,
      order,
      from,
      to: stepInGap,
      turn
    });
    if (!turnOrderChangeResult) return;
    await KristallpunkCombatTracker.#applyTurnOrderChange(combatant, turnOrderChangeResult, turn);
    await postActionMessage(combatant, "KRISTALLPUNK.Combat.StepInMessage");
  }

  /**
   * Updates a Combatant's hold or tieOrder value.
   * @param {Combatant} combatant - The combatant that gets updated.
   * @param {object} result
   * @param {RESOLVE_TURN_ORDER_TYPE} result.type - The update type.
   * @param {number} result.value - The updated value. Either fits to Combatant.tieOrder or Combatant.hold.
   * @param {number} turn - The current turn index.
   * @returns {Promise<void>}
   */
  static async #applyTurnOrderChange(combatant, result, turn) {
    let updates;
    if (result?.type === RESOLVE_TURN_ORDER_TYPE.TIE_ORDER) {
      updates = {
        "system.tieOrder": result.value,
        "system.hold": null
      };
    } else if (result?.type === RESOLVE_TURN_ORDER_TYPE.HOLD) {
      updates = {
        "system.hold": result.value
      };
    } else return;

    await combatant.update(updates, { combatTurn: turn });
  }

  /**
   * Calculates the current turn index in a combat or null before the combat begins.
   * @param {Combat} combat - The combat.
   * @returns {number|null} - Turn index.
   */
  static #getTurn(combat) {
    return combat.started ? combat.turn : null;
  }

  /**
   * Checks whether a combatant is able to step in and then returns the result containing the hold value.
   * Returns null if combatant is not able to step in.
   * @param {object} options - Data object.
   * @param {Combatant} options.combatant - The combatant in question.
   * @param {Array} options.order - The combat turn order.
   * @param {number} options.from - The index where the combatant is moving from.
   * @param {number} options.to - The index where the combatant might move to.
   * @param {number} options.turn - The turn index.
   * @returns {object|null} The result object from resolveTurnOrderChange
   * containing type (which is always RESOLVE_TURN_ORDER_TYPE.HOLD) and value or null.
   */
  static #getStepInResult({ combatant, order, from, to, turn }) {
    if (!Number.isFinite(combatant.system.hold) || !combatant.isOwner) return null;
    const result = resolveTurnOrderChange({ order, from, to, turn, forceHold: true });
    if (result.type === RESOLVE_TURN_ORDER_TYPE.HOLD) return result;
    return null;
  }

  /**
   * Calculates the index of the gap in a combat where holding
   * combatants might step in or null before the combat begins.
   * @param {Combat} combat - The combat.
   * @returns {number|null} - Gap index.
   */
  static #getStepInGap(combat) {
    // TODO: (#67) turn + 1 once the active combatant has announced an action
    return KristallpunkCombatTracker.#getTurn(combat);
  }

  /**
   * Groups the types into zones for the drop visualization;
   * noChange is merged into a neighboring type such as tieOrder or hold.
   * @param {Array<RESOLVE_TURN_ORDER_TYPE>} types - Array of types to group.
   * @returns {Array<Object>} - returns a list of { type, from, to } objects type is RESOLVE_TURN_ORDER_TYPE and from and to are inclusive indices.
   */
  static #turnOrderZones(types) {
    const group = [];
    types
      .map((t, i, all) => {
        if (t !== RESOLVE_TURN_ORDER_TYPE.NO_CHANGE) return t;

        // The upper noChange (directly above the moved row) joins the zone above,
        // the lower one joins the zone below. At the edge of the list there is no zone on
        // its own side, so it joins the zone on the other side of the moved row.
        const isUpper = all[i + 1] === RESOLVE_TURN_ORDER_TYPE.NO_CHANGE;
        const neighbor = isUpper ? (all[i - 1] ?? all[i + 2]) : (all[i + 1] ?? all[i - 2]);

        // With no neighbor at all (a single combatant), it stays noChange and is filtered out
        return neighbor ?? t;
      })
      .forEach((t, i) => {
        if (t === RESOLVE_TURN_ORDER_TYPE.FORBIDDEN) return;

        const last = group.at(-1);
        if (last?.type === t) {
          last.to = i;
        } else {
          group.push({ type: t, from: i, to: i });
        }
      });
    return group.filter(z => z.type !== RESOLVE_TURN_ORDER_TYPE.NO_CHANGE);
  }

  /**
   * Converts a gap index from list index to li-element gap and only counts visible combatants.
   * @param {number} gap - The desired gap.
   * @returns {number} - The calculated gap.
   */
  _gridLine(gap) {
    return (
      this.viewed.turns
        .slice(0, gap)
        .filter(combatant => combatant.visible && combatant.system.hold !== HOLD_INDEFINITELY).length + 1
    );
  }
}
