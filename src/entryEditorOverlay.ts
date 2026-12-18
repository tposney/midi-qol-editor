import { i18n, MODULE_ID } from "./midi.js";
import { overlayReach, overlayModeOf, overlayNoteFor, overlaysOn, type OverlayMode, overlayBase, overlaySummary, workingItem } from "./midi.js";
import { mergeOverlay } from "./midi.js";
import { conditionText, writeOverlayFrom } from "./midi.js";
import { type EntryDocument, type OverlayShow, OVERLAY_SHOWS, entriesOfDocument, type EditorState } from "./entryEditorState.js";
import { load, entryForSave } from "./entryEditorHomes.js";
import { resealedRecords } from "./recipes.js";

/* The entry editor's overlay, drawn as the item it makes: functions of its state (entryEditorState.ts) */

/** An overlay's base found once (the item it was saved against, else one of its identifier), then what is shown loaded */
export async function resolveOverlay(ed: EditorState) {
  const o = ed.overlay;
  if (!o || o.resolved) return;
  o.resolved = true;
  const flag = o.item.getFlag(MODULE_ID, "overlay");
  o.base = flag ? await overlayBase(o.item, flag).catch(() => undefined) : undefined;
  showOverlay(ed, o.show);
}

type Stored = Record<string, unknown>;
/** What an overlay keeps for its result beside its difference from the base: its settings and the recipes attached to it */
const KEPT_FLAGS = ["recipes", "configSpec", "config"] as const;
const midiFlags = (data: Stored): Stored => ((data.flags ??= {}) as Record<string, Stored>)[MODULE_ID] ??= {};

/** An overlay's result, in memory: its base with it applied, its settings and attached recipes on it */
export function overlayResult(overlay: Item.Implementation, base: Item.Implementation): { item: Item.Implementation, marks: ReturnType<typeof mergeOverlay>["marks"] } {
  const own = overlay.toObject() as unknown as Stored;
  const { merged, marks } = mergeOverlay(base.toObject() as unknown as Stored, own);
  delete merged.folder;
  for (const key of KEPT_FLAGS) if (midiFlags(own)[key] !== undefined) midiFlags(merged)[key] = midiFlags(own)[key];
  return { item: workingItem(merged), marks };
}

/**
 * An overlay's result written to the overlay: its difference from the base, and its settings and attached recipes.
 * A setting's value becomes its default, which is what an overlaid item starts with. Returns what it couldn't carry.
 */
export async function saveOverlayResult(overlay: Item.Implementation, working: Item.Implementation, base: Item.Implementation): Promise<string[]> {
  const unsaid = await writeOverlayFrom(overlay, working, base);
  const stored = working.toObject() as unknown as Stored;
  const now = midiFlags(stored), was = midiFlags(base.toObject() as unknown as Stored), kept = midiFlags(overlay.toObject() as unknown as Stored);
  const values = (now.config ?? {}) as Record<string, unknown>;
  const valueOf = (field: { key: string, scope?: string }) => field.scope ? (values[field.scope] as Stored | undefined)?.[field.key] : values[field.key];
  const spec = Array.isArray(now.configSpec) ? (now.configSpec as { key: string, scope?: string }[]).map(field => valueOf(field) === undefined ? field : { ...field, default: valueOf(field) }) : undefined;
  // Its recipes' parts as the overlay now holds them
  const recipes = now.recipes ? resealedRecords(stored, overlayResult(overlay, base).item.toObject() as unknown as Stored) : undefined;
  const filled = (value: unknown) => value && typeof value === "object" && Object.keys(value).length ? value : undefined;
  const next: Stored = { recipes: filled(recipes), configSpec: filled(spec), config: filled(now.config) };
  const update: Stored = {};
  for (const key of KEPT_FLAGS) {
    const value = JSON.stringify(next[key]) === JSON.stringify(was[key]) ? undefined : next[key];
    if (JSON.stringify(value) === JSON.stringify(kept[key])) continue;
    update[`flags.${MODULE_ID}.${key}`] = value === undefined ? new foundry.data.operators.ForcedDeletion() : Array.isArray(value) ? value : new foundry.data.operators.ForcedReplacement(value as object);
  }
  if (Object.keys(update).length) await overlay.update(update as Item.UpdateData);
  return unsaid;
}

/** Load what an overlay is shown as: its base with it applied (an item in memory, never saved), its base, or itself */
export function showOverlay(ed: EditorState, show: OverlayShow) {
  const o = ed.overlay;
  if (!o) return;
  // Nothing to compare with: the overlay item as it is
  o.show = o.base ? show : "overlay";
  o.marks = undefined;
  let document = o.item;
  // In memory, never saved: what is edited here is written to the overlay as its difference from the base
  // The result, and its changes only (the result with what the base has left out)
  if (o.base && (o.show === "result" || o.show === "changes")) ({ item: document, marks: o.marks } = overlayResult(o.item, o.base));
  else if (o.base && o.show === "base") {
    const data = o.base.toObject() as unknown as Stored;
    delete data.folder;
    document = workingItem(data);
  }
  load(ed, document as unknown as EntryDocument);
  ed.at = 0;
  ed.selected = 0;
  ed.expanded = false;
  ed.pane = false;
  ed.picker = undefined;
}

/** The overlay's result being edited: the working copy, whose changes Save writes to the overlay as its difference from the base */
export function overlayWorking(ed: EditorState): boolean {
  return !!ed.overlay?.base && ed.overlay.show === "result";
}

/** An actor's item an overlay matches: the overlay's name, whether it applies to this item, and what can be done about it */
export function itemOverlayContext(ed: EditorState) {
  const item = ed.root;
  if (!(item instanceof Item) || !(item.parent instanceof Actor) || ed.overlay) return undefined;
  const note = overlayNoteFor(item as Item.Implementation);
  if (!note) return undefined;
  const mode = overlayModeOf(item as Item.Implementation);
  const world = i18n(overlaysOn() ? "midi-qol.OverlayItems.On" : "midi-qol.OverlayItems.Off");
  const labels: Record<OverlayMode, string> = { default: i18n("midi-qol.OverlayItems.Default").replace("{world}", world), enable: i18n("midi-qol.OverlayItems.Enable"), disable: i18n("midi-qol.OverlayItems.Disable") };
  // Switched off for this item (as "Make it mine" leaves it): nothing of the overlay's to edit or copy from here
  return { label: game.i18n?.format("midi-qol.ItemView.Overlay.Label", { name: note.name, version: note.version }) ?? note.name, stands: note.stands, off: mode === "disable",
    modes: (["default", "enable", "disable"] as OverlayMode[]).map(value => ({ value, label: labels[value], selected: value === mode })) };
}

/** An overlay item: what it matches and what it changes, compared with its base */
export function overlayEditable(ed: EditorState): boolean {
  const item = ed.overlay?.item;
  return !!item && !!game.user?.isGM && item.isOwner && !(item.pack && game.packs?.get(item.pack)?.locked);
}

/**
 * What of the working copy an overlay can't say, as it stands: a row of the base changed (the overlay only adds, so
 * the base's still runs beside it) or removed. An activity or effect of the base removed it can say (it takes it away).
 */
export function overlayLimits(ed: EditorState): string[] {
  const base = ed.overlay?.base;
  if (!base) return [];
  const say = (key: string, data: Record<string, string>) => game.i18n?.format(`midi-qol.Overlay.Part.Limit.${key}`, data) ?? key;
  const limits: string[] = [];
  const activities = (doc: Item.Implementation) => (doc.system as { activities?: { get(id: string): EntryDocument | undefined, contents?: { id: string, name?: string }[] } }).activities;
  const seen = new Set<string>();
  for (const home of ed.homes) {
    const id = (home.document as { id?: string | null }).id ?? "";
    const baseDoc = home.kind === "item" ? base as unknown as EntryDocument : home.kind === "activity" ? activities(base)?.get(id) : base.effects.get(id) as unknown as EntryDocument | undefined;
    seen.add(`${home.kind}:${id}`);
    if (!baseDoc) continue;
    const drafts = home.drafts.map(draft => entryForSave(draft));
    for (const entry of entriesOfDocument(baseDoc)) {
      const now = drafts.find(d => d.id === entry.id);
      const name = entry.label || entry.id;
      if (!now) limits.push(say("RowRemoved", { name, home: home.label }));
      else if (JSON.stringify(now) !== JSON.stringify(entry)) limits.push(say("RowChanged", { name, home: home.label }));
    }
  }
  return limits;
}

export async function overlayContext(ed: EditorState) {
  const item = ed.overlay?.item;
  if (!item) return undefined;
  const summary = await overlaySummary(item);
  if (ed.overlay) ed.overlay.summary = summary;
  if (!summary) return undefined;
  const say = (key: string, data: Record<string, string> = {}) => game.i18n?.format(`midi-qol.Overlay.Part.${key}`, data) ?? key;
  const words = (row: { value: string, condition: boolean }) => {
    if (row.condition) return row.value ? conditionText(row.value) : { text: say("NoCondition"), known: true };
    if (row.value === "true" || row.value === "false") return { text: i18n(row.value === "true" ? "Yes" : "No"), known: true };
    return { text: row.value, known: true };
  };
  return {
    matches: say(summary.rules ? "MatchesRules" : "Matches", { identifier: summary.identifier, rules: summary.rules ?? "", version: summary.version }),
    base: summary.base ? say("Base", { name: summary.base.name }) : say("NoBase"),
    baseChanged: summary.baseChanged,
    editable: overlayEditable(ed),
    working: overlayWorking(ed),
    // What saving will reach, and what of the edit an overlay can't say
    reach: overlayWorking(ed) ? game.i18n?.format("midi-qol.Overlay.Part.Reach", { n: String(overlayReach(item)) }) : "",
    limits: overlayWorking(ed) ? overlayLimits(ed) : [],
    // Its changed fields and what else it carries (entries, parts added or taken away)
    count: summary.groups.reduce((n, group) => n + group.rows.length, 0) + summary.parts.length + (summary.entries ? 1 : 0),
    shows: ed.overlay?.base ? OVERLAY_SHOWS.map(value => ({ value, label: say(`Show.${value}`), active: value === ed.overlay?.show })) : undefined,
    groups: summary.groups.map(group => ({
      label: group.label || say("Item"),
      rows: group.rows.map(row => { const w = words(row); return { index: row.index, key: row.key, label: row.label, words: w.text, code: !w.known }; })
    })),
    parts: [
      ...(summary.entries ? [say("Entries", { n: String(summary.entries) })] : []),
      ...summary.parts.map(part => part.removed ? say(`${part.enchantment ? "enchantment" : part.kind}.removed`, { name: part.name })
        : say(`${part.kind}.${part.whole === undefined ? "any" : part.whole ? "whole" : "entries"}`, { name: part.name, n: String(part.entries) }))
    ]
  };
}
