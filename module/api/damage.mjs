/**
 * Applying damage to a figure (#77). Foundry layer: takes the figure's values, resolves the hit with the rules,
 * updates the figure and its protection and posts the result to the chat.
 * Available as game.kristallpunk.api.applyDamage.
 */

import * as damageRules from "../rules/damage.mjs";

/** @import { Actor, ChatMessage } from "@client/documents/_module.mjs" */

/**
 * What a hit leaves of a figure, as returned by rules.damage.resolve.
 * @typedef {object} HitResult
 * @property {{body: number, mind: number}} stamina   The new stamina.
 * @property {{body: number, mind: number}} wounds    The new wounds.
 * @property {number} prevented                       Injuries kept off by the protection, 0 or 1.
 * @property {number} wear                            How much the armor or ward wears, 0 or 1; also 1 if the figure
 *                                                    has no piece that could wear, see applyDamage.
 * @property {boolean} unconscious                    Whether both stamina are at 0.
 * @property {boolean} dead                           Whether the figure got its seventh wound.
 */

/**
 * Apply the damage of a hit to a figure (Kurzregeln 1.0, p. 7–9, 15–16, 19–21; #77).
 * Stamina, wounds, armor and ward are taken from the figure; rules.damage.resolve does the calculation.
 * If the protection prevents an injury, the piece that sets the figure's armor or ward wears: the equipped piece of
 * the damage domain with the highest value, the first one of equal pieces. Nothing wears if there is no such piece
 * with a value above 0, e.g. because the armor only comes from its modifier.
 * Figure and piece are updated together, so either both change or none of them.
 * Being unconscious or dead is only returned and shown, not set as a condition.
 * Afterwards a chat message of the type "damage" tells the result, see DamageMessageData for who sees what.
 * @param {Actor} actor                   The figure that is hit.
 * @param {object} hit
 * @param {string} hit.domain             Domain of the damage: body or mind.
 * @param {number} hit.damage             Stamina damage before protection, see rules.damage.evaluate.
 * @param {number} [hit.injuries=0]       Injuries before protection, see rules.damage.evaluate.
 * @param {number} [hit.armor]            Armor to use instead of the figure's own.
 * @param {number} [hit.ward]             Ward to use instead of the figure's own.
 * @param {number} [hit.cover=0]          Cover that protects from this hit; adds to the armor.
 * @param {object} [options]
 * @param {string} [options.messageMode]  Chat visibility; defaults to the core setting.
 * @returns {Promise<(HitResult & {message: ChatMessage})|null>}
 *   The result and its chat message; null if the user may not change the figure.
 * @throws {TypeError|RangeError}         On invalid values, see rules.damage.resolve; nothing is changed then.
 */
export async function applyDamage(
  actor,
  { domain, damage, injuries = 0, armor, ward, cover = 0 },
  { messageMode = game.settings.get("core", "messageMode") } = {}
) {
  if (!actor?.isOwner) {
    ui.notifications.warn("KRISTALLPUNK.Damage.Warning.NotOwner", { localize: true });
    return null;
  }

  const stamina = { body: actor.system.stamina.body.value, mind: actor.system.stamina.mind.value };
  const wounds = { body: actor.system.wounds.body, mind: actor.system.wounds.mind };

  armor ??= actor.system.armor.total;
  ward ??= actor.system.ward.total;

  const hitResult = damageRules.resolve({ domain, damage, injuries, armor, ward, cover, stamina, wounds });

  const { protection } = CONFIG.KRISTALLPUNK.domains[domain];
  const [piece] = actor.system[protection].pieces.toSorted((a, b) => b.system.value - a.system.value);

  const operations = [
    {
      action: "update",
      documentName: "Actor",
      parent: actor.parent,
      updates: [
        {
          _id: actor.id,
          "system.stamina.body.value": hitResult.stamina.body,
          "system.stamina.mind.value": hitResult.stamina.mind,
          "system.wounds.body": hitResult.wounds.body,
          "system.wounds.mind": hitResult.wounds.mind
        }
      ]
    }
  ];

  const wornPiece = hitResult.wear && piece?.system.value > 0 ? piece : null;
  if (wornPiece)
    operations.push({
      action: "update",
      documentName: "Item",
      parent: actor,
      updates: [{ _id: piece.id, "system.wear": piece.system.wear + hitResult.wear }]
    });
  await foundry.documents.modifyBatch(operations);

  const messageData = {
    actor: actor.uuid,
    domain,
    damage,
    injuries,
    armor,
    ward,
    cover,
    before: { stamina, wounds },
    piece: wornPiece?.name ?? ""
  };

  const message = await ChatMessage.implementation.create(
    {
      type: "damage",
      speaker: ChatMessage.implementation.getSpeaker({ actor }),
      system: messageData
    },
    { messageMode }
  );

  return { ...hitResult, message };
}
