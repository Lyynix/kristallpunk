/**
 * Data of a damage chat message (type "damage", #77): what a hit has done to a figure. Posted by api.applyDamage
 * after the figure was changed.
 * Stores only the hit and the figure's values before it; the result is computed from them, so it is never stored.
 */

import { MAX_WOUNDS } from "../rules/cost.mjs";
import * as damageRules from "../rules/damage.mjs";

/** @import { ChatMessage } from "@client/documents/_module.mjs" */
/** @import { HitResult } from "../api/damage.mjs" */

const { DocumentUUIDField, StringField, NumberField, SchemaField } = foundry.data.fields;

/** Handlebars template of the card; preloaded during init so the card can be rendered synchronously. */
export const TEMPLATE = "systems/kristallpunk/templates/chat/damage-card.hbs";

export default class DamageMessageData extends foundry.abstract.TypeDataModel {
  /**
   * - `actor`: UUID of the figure that was hit.
   * - `domain`: domain of the damage, a key of CONFIG.KRISTALLPUNK.domains.
   * - `damage`, `injuries`: the hit before protection.
   * - `armor`, `ward`, `cover`: the protection the hit was resolved with.
   * - `before`: `stamina` and `wounds` of the figure before the hit, with `body` and `mind` each.
   * - `piece`: name of the piece of protection that wore, blank if none did. The name instead of the item, because
   *   the item may be gone later.
   * @override
   */
  static defineSchema() {
    return {
      actor: new DocumentUUIDField({ type: "Actor" }),
      domain: new StringField({ required: true, choices: () => CONFIG.KRISTALLPUNK.domains, initial: "body" }),
      damage: new NumberField({ required: true, nullable: false, integer: true, min: 0, initial: 0 }),
      injuries: new NumberField({ required: true, nullable: false, integer: true, min: 0, initial: 0 }),
      armor: new NumberField({ required: true, nullable: false, integer: true, min: 0, initial: 0 }),
      ward: new NumberField({ required: true, nullable: false, integer: true, min: 0, initial: 0 }),
      piece: new StringField({ required: true, initial: "" }),
      cover: new NumberField({ required: true, nullable: false, integer: true, min: 0, initial: 0 }),
      before: new SchemaField({
        stamina: new SchemaField({
          body: new NumberField({ required: true, nullable: false, integer: true, min: 0, initial: 0 }),
          mind: new NumberField({ required: true, nullable: false, integer: true, min: 0, initial: 0 })
        }),
        wounds: new SchemaField({
          body: new NumberField({
            required: true,
            nullable: false,
            integer: true,
            min: 0,
            initial: 0,
            max: MAX_WOUNDS
          }),
          mind: new NumberField({
            required: true,
            nullable: false,
            integer: true,
            min: 0,
            initial: 0,
            max: MAX_WOUNDS
          })
        })
      })
    };
  }

  /* -------------------------------------------- */

  /**
   * What the hit has done, computed from the stored values by rules.damage.resolve.
   * @type {HitResult}
   */
  get result() {
    return damageRules.resolve({
      domain: this.domain,
      damage: this.damage,
      injuries: this.injuries,
      armor: this.armor,
      ward: this.ward,
      cover: this.cover,
      stamina: this.before.stamina,
      wounds: this.before.wounds
    });
  }

  /**
   * Whether the current user sees the details: protection, new stamina and wounds, and wear. Only the owners of the
   * figure and the GM do; everyone else only sees the hit itself and whether the figure is unconscious or dead.
   * The GM also sees them if the figure does not exist any more.
   * @type {boolean}
   */
  get showDetails() {
    const actor = fromUuidSync(this.actor);
    if (actor) return actor.isOwner;
    return game.user.isGM;
  }

  /* -------------------------------------------- */

  /**
   * HTML of the card. Synchronous, so it can replace the message content inside the render hook.
   * The details are only part of it if showDetails allows them.
   * @returns {string}
   */
  renderCard() {
    return Handlebars.partials[TEMPLATE](
      {
        domainLabel: `KRISTALLPUNK.Damage.${this.domain.capitalize()}`,
        damage: this.damage,
        injuries: this.injuries,
        result: this.result,
        details: this.#prepareDetails()
      },
      { allowProtoMethodsByDefault: true, allowProtoPropertiesByDefault: true }
    );
  }

  /**
   * The details of the card: the protection, every stamina and wound value that has changed, and what the protection
   * prevented and which piece wore from it.
   * @returns {object|null}  null if the current user does not see them.
   */
  #prepareDetails() {
    if (!this.showDetails) return null;
    const changes = [];
    for (const domain of Object.keys(CONFIG.KRISTALLPUNK.domains)) {
      if (this.before.stamina[domain] !== this.result.stamina[domain])
        changes.push({
          label: `KRISTALLPUNK.Stamina.${domain.capitalize()}`,
          from: this.before.stamina[domain],
          to: this.result.stamina[domain]
        });
      if (this.before.wounds[domain] !== this.result.wounds[domain])
        changes.push({
          label: `KRISTALLPUNK.Wounds.${domain.capitalize()}`,
          from: this.before.wounds[domain],
          to: this.result.wounds[domain]
        });
    }
    const protection = (
      this.domain === "body"
        ? [
            { label: "KRISTALLPUNK.Armor.Label", value: this.armor },
            { label: "KRISTALLPUNK.Damage.Cover", value: this.cover }
          ]
        : [{ label: "KRISTALLPUNK.Ward.Label", value: this.ward }]
    ).filter(({ value }) => value > 0);

    return { protection, changes, prevented: this.result.prevented, piece: this.piece };
  }

  /**
   * Replace the content of a damage message with its card. Registered for the renderChatMessageHTML hook.
   * @param {ChatMessage} message
   * @param {HTMLElement} html
   */
  static onRenderChatMessageHTML(message, html) {
    if (message.type !== "damage" || !message.isContentVisible) return;
    const content = html.querySelector(".message-content");
    if (!content) return;
    content.innerHTML = message.system.renderCard();
  }
}
