import { defineService, entries, register, reportServiceProblem } from "./midi.js";
import { ask, type FieldOption } from "./midi.js";
import { MIDI_EFFECT_PRESETS } from "./effectPresets.js";
import { activityCard, type ActivityCardModel, type ActivityData, type CardText, type Targeting } from "./activityCard.js";

/*
 * The item view's own contributor services (MidiQOL.services.register), beside midi's entry services:
 *   activityCards  what an activity type does by itself, for its card (the first contributor for its type, else "*")
 *   effectPresets  common effects "+ effect" offers (changes, statuses; an optional amount, damage type...)
 *   targetPresets  targeting presets beyond the editor's (how to recognise one, its defaults, its wording, its fields)
 *   addKinds       what "Add what it does" offers beyond the editor's (the activities and effects one makes)
 *   basicsFields   fields of the basics line beyond activation, duration and uses (read, worded, saved)
 */

export interface ActivityCardsContributor {
  /** Activity types it reads ("*": any) */
  types: readonly string[];
  card(data: ActivityData, text: CardText): ActivityCardModel | undefined;
  /** Its own fields for the card, in place of midi's (the activity as it will be saved) */
  fields?(data: ActivityData): readonly CardField[];
  /** The activity update for its fields' values (paths relative to the activity; only what changed) */
  update?(data: ActivityData, values: Record<string, unknown>): Record<string, unknown>;
}
/** A contributed card field: `name` is its key in the values `update` is given */
export interface CardField { name: string, label: string, type: "text" | "number" | "select" | "checkbox", value: unknown, options?: readonly FieldOption[] }
/** One change of an effect, as Foundry 14 stores them (system.changes) */
export interface EffectChange { key: string, type: string, value: string, phase?: string }
/** A common effect: its changes (and statuses) for the value of its one optional parameter */
export interface EffectPresetDef {
  id: string;
  label: string;
  /** Where it is listed: movement, defence, rolls, or a module's own */
  group?: string;
  param?: { label: string, type: "number" | "formula" | "select", list?: string, default?: string };
  changes(value: string): readonly EffectChange[];
  statuses?: readonly string[];
}
export interface EffectPresetsContributor { presets(): readonly EffectPresetDef[] }

/** A targeting preset: recognised after midi's own; picking it starts from its defaults; the listed fields edit it */
export interface TargetPresetDef {
  id: string;
  label: string;
  matches(t: Targeting): boolean;
  defaults(current: Targeting): Targeting;
  text(t: Targeting, say: CardText["say"]): string;
  fields?: readonly ("count" | "range" | "size" | "width" | "who" | "shape")[];
  shapes?: readonly string[];
}
export interface TargetPresetsContributor { presets(): readonly TargetPresetDef[] }

/** Something "Add what it does" makes: activities (with _id) and item effects, made at once on the item */
export interface AddKindDef {
  id: string;
  label: string;
  hint?: string;
  make(context: { item: Item.Implementation, spell: boolean, randomID(): string }): { activities: readonly Record<string, unknown>[], effects?: readonly Record<string, unknown>[] };
}
export interface AddKindsContributor { kinds(item: Item.Implementation): readonly AddKindDef[] }

/** A field of the basics line: its value read from the activity, worded on the line, saved by its update */
export interface BasicsFieldDef {
  id: string;
  label: string;
  type: "text" | "number" | "select" | "checkbox";
  options?: readonly FieldOption[];
  read(activity: object): unknown;
  /** Its words on the basics line (nothing: not shown) */
  text?(value: unknown, activity: object): string | undefined;
  /** The update for a new value: paths on the activity and on its item */
  update(value: unknown, activity: object): { activity?: Record<string, unknown>, item?: Record<string, unknown> };
}
export interface BasicsFieldsContributor { fields(activity: object): readonly BasicsFieldDef[] }

export function defineCardServices() {
  defineService<ActivityCardsContributor>("activityCards", { kind: "contributors", description: "What an activity type does by itself, read as an entry (the entry editor's activity card)" });
  defineService<EffectPresetsContributor>("effectPresets", { kind: "contributors", description: "Common effects the sentence view's \"+ effect\" offers" });
  defineService<TargetPresetsContributor>("targetPresets", { kind: "contributors", description: "Targeting presets the sentence view offers beyond midi's" });
  defineService<AddKindsContributor>("addKinds", { kind: "contributors", description: "What the sentence view's \"Add what it does\" offers beyond midi's" });
  defineService<BasicsFieldsContributor>("basicsFields", { kind: "contributors", description: "Fields of an activity's basics line beyond activation, duration and uses" });
}

/** The contributor for an activity type: the first that reads it, else the first that reads any */
export function activityCardContributor(type: string): { id: string, provider: ActivityCardsContributor } | undefined {
  let list: { id: string, provider: ActivityCardsContributor }[];
  try { list = entries<ActivityCardsContributor>("activityCards"); } catch { return undefined; }
  return list.find(e => e.provider.types.includes(type)) ?? list.find(e => e.provider.types.includes("*"));
}

/** The card for an activity, from its contributor */
export function contributedActivityCard(data: ActivityData, text: CardText): ActivityCardModel | undefined {
  const found = activityCardContributor(data.type);
  if (!found) return undefined;
  try { return found.provider.card(data, text); }
  catch (err) { reportServiceProblem("activityCards", found.id, "card() failed", err); return undefined; }
}

/** Every contributor's, the first with an id kept */
function firstById<T extends { id: string }>(lists: { result: readonly T[] }[]): T[] {
  const seen = new Map<string, T>();
  for (const { result } of lists) for (const def of result) if (def?.id && !seen.has(def.id)) seen.set(def.id, def);
  return [...seen.values()];
}

export function effectPresetDefs(): EffectPresetDef[] {
  return firstById(ask<EffectPresetsContributor, readonly EffectPresetDef[]>("effectPresets", p => p.presets()));
}

export function targetPresetDefs(): TargetPresetDef[] {
  return firstById(ask<TargetPresetsContributor, readonly TargetPresetDef[]>("targetPresets", p => p.presets()));
}

export function addKindDefs(item: Item.Implementation): AddKindDef[] {
  return firstById(ask<AddKindsContributor, readonly AddKindDef[]>("addKinds", p => p.kinds(item)));
}

export function basicsFieldDefs(activity: object): BasicsFieldDef[] {
  return firstById(ask<BasicsFieldsContributor, readonly BasicsFieldDef[]>("basicsFields", p => p.fields(activity)));
}

/** midi's reaction triggers (utils reactionTypes' labels), as an activity's reaction condition names them */
const REACTION_TRIGGERS = ["isHit", "isMissed", "isCrit", "isFumble", "isAttacked", "preAttack", "isTargeted", "isDamaged", "isHealed",
  "isSave", "isSaveFail", "isSaveSuccess", "isMoved", "isOpportunity", "isCast"];
/** A condition starting with its trigger: `reaction === "isCast"`, maybe `&& <the rest>` (kept as it is) */
const LEADING_TRIGGER = /^\s*reaction\s*===?\s*["']([A-Za-z]+)["']\s*(&&[\s\S]*)?$/;

/**
 * The basics chip's reaction trigger (a reaction's activity): the trigger its reaction condition starts with
 * (`reaction === "isCast" && ...`, the rest kept as it is); "custom" for any other condition (the midi tab edits it)
 */
const reactionTriggerField: BasicsFieldsContributor = {
  fields: activity => {
    const a = activity as { activation?: { type?: string }, useConditionText?: string };
    if (a.activation?.type !== "reaction") return [];
    const say = (key: string) => game.i18n?.localize(`midi-qol.EntryEditor.Activity.Basics.Trigger.${key}`) ?? key;
    const condition = (act: object) => ((act as typeof a).useConditionText ?? "").trim();
    const read = (act: object) => {
      if (!condition(act)) return "";
      return LEADING_TRIGGER.exec(condition(act))?.[1] ?? "custom";
    };
    return [{
      id: "midi-qol.reactionTrigger", label: game.i18n?.localize("midi-qol.EntryEditor.Activity.Basics.Trigger.Label") ?? "Reaction trigger", type: "select",
      options: [{ value: "", label: say("isHit") }, ...REACTION_TRIGGERS.filter(t => t !== "isHit").map(value => ({ value, label: say(value) })),
        ...(read(activity) === "custom" ? [{ value: "custom", label: say("custom") }] : [])],
      read,
      text: value => value === "custom" ? say("customText") : game.i18n?.format("midi-qol.EntryEditor.Activity.Basics.Trigger.Text", { when: say(String(value || "isHit")) }),
      // The trigger changed, the rest of the condition kept (Counterspell's components)
      update: (value, act) => {
        if (value === "custom") return {};
        const rest = LEADING_TRIGGER.exec(condition(act))?.[2]?.trim() ?? "";
        return { activity: { "useConditionText": value ? `reaction === "${String(value)}"${rest ? ` ${rest}` : ""}` : "" } };
      }
    }];
  }
};

/** The basics chip's "for itself / for creatures within its reach" (a reaction's midiProperties.reactsFor, lib/reactionReach.ts) */
const reactsForField: BasicsFieldsContributor = {
  fields: activity => {
    const a = activity as { activation?: { type?: string }, midiProperties?: { reactsFor?: string } };
    if (a.activation?.type !== "reaction") return [];
    const say = (key: string) => game.i18n?.localize(`midi-qol.ReactsFor.${key}`) ?? key;
    return [{
      id: "midi-qol.reactsFor", label: game.i18n?.localize("midi-qol.SHARED.FIELDS.midiProperties.reactsFor.label") ?? "Reacts for", type: "select",
      options: [{ value: "self", label: say("self") }, { value: "reach", label: say("reach") }],
      read: act => (act as typeof a).midiProperties?.reactsFor === "reach" ? "reach" : "self",
      text: value => game.i18n?.format("midi-qol.ReactsFor.Text", { who: say(String(value || "self")) }),
      update: value => ({ activity: { "midiProperties.reactsFor": value === "reach" ? "reach" : "self" } })
    }];
  }
};

/** The editor's own contributors: common effects, the activity card for any type, a reaction's basics fields */
export function registerCardContributors() {
  register("effectPresets", "midi-qol.effects", { presets: () => MIDI_EFFECT_PRESETS }, { label: "Midi-QOL: common effects" });
  register("activityCards", "midi-qol.activities", { types: ["*"], card: activityCard }, { label: "Midi-QOL: activities" });
  register("basicsFields", "midi-qol.reactionTrigger", reactionTriggerField, { label: "Midi-QOL: reaction triggers" });
  register("basicsFields", "midi-qol.reactsFor", reactsForField, { label: "Midi-QOL: who a reaction reacts for" });
}
