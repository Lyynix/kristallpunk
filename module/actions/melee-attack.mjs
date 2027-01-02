/**
 * Action "melee-attack": the active combatant uses a melee attack. (#78)
 */

/** @import { Actor, Combat, Combatant } from "@client/documents/_module.mjs" */
/** @import { KristallpunkAction } from "./_module.mjs" */
import { postActionMessage } from "../api/action-message.mjs";

/**
 * Let the user choose what to attack with: one of the attacker's equipped melee weapons, highest damage first, or
 * unarmed, which is always possible. The dialog also opens if unarmed is the only option, so that the user sees there
 * is no other.
 * @param {Actor} attacker   The figure that attacks.
 * @returns {Promise<{weapon: string|null}|null>}  The UUID of the chosen weapon, null in it if the attack is unarmed;
 *                                                 null instead of the object if the dialog was closed.
 */
async function chooseWeapon(attacker) {
  const weapons = attacker.itemTypes.weapon
    .filter(w => w.system.equipped && w.system.isMelee)
    .sort((a, b) => b.system.damage - a.system.damage || a.sort - b.sort);
  const options = weapons.map(w => ({
    value: w.uuid,
    label: game.i18n.format("KRISTALLPUNK.Action.MeleeAttack.ChooseWeapon.WeaponOption", {
      weapon: w.name,
      damage: w.system.damage,
      bonus: w.system.attackBonus
    })
  }));
  options.push({ value: "", label: game.i18n.localize("KRISTALLPUNK.Action.MeleeAttack.ChooseWeapon.Unarmed") });

  const { createSelectInput, createFormGroup } = foundry.applications.fields;
  const input = createSelectInput({ name: "weapon", options });
  const group = createFormGroup({
    label: "KRISTALLPUNK.Action.MeleeAttack.ChooseWeapon.Weapon",
    input,
    localize: true
  });

  const data = await foundry.applications.api.DialogV2.input({
    window: { title: "KRISTALLPUNK.Action.MeleeAttack.Label" },
    content: group.outerHTML,
    ok: { label: "KRISTALLPUNK.Action.MeleeAttack.ChooseWeapon.Announce" }
  });
  if (!data) return null;
  return { weapon: data.weapon || null };
}

/** @type {KristallpunkAction} */
export const meleeAttack = {
  label: "KRISTALLPUNK.Action.MeleeAttack.Label",
  icon: "fa-solid fa-sword",
  sort: 120,

  /**
   * Whether the combatant may attack right now. Whether the combat has started, the combatant is active and the user
   * owns it is checked by the API before.
   * @param {object} context
   * @param {Combatant} context.combatant - The active combatant.
   * @param {Combat} context.combat - The combat the combatant belongs to.
   * @returns {boolean}
   */
  isAvailable({ combatant, combat }) {
    return true;
  },

  /**
   * Lets the user choose the weapon and announces the attack on the targeted token in the chat. Warns instead if not
   * exactly one token is targeted; nothing happens if the weapon dialog is closed. Does not end the turn, because the
   * attack has yet to be resolved.
   * @param {object} context
   * @param {Combatant} context.combatant - The active combatant.
   * @param {KristallpunkCombat} context.combat - The combat the combatant belongs to.
   * @returns {Promise<void>}
   */
  async perform({ combatant, combat }) {
    const targets = [...game.user.targets];
    if (targets.length !== 1) {
      ui.notifications.warn("KRISTALLPUNK.Action.MeleeAttack.OneTarget", { localize: true });
      return;
    }
    const [target] = targets;

    const choice = await chooseWeapon(combatant.actor);
    if (!choice) return;

    const messageText = choice.weapon
      ? "KRISTALLPUNK.Action.MeleeAttack.Message"
      : "KRISTALLPUNK.Action.MeleeAttack.MessageUnarmed";
    const formatData = {
      name: combatant.name,
      target: target.name,
      weapon: fromUuidSync(choice.weapon)?.name
    };
    const messageData = {
      type: "attackAnnouncement",
      system: {
        attacker: combatant.actor.uuid,
        defender: target.actor.uuid,
        weapon: choice.weapon,
        combat: combat.uuid,
        round: combat.round
      }
    };

    await postActionMessage(combatant, messageText, formatData, messageData);
  }
};
