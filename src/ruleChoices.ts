import { entriesOfDocument, register, type FieldOption } from "./midi.js";

/*
 * The choices an item's rules make, for the condition builder's choice phrases (midi's lists `ruleChoices` and
 * `ruleChoiceValues`, which midi leaves empty): each rule's own `choose` (kept under the rule's id) and each `ask`
 * action (under its id), on the item, its activities and its effects, by their labels (read in sentences too). Values
 * are every choice's options (the builder can't narrow one slot by another).
 */

type Option = string | { value: string, label?: string };
interface Choice { id: string, label: string, options: Option[] }
type Action = { type?: string, id?: unknown, label?: unknown, options?: unknown, ask?: { id?: unknown, label?: unknown, options?: unknown }, then?: unknown, else?: unknown };
type Entry = { id: string, label?: string, choose?: { label?: string, options?: unknown }, do?: unknown };

const optionsOf = (value: unknown): Option[] => Array.isArray(value) ? value.filter((o): o is Option => typeof o === "string" || (!!o && typeof o === "object" && typeof (o as { value?: unknown }).value === "string")) : [];
const optionValue = (option: Option) => typeof option === "string" ? option : option.value;
const optionLabel = (option: Option) => typeof option === "string" ? option : option.label ?? option.value;

function askChoices(actions: unknown, found: Choice[]) {
  if (!Array.isArray(actions)) return;
  for (const action of actions as Action[]) {
    if (!action || typeof action !== "object") continue;
    if (action.type === "ask") {
      const spec = action.ask ?? action;
      if (typeof spec.id === "string" && spec.id) found.push({ id: spec.id, label: typeof spec.label === "string" && spec.label ? spec.label : spec.id, options: optionsOf(spec.options) });
    }
    askChoices(action.then, found);
    askChoices(action.else, found);
  }
}

/** The choices the item's rules make, each once (the first label kept) */
export function itemRuleChoices(item: Item.Implementation): Choice[] {
  const documents: unknown[] = [item, ...((item.system as { activities?: Iterable<unknown> }).activities ?? []), ...item.effects];
  const found: Choice[] = [];
  for (const document of documents) {
    for (const entry of entriesOfDocument(document as never) as Entry[]) {
      if (entry.choose) found.push({ id: entry.id, label: entry.choose.label || entry.label || entry.id, options: optionsOf(entry.choose.options) });
      askChoices(entry.do, found);
    }
  }
  return [...new Map(found.map(c => [c.id, c])).values()];
}

/** A use's choices in words: those the item's rules make (each by its label and its option's), else every one as stored */
export function choiceWords(item: Item.Implementation | undefined, choices: Record<string, unknown> | undefined): string {
  if (!choices) return "";
  const known = item ? itemRuleChoices(item) : [];
  const said = (value: unknown, choice?: Choice): string => {
    if (Array.isArray(value)) return value.map(v => said(v, choice)).join(", ");
    if (typeof value === "string") { const option = choice?.options.find(o => optionValue(o) === value); return option ? optionLabel(option) : value; }
    if (value && typeof value === "object") { const named = value as { label?: unknown, name?: unknown }; return String(named.label ?? named.name ?? JSON.stringify(value)); }
    return String(value);
  };
  const ids = Object.keys(choices).filter(id => known.some(c => c.id === id));
  return (ids.length ? ids : Object.keys(choices)).map(id => {
    const choice = known.find(c => c.id === id);
    return `${choice?.label ?? id}: ${said(choices[id], choice)}`;
  }).join("; ");
}

function lists({ parent }: { parent?: Actor | Item | null } = {}): Record<string, FieldOption[]> {
  if (!(parent instanceof Item)) return {};
  const choices = itemRuleChoices(parent as Item.Implementation);
  return {
    ruleChoices: choices.map(c => ({ value: c.id, label: c.label })),
    ruleChoiceValues: [...new Map(choices.flatMap(c => c.options.map(o => [optionValue(o), { value: optionValue(o), label: optionLabel(o) }] as const))).values()]
  };
}

/** The editor's own condition phrases (midi's entryWording service): what an author otherwise writes as code */
const conditions = () => [{
  id: "midi-qol-editor.itemUsed", group: "use", label: game.i18n?.localize("midi-qol-editor.Condition.ItemUsed") ?? "",
  pattern: "use.item?.system.identifier === '{identifier}'", also: ["use.item.system.identifier === '{identifier}'"],
  slots: [{ name: "identifier", type: "text" as const }]
}];

/** The choice phrases' lists, from the item being edited; the editor's condition phrases */
export function registerRuleChoices() {
  register("entryOptions", "midi-qol-editor.ruleChoices", { lists }, { label: "Midi QOL Editor: the choices an item's rules make" });
  register("entryWording", "midi-qol-editor.conditions", { conditions }, { label: "Midi QOL Editor: condition phrases" });
}
