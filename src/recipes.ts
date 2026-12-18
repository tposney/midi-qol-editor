/*
 * Recipes: a bundle of rules, activities, effects and field changes attached to an item by its creator
 * (docs/RecipeAttach-2026-12-16.md). A recipe is an item with `flags.midi-qol.recipe`; attaching writes its pieces
 * into the item and one record (`flags.midi-qol.recipes.<attachment id>`), so nothing at run time reads a recipe.
 * Here: what attaching, updating and detaching write, from the stored item and recipe. Pure: no Foundry.
 */

type Stored = Record<string, unknown>;
const MIDI = "midi-qol";
const record = (value: unknown): Stored => value && typeof value === "object" && !Array.isArray(value) ? value as Stored : {};
const list = (value: unknown): Stored[] => Array.isArray(value) ? value.filter(v => v && typeof v === "object") as Stored[] : [];
const clone = <T>(value: T): T => value === undefined ? value : JSON.parse(JSON.stringify(value)) as T;
const midi = (doc: Stored) => record(record(doc.flags)[MIDI]);
const getPath = (object: unknown, path: string): unknown => path.split(".").reduce<unknown>((at, key) => at && typeof at === "object" ? (at as Stored)[key] : undefined, object);
const same = (a: unknown, b: unknown) => JSON.stringify(a ?? null) === JSON.stringify(b ?? null) || ((a ?? "") === "" && (b ?? "") === "");

export type AttachKind = "item" | "activity" | "effect";
export interface RecipeFlag {
  id: string;
  version: string;
  /** Where it attaches: the item, or one of its activities or effects (its host: the recipe item's own rules go there) */
  attach: AttachKind;
  /** Which activities or effects can be its host: a condition, as a slot's filter */
  host?: string;
  itemTypes?: string[];
  /** Fields it sets on the item */
  changes?: { key: string, value: unknown }[];
}
/** A setting of the recipe; of type activity or effect it is a slot: one of the item's parts, or (`bring`) the recipe's own */
/** A slot's `default: "@bring"`: the review offers the recipe's own part first (for a slot nothing of the item's is likelier to fill) */
export interface RecipeField { key: string, label?: string, type?: string, filter?: string, scope?: string, default?: unknown, bring?: string, [other: string]: unknown }
export interface RecipeRecord {
  recipe: string;
  version: string;
  source?: string;
  name?: string;
  host?: { kind: AttachKind, id: string };
  /** Its rules: "item::<rule id>", "activity:<id>:<rule id>", "effect:<id>:<rule id>" */
  rules: string[];
  /** The parts it brought, by their ids on the item: the recipe's part each came from, and its content when written (sealRecord) */
  parts: { activities: Record<string, BroughtPart>, effects: Record<string, BroughtPart> };
  /** The item's fields it set: what each was, and what it set (a list: a field's path as a key would be stored nested) */
  changes: { key: string, was: unknown, set: unknown }[];
  /** The part chosen for each slot (its id on the item): written into its rules, kept for an update or a new choice */
  slots?: Record<string, string>;
  /** Field changes the creator declined: not asked about again at an update */
  declined?: string[];
  /** The settings it added (their keys in its scope): its options; a slot is no setting on the item */
  settings: string[];
}
export interface BroughtPart { from: string, hash: string }
/** What the creator chose in the review */
export interface AttachChoices {
  /** The host activity's or effect's id (attach: activity / effect) */
  host?: string;
  /** Each slot: the id of the item's part, or BRING */
  slots: Record<string, string>;
  /** The field changes approved (their keys) */
  changes: string[];
  /** The recipe's other settings as set */
  settings?: Record<string, unknown>;
}
export const BRING = "@bring";

/** What to write: the item's update (paths to values), paths to delete, and its effects made, changed and deleted */
export interface RecipeWrites {
  attachment: string;
  update: Stored;
  /** Paths of `update` whose value replaces what is there (the rest merge, as a document update does) */
  replace: string[];
  remove: string[];
  createEffects: Stored[];
  updateEffects: Stored[];
  deleteEffects: string[];
  record?: RecipeRecord;
  /** Brought parts kept though the recipe changed or left: the creator edited them */
  kept: { kind: "activity" | "effect", id: string, name: string }[];
}

export function recipeFlag(recipe: Stored): RecipeFlag | undefined {
  const flag = record(midi(recipe).recipe);
  if (typeof flag.id !== "string" || !flag.id) return undefined;
  const attach = flag.attach === "activity" || flag.attach === "effect" ? flag.attach : "item";
  return { id: flag.id, version: String(flag.version ?? "1"), attach, ...(typeof flag.host === "string" && flag.host ? { host: flag.host } : {}),
    ...(Array.isArray(flag.itemTypes) && flag.itemTypes.length ? { itemTypes: flag.itemTypes.map(String) } : {}),
    changes: list(flag.changes).filter(c => typeof c.key === "string" && c.key).map(c => ({ key: String(c.key), value: c.value })) };
}
export const recipeFields = (recipe: Stored): RecipeField[] => list(midi(recipe).configSpec).filter(f => typeof f.key === "string" && f.key) as RecipeField[];
const isSlot = (field: RecipeField) => field.type === "activity" || field.type === "effect";
export const recipeSlots = (recipe: Stored): RecipeField[] => recipeFields(recipe).filter(isSlot);
export const recipeRecords = (item: Stored): Record<string, RecipeRecord> => record(midi(item).recipes) as Record<string, RecipeRecord>;

const activitiesOf = (doc: Stored) => record(record(doc.system).activities);
const effectsOf = (doc: Stored) => list(doc.effects);
const entriesOf = (value: unknown) => list(value).filter(e => typeof e.id === "string");
const ruleKey = (home: AttachKind, homeId: string, id: string) => `${home}:${homeId}:${id}`;

/** A part's content as one short text: the same content gives the same text whatever the order of its keys */
export function contentHash(value: unknown): string {
  const ordered = (v: unknown): unknown => Array.isArray(v) ? v.map(ordered)
    : v && typeof v === "object" ? Object.fromEntries(Object.keys(v as Stored).sort().map(k => [k, ordered((v as Stored)[k])])) : v;
  const text = JSON.stringify(ordered(value)) ?? "";
  let hash = 5381;
  for (let i = 0; i < text.length; i++) hash = ((hash << 5) + hash + text.charCodeAt(i)) >>> 0;
  return `${hash.toString(36)}:${text.length}`;
}
// _stats and sort change without the creator editing anything
const partContent = (part: unknown) => { const { _stats, sort, ...rest } = record(part); void _stats; void sort; return rest; };

/** The record with its brought parts' content as the item now stores them (after the write) */
export function sealRecord(item: Stored, rec: RecipeRecord): RecipeRecord {
  const sealed = clone(rec);
  // A part kept through an update keeps the content it was written with: it still reads as edited
  for (const [id, part] of Object.entries(sealed.parts.activities)) if (!part.hash) part.hash = contentHash(partContent(activitiesOf(item)[id]));
  for (const [id, part] of Object.entries(sealed.parts.effects)) if (!part.hash) part.hash = contentHash(partContent(effectsOf(item).find(e => e._id === id)));
  return sealed;
}
const edited = (item: Stored, rec: RecipeRecord, kind: "activity" | "effect", id: string) => {
  const now = kind === "activity" ? activitiesOf(item)[id] : effectsOf(item).find(e => e._id === id);
  const was = (kind === "activity" ? rec.parts.activities : rec.parts.effects)[id]?.hash;
  return !!now && !!was && contentHash(partContent(now)) !== was;
};

/**
 * The item's records when its parts are stored again somewhere else (an overlay's result written to the overlay, where
 * the server and other modules add to a new effect): a brought part unedited before is unedited as stored now
 */
export function resealedRecords(before: Stored, after: Stored): Record<string, RecipeRecord> {
  const records = clone(recipeRecords(before));
  for (const rec of Object.values(records)) {
    for (const [id, part] of Object.entries(rec.parts?.activities ?? {})) if (activitiesOf(after)[id] && !edited(before, rec, "activity", id)) part.hash = contentHash(partContent(activitiesOf(after)[id]));
    for (const [id, part] of Object.entries(rec.parts?.effects ?? {})) {
      const now = effectsOf(after).find(e => e._id === id);
      if (now && !edited(before, rec, "effect", id)) part.hash = contentHash(partContent(now));
    }
  }
  return records;
}

/** Why a recipe can't be offered for an item of this type, attached here ("": it can) */
export function recipeMismatch(recipe: Stored, itemType: string, where: AttachKind): "" | "notRecipe" | "itemType" | "attach" {
  const flag = recipeFlag(recipe);
  if (!flag) return "notRecipe";
  if (flag.itemTypes && !flag.itemTypes.includes(itemType)) return "itemType";
  return flag.attach === where ? "" : "attach";
}

/** A free attachment id: the recipe's id, numbered when it is attached again */
export function attachmentId(item: Stored, recipeId: string): string {
  const taken = recipeRecords(item);
  // It is a key among the item's flags and settings: no dots
  const id = recipeId.replace(/\./g, "-");
  if (!(id in taken)) return id;
  for (let n = 2; ; n++) if (!(`${id}-${n}` in taken)) return `${id}-${n}`;
}

/** The field changes a recipe would make to the item as it is (one already holding the value is left out) */
export function pendingChanges(item: Stored, recipe: Stored): { key: string, was: unknown, set: unknown }[] {
  return (recipeFlag(recipe)?.changes ?? []).map(c => ({ key: c.key, was: getPath(item, c.key), set: c.value })).filter(c => !same(c.was, c.set));
}

const empty = (attachment: string): RecipeWrites => ({ attachment, update: {}, replace: [], remove: [], createEffects: [], updateEffects: [], deleteEffects: [], kept: [] });

/** A rule of the recipe as the attachment's: its id under the attachment's, reading the attachment's settings */
const attachedRule = (rule: Stored, attachment: string, ruleIds: string[]): Stored => {
  let text = JSON.stringify(rule);
  // What it reads of another of the recipe's rules' choices follows that rule's new id
  for (const id of ruleIds) text = text.split(`@choices.${id}"`).join(`@choices.${attachment}.${id}"`);
  return { ...(JSON.parse(text) as Stored), id: `${attachment}.${String(rule.id)}`, settings: attachment };
};

/**
 * What attaching writes
 * @param item the item as stored
 * @param recipe the recipe item as stored
 * @param choices the review's: host, slots, approved changes, settings
 * @param newId makes a document id (16 characters)
 * @param source the recipe's uuid, for its record
 * @param attachment the attachment's id (an update keeps the one it has)
 * @param keep an update's: the item's parts that stand for the recipe's (ones it brought before and the creator edited), by the recipe's part id
 */
export function planAttach(item: Stored, recipe: Stored, choices: AttachChoices, newId: () => string, source?: string, attachment?: string, keep: Record<string, BroughtPart & { id: string }> = {}): RecipeWrites {
  const flag = recipeFlag(recipe);
  if (!flag) throw new Error("not a recipe");
  const id = attachment ?? attachmentId(item, flag.id);
  const writes = empty(id);
  const fields = recipeFields(recipe);
  const hostId = flag.attach === "item" ? "" : choices.host ?? "";
  if (flag.attach !== "item" && !hostId) throw new Error("no host");

  // The recipe's parts: one a slot brings is made only when the slot says so (else the slot's part of the item stands for it); the rest are always made
  const ids = new Map<string, string>();
  const made = new Set<string>();
  const slotValues: Record<string, string> = {};
  for (const [kind, parts] of [["activity", Object.keys(activitiesOf(recipe))], ["effect", effectsOf(recipe).map(e => String(e._id))]] as const) {
    for (const part of parts) {
      const bringers = fields.filter(f => f.type === kind && f.bring === part);
      const chosen = bringers.map(f => choices.slots[f.key]).find(v => v && v !== BRING);
      if (bringers.length && chosen) { ids.set(part, chosen); continue; }
      if (keep[part]) { ids.set(part, keep[part].id); continue; }
      ids.set(part, newId());
      made.add(part);
    }
  }
  for (const field of fields.filter(isSlot)) {
    const chosen = choices.slots[field.key];
    const value = chosen === BRING || (!chosen && field.bring) ? ids.get(field.bring ?? "") : chosen;
    if (!value) throw new Error(`slot ${field.key} is not filled`);
    slotValues[field.key] = value;
  }
  // Ids of the recipe's parts, wherever its brought parts and rules name them, become the item's
  const remap = <T>(value: T): T => {
    let text = JSON.stringify(value);
    for (const [from, to] of ids) text = text.split(from).join(to);
    return JSON.parse(text) as T;
  };
  const ruleIds = [midi(recipe).entries, ...Object.values(activitiesOf(recipe)).map(a => midi(record(a)).entries), ...effectsOf(recipe).map(e => midi(e).entries)]
    .flatMap(entriesOf).map(e => String(e.id));
  // A part the recipe names through a slot (or its host) is named itself in the attachment's rules: "@config.<slot>" where a
  // rule gives a part, config.<slot> in a condition
  const named: Record<string, string> = { ...slotValues, ...(hostId ? { host: hostId } : {}) };
  const withParts = <T>(value: T): T => {
    let text = JSON.stringify(value);
    for (const [key, part] of Object.entries(named)) {
      text = text.split(`"@config.${key}"`).join(JSON.stringify(part));
      text = text.replace(new RegExp(`(?<![\\w.@])config\\.${key}(?![\\w])`, "g"), `'${part}'`);
    }
    return JSON.parse(text) as T;
  };
  const rules = (value: unknown) => entriesOf(value).map(rule => withParts(remap(attachedRule(rule, id, ruleIds))));
  const rec: RecipeRecord = { recipe: flag.id, version: flag.version, ...(source ? { source } : {}), ...(typeof recipe.name === "string" ? { name: recipe.name } : {}),
    ...(hostId ? { host: { kind: flag.attach, id: hostId } } : {}), rules: [], parts: { activities: {}, effects: {} }, changes: [], settings: [], ...(Object.keys(slotValues).length ? { slots: slotValues } : {}) };

  // Rules for parts the item already has are added to those parts' own
  const itemRules = entriesOf(midi(item).entries);
  const activityRules = new Map<string, Stored[]>();
  const effectRules = new Map<string, Stored[]>();
  const give = (kind: AttachKind, homeId: string, given: Stored[]) => {
    if (!given.length) return;
    rec.rules.push(...given.map(rule => ruleKey(kind, homeId, String(rule.id))));
    if (kind === "item") itemRules.push(...given);
    else {
      const map = kind === "activity" ? activityRules : effectRules;
      const had = kind === "activity" ? midi(record(activitiesOf(item)[homeId])).entries : midi(effectsOf(item).find(e => e._id === homeId) ?? {}).entries;
      map.set(homeId, [...(map.get(homeId) ?? entriesOf(had)), ...given]);
    }
  };
  give(flag.attach, hostId, rules(midi(recipe).entries));

  for (const [key, raw] of Object.entries(activitiesOf(recipe))) {
    const to = ids.get(key)!;
    const given = rules(midi(record(raw)).entries);
    if (keep[key]) rec.parts.activities[to] = { from: key, hash: keep[key].hash };
    if (!made.has(key)) { give("activity", to, given); continue; }
    const data = remap(record(raw));
    writes.update[`system.activities.${to}`] = { ...data, _id: to, flags: { ...record(data.flags), [MIDI]: { ...midi(data), entries: given } } };
    writes.replace.push(`system.activities.${to}`);
    rec.parts.activities[to] = { from: key, hash: "" };
    rec.rules.push(...given.map(rule => ruleKey("activity", to, String(rule.id))));
  }
  for (const effect of effectsOf(recipe)) {
    const to = ids.get(String(effect._id))!;
    const given = rules(midi(effect).entries);
    if (keep[String(effect._id)]) rec.parts.effects[to] = { from: String(effect._id), hash: keep[String(effect._id)].hash };
    if (!made.has(String(effect._id))) { give("effect", to, given); continue; }
    const data = remap(effect);
    data._id = to;
    data.flags = { ...record(data.flags), [MIDI]: { ...midi(data), entries: given } };
    writes.createEffects.push(data);
    rec.parts.effects[to] = { from: String(effect._id), hash: "" };
    rec.rules.push(...given.map(rule => ruleKey("effect", to, String(rule.id))));
  }
  if (rec.rules.some(key => key.startsWith("item:"))) writes.update[`flags.${MIDI}.entries`] = itemRules;
  for (const [homeId, given] of activityRules) writes.update[`system.activities.${homeId}.flags.${MIDI}.entries`] = given;
  for (const [homeId, given] of effectRules) writes.updateEffects.push({ _id: homeId, [`flags.${MIDI}.entries`]: given });

  // Its options, as settings in the attachment's scope (a slot is not one: its part is named in the rules)
  const options = fields.filter(field => !isSlot(field));
  const spec = list(midi(item).configSpec).filter(f => f.scope !== id);
  for (const field of options) {
    spec.push({ ...field, scope: id });
    rec.settings.push(field.key);
  }
  if (options.length || spec.length !== list(midi(item).configSpec).length) writes.update[`flags.${MIDI}.configSpec`] = spec;
  const values: Stored = Object.fromEntries(Object.entries(clone(choices.settings ?? {})).filter(([key]) => options.some(field => field.key === key)));
  if (Object.keys(values).length) { writes.update[`flags.${MIDI}.config.${id}`] = values; writes.replace.push(`flags.${MIDI}.config.${id}`); }

  for (const change of pendingChanges(item, recipe)) {
    if (!choices.changes.includes(change.key)) { (rec.declined ??= []).push(change.key); continue; }
    writes.update[change.key] = change.set;
    rec.changes.push({ key: change.key, was: change.was ?? null, set: change.set });
  }
  writes.record = rec;
  writes.update[`flags.${MIDI}.recipes.${id}`] = rec;
  writes.replace.push(`flags.${MIDI}.recipes.${id}`);
  return writes;
}

/** The item's rules without an attachment's: the homes that change, as attach writes them */
function withoutRules(item: Stored, rec: RecipeRecord, writes: RecipeWrites, gone: { activities: Set<string>, effects: Set<string> }) {
  const mine = new Set(rec.rules);
  const rest = (home: AttachKind, homeId: string, value: unknown) => {
    const had = entriesOf(value);
    const kept = had.filter(rule => !mine.has(ruleKey(home, homeId, String(rule.id))));
    return kept.length === had.length ? undefined : kept;
  };
  const own = rest("item", "", midi(item).entries);
  if (own) writes.update[`flags.${MIDI}.entries`] = own;
  for (const [key, raw] of Object.entries(activitiesOf(item))) {
    if (gone.activities.has(key)) continue;
    const kept = rest("activity", key, midi(record(raw)).entries);
    if (kept) writes.update[`system.activities.${key}.flags.${MIDI}.entries`] = kept;
  }
  for (const effect of effectsOf(item)) {
    const key = String(effect._id);
    if (gone.effects.has(key)) continue;
    const kept = rest("effect", key, midi(effect).entries);
    if (kept) writes.updateEffects.push({ _id: key, [`flags.${MIDI}.entries`]: kept });
  }
}

/**
 * What detaching writes: its rules, the parts it brought, its settings and record go; each field it set that still
 * holds that value goes back to what it was. A brought part the creator edited is kept unless `removeEdited`.
 */
export function planDetach(item: Stored, attachment: string, { removeEdited = false, keepChanges = false, keepParts = [] }: { removeEdited?: boolean, keepChanges?: boolean, keepParts?: string[] } = {}): RecipeWrites {
  const rec = recipeRecords(item)[attachment];
  const writes = empty(attachment);
  if (!rec) return writes;
  const gone = { activities: new Set<string>(), effects: new Set<string>() };
  for (const [kind, parts] of [["activity", rec.parts?.activities ?? {}], ["effect", rec.parts?.effects ?? {}]] as const) {
    for (const id of Object.keys(parts)) {
      const part = kind === "activity" ? record(activitiesOf(item)[id]) : effectsOf(item).find(e => e._id === id);
      if (!part || !Object.keys(part).length) continue;
      if (keepParts.includes(id) || (!removeEdited && edited(item, rec, kind, id))) { writes.kept.push({ kind, id, name: String(part.name ?? id) }); continue; }
      if (kind === "activity") { gone.activities.add(id); writes.remove.push(`system.activities.${id}`); }
      else { gone.effects.add(id); writes.deleteEffects.push(id); }
    }
  }
  withoutRules(item, rec, writes, gone);
  const spec = list(midi(item).configSpec);
  const rest = spec.filter(f => f.scope !== attachment);
  if (rest.length !== spec.length) writes.update[`flags.${MIDI}.configSpec`] = rest;
  if (attachment in record(midi(item).config)) writes.remove.push(`flags.${MIDI}.config.${attachment}`);
  // Back to what it was; a field that had no value is cleared (it takes its default again)
  if (!keepChanges) for (const change of rec.changes ?? []) {
    if (!same(getPath(item, change.key), change.set)) continue;
    if (change.was === null || change.was === undefined) writes.remove.push(change.key);
    else writes.update[change.key] = change.was;
  }
  writes.remove.push(`flags.${MIDI}.recipes.${attachment}`);
  return writes;
}

/** The item as stored with writes applied (what an update plans against, and what the tests read) */
export function applyWrites(item: Stored, writes: RecipeWrites): Stored {
  const next = clone(item);
  const set = (path: string, value: unknown, remove = false) => {
    const keys = path.split(".");
    let at = next;
    for (const key of keys.slice(0, -1)) at = (at[key] && typeof at[key] === "object" ? at[key] : at[key] = {}) as Stored;
    if (remove) delete at[keys.at(-1)!]; else at[keys.at(-1)!] = clone(value);
  };
  for (const [path, value] of Object.entries(writes.update)) set(path, value);
  for (const path of writes.remove) set(path, undefined, true);
  let effects = effectsOf(next).filter(e => !writes.deleteEffects.includes(String(e._id)));
  for (const change of writes.updateEffects) {
    const effect = effects.find(e => e._id === change._id);
    if (!effect) continue;
    const holder = { effect } as Stored;
    for (const [path, value] of Object.entries(change)) if (path !== "_id") { const keys = `effect.${path}`.split("."); let at = holder; for (const key of keys.slice(0, -1)) at = (at[key] && typeof at[key] === "object" ? at[key] : at[key] = {}) as Stored; at[keys.at(-1)!] = clone(value); }
  }
  effects = [...effects, ...clone(writes.createEffects)];
  next.effects = effects;
  return next;
}

/** Whether the recipe's version differs from the one attached */
export const updateDue = (rec: RecipeRecord, recipe: Stored | undefined): boolean => !!recipe && recipeFlag(recipe)?.version !== rec.version;

/** The choices an update keeps: the attachment's host, slots and settings as they are, the changes it had made */
export function keptChoices(item: Stored, attachment: string, recipe: Stored): { choices: AttachChoices, missing: string[], newChanges: string[] } {
  const rec = recipeRecords(item)[attachment];
  const values = record(record(midi(item).config)[attachment]);
  const slots: Record<string, string> = {};
  const settings: Stored = {};
  const missing: string[] = [];
  const exists = (kind: string | undefined, id: unknown) => typeof id === "string" && (kind === "activity" ? id in activitiesOf(item) : effectsOf(item).some(e => e._id === id));
  for (const field of recipeFields(recipe)) {
    // A slot's part is the record's (an attachment made before parts were written into its rules kept it as a setting)
    const value = isSlot(field) ? rec?.slots?.[field.key] ?? values[field.key] : values[field.key];
    if (!isSlot(field)) { if (value !== undefined) settings[field.key] = value; continue; }
    // A slot filled by a part the recipe brought is brought again; one whose part is gone, or that is new, is asked
    const brought = typeof value === "string" && value in (field.type === "activity" ? rec?.parts?.activities ?? {} : rec?.parts?.effects ?? {});
    if (brought && field.bring) slots[field.key] = BRING;
    else if (exists(field.type, value)) slots[field.key] = value as string;
    else if (field.bring) slots[field.key] = BRING;
    else missing.push(field.key);
  }
  const had = (rec?.changes ?? []).map(change => change.key);
  // Asked about: changes that would change something and that were neither made nor declined before
  const newChanges = pendingChanges(item, recipe).map(c => c.key).filter(key => !had.includes(key) && !rec?.declined?.includes(key));
  return { choices: { host: rec?.host?.id, slots, changes: had, settings }, missing, newChanges };
}

/**
 * What updating to the recipe's current version writes: the attachment's rules and unedited brought parts replaced,
 * its settings, slots and host kept, an edited brought part kept as it is.
 * @param choices the kept choices (keptChoices), with any new slot filled and new changes approved
 * @param keepParts parts it brought that stay whatever their state (a new choice of parts that still names them)
 */
export function planUpdate(item: Stored, attachment: string, recipe: Stored, choices: AttachChoices, newId: () => string, source?: string, keepParts: string[] = []): RecipeWrites {
  const rec = recipeRecords(item)[attachment];
  if (!rec) throw new Error("not attached");
  // Fields the old version set stay as they are (the new version's changes are asked about against them)
  const off = planDetach(item, attachment, { keepChanges: true, keepParts });
  const bare = applyWrites(item, off);
  // A brought part the creator edited stays and stands for the new version's
  const keep: Record<string, BroughtPart & { id: string }> = {};
  for (const part of off.kept) { const had = (part.kind === "activity" ? rec.parts.activities : rec.parts.effects)[part.id]; if (had) keep[had.from] = { ...had, id: part.id }; }
  const on = planAttach(bare, recipe, choices, newId, source, attachment, keep);
  // What the old version had set and the new one still sets was set by the recipe: its first "was" stands
  for (const change of rec.changes ?? []) {
    const now = on.record!.changes.find(c => c.key === change.key);
    if (now) now.was = change.was;
    else if ((recipeFlag(recipe)?.changes ?? []).some(c => c.key === change.key && same(c.value, change.set))) on.record!.changes.push(change);
  }
  const writes = empty(attachment);
  writes.kept = off.kept;
  writes.update = { ...off.update, ...on.update };
  writes.replace = on.replace;
  // A path the detach removes and the attach writes again is only written
  writes.remove = off.remove.filter(path => !Object.keys(on.update).some(key => key === path || key.startsWith(`${path}.`)));
  writes.createEffects = on.createEffects;
  writes.deleteEffects = off.deleteEffects;
  const changed = new Map<string, Stored>();
  for (const change of [...off.updateEffects, ...on.updateEffects]) changed.set(String(change._id), change);
  writes.updateEffects = [...changed.values()].filter(change => !off.deleteEffects.includes(String(change._id)));
  writes.record = on.record;
  return writes;
}

/**
 * The choices for an attachment whose parts are chosen again: a part it brought that is picked as it stands stays
 * (the recipe's own, kept), any other pick is the item's part
 * @param slots the new pick for each slot: a part's id, or BRING for a new one of the recipe's own
 */
export function rechosen(item: Stored, attachment: string, recipe: Stored, slots: Record<string, string>): { choices: AttachChoices, keepParts: string[] } {
  const rec = recipeRecords(item)[attachment];
  const choices = keptChoices(item, attachment, recipe).choices;
  const brought = new Set([...Object.keys(rec?.parts?.activities ?? {}), ...Object.keys(rec?.parts?.effects ?? {})]);
  const keepParts: string[] = [];
  choices.slots = {};
  for (const [key, picked] of Object.entries(slots)) {
    if (brought.has(picked)) { keepParts.push(picked); choices.slots[key] = BRING; }
    else choices.slots[key] = picked;
  }
  return { choices, keepParts };
}

/** "Make this mine": the record goes and nothing else; the rules and parts are the item's own */
export function planMakeMine(item: Stored, attachment: string): RecipeWrites {
  const writes = empty(attachment);
  if (attachment in recipeRecords(item)) writes.remove.push(`flags.${MIDI}.recipes.${attachment}`);
  return writes;
}

/** The attachment a rule belongs to, by the item's records ("": none) */
export function attachmentOfRule(item: Stored, home: AttachKind, homeId: string, ruleId: string): string {
  const key = ruleKey(home, homeId, ruleId);
  return Object.entries(recipeRecords(item)).find(([, rec]) => rec.rules?.includes(key))?.[0] ?? "";
}

/* Sources: the world's own recipe items ("world"), a compendium the GM marked ("world:<pack>"), a module's (its id) */

export interface SourceChoice { priority?: number, off?: boolean }
/** A source's priority when the GM set none: what its module declared, else by its kind (the world's own first) */
export function defaultSourcePriority(source: string, declared?: number): number {
  return typeof declared === "number" && Number.isFinite(declared) ? declared : source === "world" ? 400 : source.startsWith("world:") ? 300 : 200;
}
/**
 * Of the recipes found, those offered: none from a source switched off, and of several with one id the one from the
 * source of highest priority (of equal sources, the one found first)
 */
export function offeredRecipes<T extends { id: string, source: string }>(found: readonly T[], choices: Record<string, SourceChoice>, declared: Record<string, number> = {}): T[] {
  const priority = (source: string) => { const set = choices[source]?.priority; return typeof set === "number" && Number.isFinite(set) ? set : defaultSourcePriority(source, declared[source]); };
  const best = new Map<string, T>();
  for (const recipe of found) {
    if (choices[recipe.source]?.off) continue;
    const had = best.get(recipe.id);
    if (!had || priority(recipe.source) > priority(had.source)) best.set(recipe.id, recipe);
  }
  return found.filter(recipe => best.get(recipe.id) === recipe);
}
