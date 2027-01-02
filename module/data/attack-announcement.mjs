/**
 * Data of an attack announcement chat message (type "attackAnnouncement", #78): who attacks whom with which weapon.
 * Posted when an attack is chosen as an action; nothing has been rolled at this point.
 */

/** @import { ChatMessage } from "@client/documents/_module.mjs" */

const { DocumentUUIDField, NumberField } = foundry.data.fields;

/** Handlebars template of the card; preloaded during init so the card can be rendered synchronously. */
export const TEMPLATE = "systems/kristallpunk/templates/chat/attack-announcement.hbs";

export default class AttackAnnouncementData extends foundry.abstract.TypeDataModel {
  /**
   * - `attacker`: UUID of the figure that attacks.
   * - `defender`: UUID of the figure that is attacked.
   * - `weapon`: UUID of the weapon item of the attacker, null if the attack is unarmed.
   * - `combat`: UUID of the combat the attack was announced in.
   * - `round`: round of that combat in which it was announced.
   * @override
   */
  static defineSchema() {
    return {
      attacker: new DocumentUUIDField({ type: "Actor" }),
      defender: new DocumentUUIDField({ type: "Actor" }),
      weapon: new DocumentUUIDField({ type: "Item", nullable: true }),
      combat: new DocumentUUIDField({ type: "Combat" }),
      round: new NumberField({ required: true, nullable: false, integer: true, min: 0, initial: 0 })
    };
  }

  /* -------------------------------------------- */

  /**
   * HTML of the card. Synchronous, so it can replace the message content inside the render hook.
   * @returns {string}
   */
  renderCard() {}

  /**
   * Replace the content of an attack announcement with its card. Registered for the renderChatMessageHTML hook.
   * @param {ChatMessage} message
   * @param {HTMLElement} html
   */
  static onRenderChatMessageHTML(message, html) {}
}
