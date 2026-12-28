const { ApplicationV2, HandlebarsApplicationMixin } = foundry.applications.api;

const TEMPLATE = "systems/kristallpunk/templates/apps/reaction-dialog.hbs";

/** @import { Attack } from "../reactions/_module.mjs" */
/** @import { AvailableReaction } from "../api/reactions.mjs" */

/**
 * Dialog to choose the reaction of a defender against an attack (#75), before the check dialog opens.
 * If the selected reaction has choices of its own, e.g. the weapon to parry with, they are offered as well.
 * It is shown even if only one reaction is available, so that the table always sees what is rolled.
 * Use ReactionDialog.wait(); it resolves with the chosen reaction and choice, or null if the dialog was closed.
 */
export default class ReactionDialog extends HandlebarsApplicationMixin(ApplicationV2) {
  /**
   * @param {object} config
   * @param {Attack} config.attack                  The attack the defender reacts to; names the dialog.
   * @param {AvailableReaction[]} config.reactions  The reactions to choose from, from availableReactions.
   * @param {string} [config.selected]              Key of the preselected reaction.
   * @param {string} [config.choice]                Preselected choice within that reaction, e.g. the id of a weapon.
   * @param {Function} config.resolve               Receives the result, see wait.
   */
  constructor({ attack, reactions, selected, choice, resolve, ...options }) {
    super(options);
    this.#attack = attack;
    this.#reactions = reactions;
    this.#selected = selected;
    this.#choice = choice;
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
   * @returns {Promise<{key: string, choice: string|undefined}|null>}  The key of the chosen reaction and the `value`
   *   of its choice (undefined if it has none), or null if the dialog was closed.
   */
  static wait(config) {
    return new Promise(resolve => new ReactionDialog({ ...config, resolve }).render({ force: true }));
  }

  #attack;
  #reactions;
  #selected;
  #choice;
  #resolve;

  /** @override */
  get title() {
    return game.i18n.format("KRISTALLPUNK.ReactionDialog.Title", {
      label: game.i18n.localize(CONFIG.KRISTALLPUNK.attackTypes[this.#attack.type].label)
    });
  }

  /** @override */
  async _prepareContext(options) {
    const current = this.#reactions.find(r => r.key === this.#selected) ?? this.#reactions[0];
    return {
      reactions: this.#reactions.map(({ key, label, icon }) => ({
        key,
        label,
        icon,
        checked: key === current.key
      })),
      choices: current.choices,
      choice: this.#choice,
      buttons: [{ type: "submit", icon: "fa-solid fa-arrow-right", label: "KRISTALLPUNK.ReactionDialog.Continue" }]
    };
  }

  /**
   * Resolves with the chosen reaction and choice.
   * @this {ReactionDialog}
   * @param {SubmitEvent} event
   * @param {HTMLFormElement} form
   * @param {FormDataExtended} formData
   * @returns {Promise<void>}
   */
  static async #onSubmit(event, form, formData) {
    this.#resolve?.({ key: formData.object.reaction, choice: formData.object.choice });
    this.#resolve = null;
  }

  /**
   * Keep the current selection and render again, so that the choices of the selected reaction are offered.
   * @override
   */
  _onChangeForm(formConfig, event) {
    super._onChangeForm(formConfig, event);

    const data = new foundry.applications.ux.FormDataExtended(this.element).object;
    this.#selected = data.reaction;
    this.#choice = data.choice;

    this.render();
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
