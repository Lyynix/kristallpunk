const { ApplicationV2, HandlebarsApplicationMixin } = foundry.applications.api;

const TEMPLATE = "systems/kristallpunk/templates/apps/reaction-dialog.hbs";

/** @import { Attack } from "../reactions/_module.mjs" */
/** @import { AvailableReaction } from "../api/reactions.mjs" */

/**
 * Dialog to choose the reaction of a defender against an attack (#75), before the check dialog opens.
 * It is shown even if only one reaction is available, so that the table always sees what is rolled.
 * Use ReactionDialog.wait(); it resolves with the key of the chosen reaction, or null if the dialog was closed.
 */
export default class ReactionDialog extends HandlebarsApplicationMixin(ApplicationV2) {
  /**
   * @param {object} config
   * @param {Attack} config.attack                  The attack the defender reacts to; names the dialog.
   * @param {AvailableReaction[]} config.reactions  The reactions to choose from, from availableReactions.
   * @param {string} [config.selected]              Key of the preselected reaction.
   * @param {Function} config.resolve               Receives the key of the chosen reaction, or null.
   */
  constructor({ attack, reactions, selected, resolve, ...options }) {
    super(options);
    this.#attack = attack;
    this.#reactions = reactions;
    this.#selected = selected;
    this.#resolve = resolve;
  }

  static DEFAULT_OPTIONS = {
    classes: ["kristallpunk", "reaction-dialog", "standard-form"],
    tag: "form",
    position: { width: 320 },
    form: { handler: ReactionDialog.#onSubmit, closeOnSubmit: true }
  };

  static PARTS = {
    form: { template: TEMPLATE },
    footer: { template: "templates/generic/form-footer.hbs" }
  };

  /**
   * Open the dialog and wait for the choice.
   * @param {object} config  See the constructor, without `resolve`.
   * @returns {Promise<string|null>}  The key of the chosen reaction, or null if the dialog was closed.
   */
  static wait(config) {
    return new Promise(resolve => new ReactionDialog({ ...config, resolve }).render({ force: true }));
  }

  #attack;
  #reactions;
  #selected;
  #resolve;

  /** @override */
  get title() {
    return game.i18n.format("KRISTALLPUNK.ReactionDialog.Title", {
      label: game.i18n.localize(CONFIG.KRISTALLPUNK.attackTypes[this.#attack.type].label)
    });
  }

  /** @override */
  async _prepareContext(options) {
    const selectedInReactions = this.#reactions.some(r => r.key === this.#selected);
    return {
      reactions: this.#reactions.map(({ key, label, icon }) => ({
        key,
        label,
        icon,
        checked: key === (selectedInReactions ? this.#selected : this.#reactions[0].key)
      })),
      buttons: [{ type: "submit", icon: "fa-solid fa-arrow-right", label: "KRISTALLPUNK.ReactionDialog.Continue" }]
    };
  }

  /**
   * Resolves with the key of the chosen reaction.
   * @this {ReactionDialog}
   * @param {SubmitEvent} event
   * @param {HTMLFormElement} form
   * @param {FormDataExtended} formData
   * @returns {Promise<void>}
   */
  static async #onSubmit(event, form, formData) {
    this.#resolve?.(formData.object.reaction);
    this.#resolve = null;
  }

  /**
   * Closing without rolling resolves with null.
   * @override
   */
  _onClose(options) {
    super._onClose(options);
    this.#resolve?.(null);
    this.#resolve = null;
  }
}
