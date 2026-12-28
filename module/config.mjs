/**
 * System constants, exposed as CONFIG.KRISTALLPUNK.
 * Other modules may adjust these during their own init hook.
 *
 * Top level: game vocabulary that applies to every figure and the whole system.
 * Per actor type (e.g. `protagonist`): rules that only apply to that type.
 */
import * as actions from "./actions/_module.mjs";
import * as reactions from "./reactions/_module.mjs";
/** @import { KristallpunkAction } from "./actions/_module.mjs" */
/** @import { KristallpunkReaction } from "./reactions/_module.mjs" */

export const KRISTALLPUNK = {
  /* -------------------------------------------- */
  /*  Game vocabulary                             */
  /* -------------------------------------------- */

  /**
   * The two domains, body and mind. They split attributes, skills, stamina and wounds alike.
   * `protection` is the value that reduces damage of this domain (Kurzregeln 1.0, p. 7).
   */
  domains: {
    body: { label: "KRISTALLPUNK.Domain.Body", protection: "armor" },
    mind: { label: "KRISTALLPUNK.Domain.Mind", protection: "ward" }
  },

  /**
   * Types of attack (Kurzregeln 1.0, p. 15–17). They decide, together with the damage domain, which reactions the
   * defender can choose (#75).
   */
  attackTypes: {
    melee: { label: "KRISTALLPUNK.AttackType.Melee" },
    ranged: { label: "KRISTALLPUNK.AttackType.Ranged" },
    spell: { label: "KRISTALLPUNK.AttackType.Spell" },
    psychological: { label: "KRISTALLPUNK.AttackType.Psychological" }
  },

  /** The six attributes, each belonging to a domain. */
  attributes: {
    strength: {
      domain: "body",
      label: "KRISTALLPUNK.Attribute.Strength",
      abbreviation: "KRISTALLPUNK.Attribute.StrengthAbbr"
    },
    dexterity: {
      domain: "body",
      label: "KRISTALLPUNK.Attribute.Dexterity",
      abbreviation: "KRISTALLPUNK.Attribute.DexterityAbbr"
    },
    senses: {
      domain: "body",
      label: "KRISTALLPUNK.Attribute.Senses",
      abbreviation: "KRISTALLPUNK.Attribute.SensesAbbr"
    },
    will: { domain: "mind", label: "KRISTALLPUNK.Attribute.Will", abbreviation: "KRISTALLPUNK.Attribute.WillAbbr" },
    intelligence: {
      domain: "mind",
      label: "KRISTALLPUNK.Attribute.Intelligence",
      abbreviation: "KRISTALLPUNK.Attribute.IntelligenceAbbr"
    },
    empathy: {
      domain: "mind",
      label: "KRISTALLPUNK.Attribute.Empathy",
      abbreviation: "KRISTALLPUNK.Attribute.EmpathyAbbr"
    }
  },

  /**
   * The sixteen skills, each linked to the attribute that is added to its value.
   * The domain (body or mind) follows from the attribute.
   */
  skills: {
    athletics: { attribute: "strength", label: "KRISTALLPUNK.Skill.Athletics" },
    awareness: { attribute: "senses", label: "KRISTALLPUNK.Skill.Awareness" },
    dodge: { attribute: "senses", label: "KRISTALLPUNK.Skill.Dodge" },
    rangedCombat: { attribute: "dexterity", label: "KRISTALLPUNK.Skill.RangedCombat" },
    craft: { attribute: "dexterity", label: "KRISTALLPUNK.Skill.Craft" },
    stealth: { attribute: "dexterity", label: "KRISTALLPUNK.Skill.Stealth" },
    meleeCombat: { attribute: "strength", label: "KRISTALLPUNK.Skill.MeleeCombat" },
    orientation: { attribute: "senses", label: "KRISTALLPUNK.Skill.Orientation" },
    authority: { attribute: "will", label: "KRISTALLPUNK.Skill.Authority" },
    education: { attribute: "intelligence", label: "KRISTALLPUNK.Skill.Education" },
    inspiration: { attribute: "empathy", label: "KRISTALLPUNK.Skill.Inspiration" },
    medicine: { attribute: "intelligence", label: "KRISTALLPUNK.Skill.Medicine" },
    prismResonance: { attribute: "will", label: "KRISTALLPUNK.Skill.PrismResonance" },
    rhetoric: { attribute: "empathy", label: "KRISTALLPUNK.Skill.Rhetoric" },
    acting: { attribute: "empathy", label: "KRISTALLPUNK.Skill.Acting" },
    science: { attribute: "intelligence", label: "KRISTALLPUNK.Skill.Science" }
  },

  /**
   * Actions the active combatant can choose in its turn, by key (#73). The system's own actions are defined in
   * `module/actions/`. Each one has a `label`, an `icon` and two functions that receive `{ combatant, combat }`:
   * `isAvailable` (whether it can be chosen right now) and `perform` (what it does, including its chat message).
   * Other modules add their own actions under a new key during their init hook.
   * @type {Record<string, KristallpunkAction>}
   */
  actions: { ...actions },

  /**
   * Reactions a defender can choose against an attack, by key (#75). The system's own reactions are defined in
   * `module/reactions/`. Each one has a `label`, an `icon`, the `check` that is rolled, the `attackTypes` and
   * `damageDomains` it can be used against (both sets have to match) and optionally
   * - `sort`: higher comes first, 100 if unset;
   * - `isAvailable({ defender, attack })`: conditions on the defender;
   * - `choices({ defender, attack })`: what the defender chooses between, e.g. the weapon to parry with;
   * - `modifiers({ defender, attack, choice })`: bonuses and penalties of the check that follow from it.
   * Other modules add their own reactions under a new key during their init hook.
   * @type {Record<string, KristallpunkReaction>}
   */
  reactions: { ...reactions },

  /**
   * Derived values; checks on them cost no stamina (Kurzregeln 1.0, p. 6–7).
   * Values that defend a single domain carry that `domain`.
   * For display only (formula and breakdown on the sheet), each value names what it is built from:
   * the sum of `attributes`, or half the stamina maximum of its domain (`halfStaminaMax`).
   * The calculation itself lives in rules/derived.mjs.
   */
  derived: {
    courage: { label: "KRISTALLPUNK.Derived.Courage", attributes: ["strength", "will"] },
    crystalEcho: { label: "KRISTALLPUNK.Derived.CrystalEcho", attributes: ["senses", "empathy"] },
    insight: { label: "KRISTALLPUNK.Derived.Insight", attributes: ["dexterity", "intelligence"] },
    toughness: { label: "KRISTALLPUNK.Derived.Toughness", domain: "body", halfStaminaMax: true },
    resilience: { label: "KRISTALLPUNK.Derived.Resilience", domain: "mind", halfStaminaMax: true }
  },

  /** Labels of the check grades; how many sixes they need is part of the rules (rules/check.mjs). */
  checkGrades: {
    carefree: { label: "KRISTALLPUNK.Check.Grade.Carefree" },
    daring: { label: "KRISTALLPUNK.Check.Grade.Daring" },
    fateful: { label: "KRISTALLPUNK.Check.Grade.Fateful" }
  },

  /** Labels of the conviction stages; the value ranges are part of the rules (rules/conviction.mjs). */
  convictionStages: {
    steadfast: { label: "KRISTALLPUNK.ConvictionStage.Steadfast" },
    confident: { label: "KRISTALLPUNK.ConvictionStage.Confident" },
    neutral: { label: "KRISTALLPUNK.ConvictionStage.Neutral" },
    doubtful: { label: "KRISTALLPUNK.ConvictionStage.Doubtful" },
    desperate: { label: "KRISTALLPUNK.ConvictionStage.Desperate" }
  },

  /** Labels of the age groups; the age ranges themselves are part of the rules (rules/age.mjs). */
  ageGroups: {
    youth: { label: "KRISTALLPUNK.AgeGroup.Youth" },
    adult: { label: "KRISTALLPUNK.AgeGroup.Adult" },
    mature: { label: "KRISTALLPUNK.AgeGroup.Mature" },
    elder: { label: "KRISTALLPUNK.AgeGroup.Elder" }
  },

  /* -------------------------------------------- */
  /*  Rules per actor type                        */
  /* -------------------------------------------- */

  protagonist: {
    /**
     * Value limits for human figures.
     * Attributes have no entered value: their points come from items as active effects (innate traits, Metier,
     * age), plus a manual modifier (#47). Their total is capped hard at 7 (Kurzregeln 1.0, p. 23; #17), which
     * also gives the highest stamina of 21.
     * Skills are capped at 9 (Erschaffung 1.0, p. 12).
     * Up to three wounds per domain (Kurzregeln 1.0, p. 20); conviction ranges from -3 to +3 (p. 9).
     * Armor and ward come from protection items (#49) and are not capped: 1 to 3 as a rule, higher only for rare
     * items (p. 20).
     */
    limits: {
      attribute: { min: 0, max: 7 },
      skill: { min: 0, max: 9 },
      wounds: { min: 0, max: 3 },
      conviction: { min: -3, max: 3 }
    }
  }
};
