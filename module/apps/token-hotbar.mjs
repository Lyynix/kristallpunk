/**
 * Token hotbar, character mode (#32): the figure shown in the token view of the system's bar.
 * Prepares the render context of the partial; the bar itself (module/apps/hotbar.mjs) renders it
 * and re-renders on the hooks listed in registerTokenHotbarHooks().
 */

import { prepareStatusTracker } from "./status-tracker.mjs";
import { openRequestsFor } from "../data/check-request-message.mjs";
import { availableActions } from "../api/actions.mjs";

/** Template path; the bar loads it as a partial under this name before its first render. */
export const TEMPLATE = "systems/kristallpunk/templates/ui/token-hotbar.hbs";

/** Actor types the character mode can show. */
const TYPES = ["protagonist"];

/**
 * The figure the token hotbar shows: the token selected last, otherwise the user's own character
 * (with its token on the current scene, if there is one).
 * @returns {{actor: Actor|null, token: Token|null}}
 */
export function currentFigure() {
  const ready = !!canvas?.ready;
  const selected = ready ? canvas.tokens.controlled.at(-1) : null;
  if (selected) {
    const actor = selected.actor;
    return TYPES.includes(actor?.type) ? { actor, token: selected } : { actor: null, token: null };
  }
  const actor = game.user.character;
  if (!TYPES.includes(actor?.type)) return { actor: null, token: null };
  const token = ready ? (actor.getActiveTokens(true)[0] ?? null) : null;
  return { actor, token };
}

/**
 * Render context of the token hotbar partial.
 * Image: the token's image, otherwise the actor's portrait (see figureImage). Name: the token's name, so unlinked tokens
 * of the same actor can be told apart, otherwise the actor's name.
 * The status tracker is the same building block as on the sheet; only owners may change it or roll.
 * `combatInfo` is the figure's part in the current combat, see prepareCombatInfo (#73).
 * @returns {{actor: Actor, editable: boolean, name: string, img: string, tokenId: string|null, hint: string,
 *   statusTracker: object, statusSummary: object, checks: object, combatInfo: object|null}|null}
 *   null if there is no figure to show.
 */
export function prepareTokenHotbar() {
  const { actor, token } = currentFigure();
  if (!actor) return null;
  return {
    actor,
    editable: actor.isOwner,
    statusTracker: prepareStatusTracker(actor),
    statusSummary: prepareStatusSummary(actor),
    checks: prepareChecks(actor),
    combatInfo: prepareCombatInfo(actor, token),
    name: token?.document.name || actor.name,
    img: figureImage(actor, token),
    tokenId: token?.id ?? null,
    hint: token ? "KRISTALLPUNK.Hotbar.Portrait.Token" : "KRISTALLPUNK.Hotbar.Portrait.Sheet"
  };
}

/**
 * Image of the figure: the token's image, unless it has none or still shows Foundry's default image;
 * then the actor's portrait.
 * @param {Actor} actor
 * @param {Token|null} token
 * @returns {string}
 */
function figureImage(actor, token) {
  const src = token?.document.texture.src;
  return src && src !== CONST.DEFAULT_TOKEN ? src : actor.img;
}

/** Template path of the checks, shared by the character mode and the GM mode (#33). */
export const CHECKS_TEMPLATE = "systems/kristallpunk/templates/ui/hotbar-checks.hbs";

/**
 * Everything that can be rolled from the bar, as three cards: the skills of each domain in the order
 * of CONFIG.KRISTALLPUNK.skills, then the derived values. At rest every card is as high as the card of the
 * derived values (`restRows`); a card with more entries grows upwards while the checks are folded out (#32).
 * With a figure the cards show its values and only owners may roll; checks requested from the figure (#33) are
 * marked with their request, and a click answers it. Without a figure (the GM mode, #33) they show the names
 * only, and a click requests the check.
 * @param {Actor|null} actor
 * @returns {{restRows: number, showValues: boolean, disabled: boolean, requested: boolean, groups: {key: string,
 *   label: string, rows: number, more: boolean, entries: {key: string, label: string, value: number|null,
 *   tooltip: string, request: string|null}[]}[]}}
 */
export function prepareChecks(actor) {
  const { skills, attributes, derived, domains } = CONFIG.KRISTALLPUNK;
  const hint = game.i18n.localize(`KRISTALLPUNK.Hotbar.${actor ? "CheckHint" : "RequestHint"}`);
  const requestedHint = game.i18n.localize("KRISTALLPUNK.Hotbar.RequestedHint");
  const requests = actor ? openRequestsFor(actor) : new Map();
  const entry = (key, label, value) => {
    label = game.i18n.localize(label);
    const request = requests.get(key)?.system.requestId ?? null;
    let tooltip = `${label} · ${hint}`;
    if (request) tooltip = `${label} ${value} · ${requestedHint}`;
    else if (actor) tooltip = `${label} ${value} · ${hint}`;
    return { key, label, value, tooltip, request };
  };
  const groups = Object.entries(domains).map(([domain, { label }]) => ({
    key: domain,
    label: game.i18n.localize(label),
    entries: Object.entries(skills)
      .filter(([, skill]) => attributes[skill.attribute].domain === domain)
      .map(([key, skill]) => entry(key, skill.label, actor?.system.skills[key].total ?? null))
  }));
  groups.push({
    key: "derived",
    label: game.i18n.localize("KRISTALLPUNK.Hotbar.Derived"),
    entries: Object.entries(derived).map(([key, value]) =>
      entry(key, value.label, actor?.system.derived[key].value ?? null)
    )
  });
  const restRows = groups.at(-1).entries.length;
  for (const group of groups) {
    group.rows = group.entries.length;
    group.more = group.rows > restRows;
  }
  return { restRows, groups, showValues: !!actor, disabled: !!actor && !actor.isOwner, requested: requests.size > 0 };
}

/**
 * What the bar shows of the current combat for the shown figure. For now only while the figure is the active
 * combatant: its id and the actions it can choose (#73). Meant to grow with further combat information.
 * With a token, only that token counts, so unlinked tokens of the same actor are told apart;
 * without one, the actor is compared. Which actions the user may choose is up to availableActions,
 * so the list may be empty even for the active combatant.
 * @param {Actor} actor
 * @param {Token|null} token
 * @returns {{combatantId: string, actions: import("../api/actions.mjs").AvailableAction[]}|null}
 *   null if there is no active combatant or it is not the shown figure.
 */
function prepareCombatInfo(actor, token) {
  const activeCombatant = game.combat?.combatant;
  if (!activeCombatant) return null;

  const isActive = token ? token.id === activeCombatant.tokenId : actor.id === activeCombatant.actorId;
  if (!isActive) return null;
  return { combatantId: activeCombatant.id, actions: availableActions(activeCombatant) };
}

/**
 * Short form of the status tracker, shown while the checks (#32) or the macros (#35) are folded out:
 * per domain the wounds and the stamina as value and maximum, and the conviction.
 * @param {Actor} actor
 * @returns {{domains: object[], conviction: string, convictionLabel: string}}
 */
function prepareStatusSummary(actor) {
  const system = actor.system;
  const fields = system.schema.fields;
  const domains = Object.keys(CONFIG.KRISTALLPUNK.domains).map(domain => {
    const woundField = fields.wounds.fields[domain];
    const wounds = system.wounds[domain];
    return {
      key: domain,
      label: game.i18n.localize(CONFIG.KRISTALLPUNK.domains[domain].label),
      woundsLabel: woundField.label,
      wounds: Array.from({ length: woundField.max }, (_, i) => ({ on: i < wounds })),
      stamina: `${system.stamina[domain].value}/${system.stamina[domain].max}`
    };
  });
  const conviction = system.conviction;
  return {
    domains,
    conviction: conviction > 0 ? `+${conviction}` : String(conviction),
    convictionLabel: fields.conviction.label
  };
}

/**
 * Re-render the bar whenever the shown figure or its data may have changed.
 * Calls are collected briefly, so selecting many tokens at once renders only once.
 * Called during init.
 */
export function registerTokenHotbarHooks() {
  const refresh = foundry.utils.debounce(() => {
    if (ui.hotbar?.rendered) ui.hotbar.render();
  }, 50);
  const shows = document => {
    const { actor, token } = currentFigure();
    if (!actor || !document) return false;
    return document.uuid === actor.uuid || (!!token && document.id === token.id);
  };

  // Actions of the active combatant (#73): turn changes, combatants that change, the end of the combat
  Hooks.on("combatTurnChange", refresh);
  Hooks.on("updateCombatant", refresh);
  Hooks.on("deleteCombat", refresh);

  Hooks.on("controlToken", refresh);
  Hooks.on("canvasReady", refresh);
  Hooks.on("updateUser", (user, changes) => {
    if (user.isSelf && "character" in changes) refresh();
  });
  Hooks.on("updateActor", actor => {
    if (shows(actor)) refresh();
  });
  // Unlinked tokens change their actor through the token; name and image live on the token too
  Hooks.on("updateToken", token => {
    if (shows(token) || shows(token.actor)) refresh();
  });
  Hooks.on("createToken", refresh);
  Hooks.on("deleteToken", refresh);
  // Requested checks are marked (#33); a request changes when it is made, answered, posted anew or closed
  const request = message => {
    if (message.type === "checkRequest") refresh();
  };
  Hooks.on("createChatMessage", request);
  Hooks.on("updateChatMessage", request);
  Hooks.on("deleteChatMessage", request);
}

/**
 * Pan the canvas to a token of the current scene.
 * @param {string} tokenId
 * @returns {Promise<void>}
 */
export async function panToToken(tokenId) {
  const token = canvas?.ready ? canvas.tokens.get(tokenId) : null;
  if (token) await canvas.animatePan({ x: token.center.x, y: token.center.y });
}
