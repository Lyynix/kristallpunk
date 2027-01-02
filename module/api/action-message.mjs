/**
 * Chat messages of actions and of stepping in (#73). Available as game.kristallpunk.api.postActionMessage,
 * so actions of other modules can post messages in the same style.
 */

/** @import { ChatMessage, Combatant } from "@client/documents/_module.mjs" */

/**
 * Posts a plain chat message about a combatant, spoken by that combatant's token or actor.
 * Whispered to the GMs if the combatant is hidden.
 * @param {Combatant} combatant      The combatant the message is about.
 * @param {string} text              The text, localized if it is a localization key, e.g.
 *                                   "KRISTALLPUNK.Action.Pass.Message". Placeholders like {name} are filled from
 *                                   formatData.
 * @param {object} [formatData]      Values for the placeholders. Defaults to the combatant itself, so {name},
 *                                   {initiative} etc. work; nested paths like {actor.name} do not.
 * @param {object} [messageData]     More data for the message, e.g. `type` and `system` of an attack announcement.
 *                                   Content, speaker and whisper are always set by this function.
 * @returns {Promise<ChatMessage>}   The created message.
 */
export async function postActionMessage(combatant, text, formatData = combatant, messageData = {}) {
  const localizedString = game.i18n.format(text, formatData);
  const speaker = ChatMessage.getSpeaker({ actor: combatant.actor, token: combatant.token });
  return ChatMessage.create({
    ...messageData,
    content: localizedString,
    speaker,
    whisper: combatant.hidden ? game.users.filter(u => u.isGM).map(gm => gm.id) : []
  });
}
