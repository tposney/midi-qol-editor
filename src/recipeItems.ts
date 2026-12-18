import { MODULE_ID, canEditEntries, configOptions, configSchema, entrySentence, mountEntries, overlayBase, workingItem } from "./midi.js";
import { overlayResult, saveOverlayResult } from "./entryEditorOverlay.js";
import type { ConfigField, Entry, EntryHome, FieldOption } from "./midi.js";
import { BRING, type AttachChoices, type RecipeField, type RecipeFlag, type RecipeRecord, type RecipeWrites, keptChoices, pendingChanges, planAttach, planDetach,
  planMakeMine, planUpdate, rechosen, recipeFields, recipeFlag, recipeRecords, sealRecord, defaultSourcePriority, offeredRecipes, type SourceChoice } from "./recipes.js";

/*
 * Recipes on real items (docs/RecipeAttach-2026-12-16.md; what is written is planned in recipes.ts): the library (the
 * world's recipe items and the compendiums marked as holding recipes), the attach review, and attach, update, detach
 * and "make this mine" written to the item.
 */

const EDITOR_ID = "midi-qol-editor";
export const RECIPE_PACKS_SETTING = "recipePacks";
export const RECIPE_SOURCES_SETTING = "recipeSources";
type Stored = Record<string, unknown>;
const say = (key: string, data: Record<string, string> = {}) => game.i18n?.format(`midi-qol-editor.Recipes.${key}`, data) ?? key;
const stored = (item: Item.Implementation) => item.toObject() as unknown as Stored;
/** One of the item's midi flags the editor keeps (midi's declarations don't name them) */
const midiFlag = (item: Item.Implementation, key: string): unknown => (item.flags as unknown as Record<string, Record<string, unknown> | undefined>)[MODULE_ID]?.[key];
const escape = (text: unknown) => foundry.utils.escapeHTML(String(text ?? ""));

export interface LibraryRecipe { uuid: string, name: string, flag: RecipeFlag, fields: RecipeField[], source: string, sourceLabel: string, folder: string }
export interface RecipeSourceRow { id: string, label: string, kind: "world" | "pack" | "module", priority: number, fallback: number, on: boolean, count: number, pack?: string }

const markedPacks = (): string[] => {
  const value = game.settings.get(EDITOR_ID, RECIPE_PACKS_SETTING) as unknown;
  return Array.isArray(value) ? value.filter((id): id is string => typeof id === "string") : [];
};
const sourceChoices = (): Record<string, SourceChoice> => (game.settings.get(EDITOR_ID, RECIPE_SOURCES_SETTING) ?? {}) as Record<string, SourceChoice>;
/** A module's pack marked in its manifest: `flags: { "midi-qol": { recipes: true } }`, or `{ priority }` for its source's */
const manifestMark = (pack: CompendiumCollection.Any) => (pack.metadata as { flags?: Record<string, { recipes?: unknown }> }).flags?.[MODULE_ID]?.recipes;
const manifestMarked = (pack: CompendiumCollection.Any) => manifestMark(pack) === true || (typeof manifestMark(pack) === "object" && manifestMark(pack) !== null);
/** Whose a recipe compendium's recipes are: its module's (by manifest), else the GM's (`world:<pack>`) */
const packSource = (pack: CompendiumCollection.Any) => manifestMarked(pack) ? String((pack.metadata as { packageName?: string }).packageName ?? MODULE_ID) : `world:${pack.collection}`;
const recipePacks = () => { const marked = new Set(markedPacks()); return [...(game.packs ?? [])].filter(pack => pack.documentName === "Item" && (manifestMarked(pack) || marked.has(pack.collection))); };
/** The priorities modules declared for their recipes (the highest of a module's packs) */
function declaredPriorities(): Record<string, number> {
  const declared: Record<string, number> = {};
  for (const pack of recipePacks()) {
    const priority = (manifestMark(pack) as { priority?: unknown } | undefined)?.priority;
    if (typeof priority === "number") declared[packSource(pack)] = Math.max(priority, declared[packSource(pack)] ?? -Infinity);
  }
  return declared;
}
const sourceLabel = (id: string) => id === "world" ? say("Sources.World") : id.startsWith("world:") ? (game.packs?.get(id.slice(6))?.metadata.label ?? id) : (game.modules?.get(id)?.title ?? id);

/** Everything found is read once and kept until a recipe, a recipe compendium or the sources change */
let found: Promise<LibraryRecipe[]> | undefined;
const forget = () => { found = undefined; };

/** The settings for the compendiums the GM marks and for the sources' switches and priorities, and the mark in a compendium's right-click menu */
export function registerRecipeLibrary(): void {
  game.settings.register(EDITOR_ID, RECIPE_PACKS_SETTING, { scope: "world", config: false, type: Array, default: [], onChange: forget });
  game.settings.register(EDITOR_ID, RECIPE_SOURCES_SETTING, { scope: "world", config: false, type: Object, default: {}, onChange: forget });
  const changed = (item: unknown) => { if (item instanceof Item && (midiFlag(item as Item.Implementation, "recipe") || (item.pack && recipePacks().some(pack => pack.collection === item.pack)))) forget(); };
  for (const hook of ["createItem", "updateItem", "deleteItem"] as const) Hooks.on(hook, changed);
  Hooks.on("getCompendiumContextOptions", (_app: unknown, options: ContextMenu.Entry<HTMLElement>[]) => {
    const packOf = (li: HTMLElement) => game.packs?.get(li.dataset.pack ?? "");
    const markable = (li: HTMLElement) => { const pack = packOf(li); return !!game.user?.isGM && pack?.documentName === "Item" && !manifestMarked(pack); };
    const set = (li: HTMLElement, on: boolean) => {
      const id = packOf(li)?.collection;
      if (!id) return;
      const rest = markedPacks().filter(p => p !== id);
      void game.settings.set(EDITOR_ID, RECIPE_PACKS_SETTING, on ? [...rest, id] : rest);
    };
    options.push({
      label: "midi-qol-editor.Recipes.MarkPack", icon: "fa-solid fa-book-open",
      visible: li => markable(li) && !markedPacks().includes(packOf(li)!.collection),
      onClick: (_event, li) => set(li, true)
    }, {
      label: "midi-qol-editor.Recipes.UnmarkPack", icon: "fa-solid fa-book-open",
      visible: li => markable(li) && markedPacks().includes(packOf(li)!.collection),
      onClick: (_event, li) => set(li, false)
    });
  });
}

/** A folder's path within its collection ("A / B") */
const folderPath = (folder: Folder.Implementation | null | undefined): string => {
  const names: string[] = [];
  for (let at = folder; at; at = at.folder) names.unshift(at.name);
  return names.join(" / ");
};

/** Every recipe the user can see, from every source: the world's recipe items, then the recipe compendiums' (by their index) */
async function foundRecipes(): Promise<LibraryRecipe[]> {
  const list: LibraryRecipe[] = [];
  const add = (uuid: string, name: string, data: Stored, source: string, folder: string) => {
    const flag = recipeFlag(data);
    if (flag) list.push({ uuid, name, flag, fields: recipeFields(data), source, sourceLabel: sourceLabel(source), folder });
  };
  for (const item of game.items ?? []) if (midiFlag(item, "recipe") && game.user && item.testUserPermission(game.user, "OBSERVER")) add(item.uuid, item.name, stored(item), "world", folderPath(item.folder));
  for (const pack of recipePacks()) {
    if (!pack.visible) continue;
    const index = await pack.getIndex({ fields: [`flags.${MODULE_ID}.recipe`, `flags.${MODULE_ID}.configSpec`, "folder"] } as never);
    for (const entry of index) {
      const folder = (pack.folders as unknown as { get(id: string): Folder.Implementation | undefined }).get(String((entry as { folder?: string | null }).folder ?? ""));
      add(String((entry as { uuid?: string }).uuid ?? `Compendium.${pack.collection}.Item.${String(entry._id)}`), String(entry.name ?? ""), entry as unknown as Stored, packSource(pack), folderPath(folder));
    }
  }
  return list;
}

/**
 * The recipes offered: none from a source switched off, and of several with one id the one from the source of
 * highest priority; by source, folder and name
 */
export async function libraryRecipes(): Promise<LibraryRecipe[]> {
  const all = await (found ??= foundRecipes());
  const offered = offeredRecipes(all.map(recipe => ({ id: recipe.flag.id, source: recipe.source, recipe })), sourceChoices(), declaredPriorities()).map(entry => entry.recipe);
  return offered.sort((a, b) => a.sourceLabel.localeCompare(b.sourceLabel) || a.folder.localeCompare(b.folder) || a.name.localeCompare(b.name));
}

/** Every source of recipes with its switch and priority, highest priority first */
export async function recipeSources(): Promise<RecipeSourceRow[]> {
  const all = await (found ??= foundRecipes());
  const choices = sourceChoices();
  const declared = declaredPriorities();
  const ids = new Map<string, string | undefined>([["world", undefined]]);
  for (const pack of recipePacks()) ids.set(packSource(pack), packSource(pack).startsWith("world:") ? pack.collection : undefined);
  return [...ids].map(([id, pack]): RecipeSourceRow => {
    const fallback = defaultSourcePriority(id, declared[id]);
    const set = choices[id]?.priority;
    return { id, label: sourceLabel(id), kind: id === "world" ? "world" : pack ? "pack" : "module", priority: typeof set === "number" && Number.isFinite(set) ? set : fallback, fallback,
      on: !choices[id]?.off, count: all.filter(recipe => recipe.source === id).length, ...(pack ? { pack } : {}) };
  }).sort((a, b) => b.priority - a.priority || a.label.localeCompare(b.label));
}

/** The sources' switches and priorities stored (one left on at its own priority is not stored), and the compendiums the GM marks */
export async function setRecipeSources(rows: { id: string, priority?: number | string, on?: boolean }[], packs?: string[]): Promise<void> {
  const declared = declaredPriorities();
  const choices: Record<string, SourceChoice> = { ...sourceChoices() };
  for (const row of rows) {
    const choice: SourceChoice = {};
    const priority = row.priority === "" || row.priority === undefined ? NaN : Number(row.priority);
    if (Number.isFinite(priority) && priority !== defaultSourcePriority(row.id, declared[row.id])) choice.priority = priority;
    if (row.on === false) choice.off = true;
    if (Object.keys(choice).length) choices[row.id] = choice;
    else delete choices[row.id];
  }
  if (JSON.stringify(choices) !== JSON.stringify(sourceChoices())) await game.settings.set(EDITOR_ID, RECIPE_SOURCES_SETTING, choices);
  if (packs && JSON.stringify(packs) !== JSON.stringify(markedPacks())) await game.settings.set(EDITOR_ID, RECIPE_PACKS_SETTING, packs);
  forget();
}

/** The GM's sources window: each source on or off and its priority, a world compendium added or dropped */
export async function recipeSourcesDialog(): Promise<void> {
  if (!game.user?.isGM) return;
  const rows = await recipeSources();
  const marked = markedPacks();
  const addable = [...(game.packs ?? [])].filter(pack => pack.documentName === "Item" && !manifestMarked(pack) && !marked.includes(pack.collection));
  const line = (row: RecipeSourceRow) => `<tr data-source="${escape(row.id)}"><td><input type="checkbox" name="on.${escape(row.id)}" ${row.on ? "checked" : ""}></td><td>${escape(row.label)}</td>
    <td>${escape(say(`Sources.Kind.${row.kind}`))}</td><td>${row.count}</td><td><input type="number" name="priority.${escape(row.id)}" value="${row.priority}" placeholder="${row.fallback}" step="1"></td>
    <td>${row.pack ? `<label class="checkbox"><input type="checkbox" name="drop.${escape(row.pack)}"> ${escape(say("Sources.Drop"))}</label>` : ""}</td></tr>`;
  const answer = await foundry.applications.api.DialogV2.prompt({
    window: { title: say("Sources.Title"), icon: "fa-solid fa-book-open" }, position: { width: 680 }, classes: ["midi-qol-recipe-review"],
    content: `<p class="hint">${escape(say("Sources.Hint"))}</p>
      <table class="midi-qol-recipe-status"><thead><tr><th>${escape(say("Sources.On"))}</th><th>${escape(say("Sources.Source"))}</th><th>${escape(say("Sources.KindHead"))}</th><th>${escape(say("Sources.Count"))}</th><th>${escape(say("Sources.Priority"))}</th><th></th></tr></thead>
      <tbody>${rows.map(line).join("")}</tbody></table>
      <div class="form-group"><label>${escape(say("Sources.Add"))}</label><div class="form-fields"><select name="add"><option value=""></option>${addable.map(pack => `<option value="${escape(pack.collection)}">${escape(pack.metadata.label)}</option>`).join("")}</select></div>
      <p class="hint">${escape(say("Sources.AddHint"))}</p></div>`,
    ok: { label: game.i18n?.localize("Save") ?? "Save", callback: (_event: Event, button: HTMLButtonElement) => {
      const form = button.form!;
      const input = (name: string) => form.elements.namedItem(name) as HTMLInputElement | null;
      const add = (form.elements.namedItem("add") as HTMLSelectElement | null)?.value ?? "";
      return { rows: rows.map(row => ({ id: row.id, on: !!input(`on.${row.id}`)?.checked, priority: input(`priority.${row.id}`)?.value ?? "" })),
        packs: [...marked.filter(pack => !input(`drop.${pack}`)?.checked), ...(add ? [add] : [])] };
    } },
    rejectClose: false
  }).catch(() => undefined) as { rows: { id: string, on: boolean, priority: string }[], packs: string[] } | undefined;
  if (answer) await setRecipeSources(answer.rows, answer.packs);
}

const partField = (field: RecipeField): ConfigField => ({ key: field.key, label: String(field.label ?? field.key), type: field.type === "effect" ? "effect" : "activity", ...(field.filter ? { filter: field.filter } : {}) });
/** The item's activities or effects a slot can be filled with */
export const slotCandidates = (item: Item.Implementation, field: RecipeField): FieldOption[] => configOptions(partField(field), item);
/** The activities or effects a recipe can be attached to (attach: activity / effect) */
export const hostCandidates = (item: Item.Implementation, flag: RecipeFlag): FieldOption[] =>
  flag.attach === "item" ? [] : configOptions({ key: "host", label: "", type: flag.attach, ...(flag.host ? { filter: flag.host } : {}) }, item);

/** Why a recipe can't be attached to the item as it is ("": it can) */
export function recipeBlocked(item: Item.Implementation, recipe: LibraryRecipe): string {
  if (recipe.flag.itemTypes && !recipe.flag.itemTypes.includes(item.type)) return say("Reason.itemType", { types: recipe.flag.itemTypes.join(", ") });
  if (recipe.flag.attach !== "item" && !hostCandidates(item, recipe.flag).length) return say(`Reason.host.${recipe.flag.attach}`);
  const lacking = recipe.fields.filter(f => (f.type === "activity" || f.type === "effect") && !f.bring && !slotCandidates(item, f).length);
  return lacking.length ? say("Reason.needs", { what: lacking.map(f => String(f.label ?? f.key)).join(", ") }) : "";
}

/** A recipe as stored: the library's of that id when it offers one (a source of higher priority stands over the one attached from), else the one named */
async function recipeData(uuid: string | undefined, id?: string): Promise<Stored | undefined> {
  const offered = id ? (await libraryRecipes()).find(recipe => recipe.flag.id === id)?.uuid : undefined;
  const doc = offered || uuid ? await fromUuid((offered ?? uuid)!).catch(() => null) : null;
  return doc instanceof Item && midiFlag(doc as Item.Implementation, "recipe") ? stored(doc as Item.Implementation) : undefined;
}

/** The planned writes made on the item; an attachment's record sealed with its brought parts as stored */
async function write(item: Item.Implementation, writes: RecipeWrites): Promise<void> {
  // Effects first: a brought activity names the effects it applies
  if (writes.createEffects.length) await item.createEmbeddedDocuments("ActiveEffect", writes.createEffects as never, { keepId: true });
  const update: Stored = { ...writes.update };
  for (const path of writes.replace) update[path] = new foundry.data.operators.ForcedReplacement(update[path] as object);
  for (const path of writes.remove) update[path] = new foundry.data.operators.ForcedDeletion();
  if (Object.keys(update).length) await item.update(update);
  // Each effect by itself: an overlay's result is an item in memory, whose effects take their own writes
  for (const data of writes.updateEffects) await item.effects.get(String(data._id))?.update(data as never);
  for (const id of writes.deleteEffects) await item.effects.get(id)?.delete();
  if (writes.record) await item.update({ [`flags.${MODULE_ID}.recipes.${writes.attachment}`]: new foundry.data.operators.ForcedReplacement(sealRecord(stored(item), writes.record)) });
}

/** A recipe attached to the item with the review's choices; the attachment's id */
export async function attachRecipe(item: Item.Implementation, recipeUuid: string, choices: AttachChoices): Promise<string | undefined> {
  const recipe = await recipeData(recipeUuid);
  if (!recipe || !canEditEntries(item)) return undefined;
  const writes = planAttach(stored(item), recipe, choices, () => foundry.utils.randomID(), recipeUuid);
  await write(item, writes);
  return writes.attachment;
}

/** An attachment removed: its rules, parts, settings and record; the fields it set put back. Returns the edited parts it kept */
export async function detachRecipe(item: Item.Implementation, attachment: string, options: { removeEdited?: boolean } = {}): Promise<RecipeWrites["kept"] | undefined> {
  if (!canEditEntries(item) || !(attachment in recipeRecords(stored(item)))) return undefined;
  const writes = planDetach(stored(item), attachment, options);
  await write(item, writes);
  return writes.kept;
}

/** "Make this mine": the attachment's rules and parts become the item's own */
export async function makeRecipeMine(item: Item.Implementation, attachment: string): Promise<boolean> {
  if (!canEditEntries(item) || !(attachment in recipeRecords(stored(item)))) return false;
  await write(item, planMakeMine(stored(item), attachment));
  return true;
}

export interface RecipeStatus { attachment: string, name: string, version: string, latest?: string, found: boolean, due: boolean, record: RecipeRecord }
/** The item's attachments, each against the library's recipe */
export async function recipeStatus(item: Item.Implementation): Promise<RecipeStatus[]> {
  const rows: RecipeStatus[] = [];
  for (const [attachment, rec] of Object.entries(recipeRecords(stored(item)))) {
    const recipe = await recipeData(rec.source, rec.recipe);
    const latest = recipe ? recipeFlag(recipe)?.version : undefined;
    rows.push({ attachment, name: String(recipe?.name ?? rec.name ?? rec.recipe), version: rec.version, ...(latest ? { latest } : {}), found: !!recipe, due: !!latest && latest !== rec.version, record: rec });
  }
  return rows;
}

/**
 * An attachment updated to the library's version: its rules and unedited brought parts replaced, its settings, slots
 * and edited parts kept. What is new and needs an answer (a slot, a field change) is asked in the review unless
 * `ask` is false, when such an update is left alone.
 * @returns whether it was updated
 */
export async function updateRecipe(item: Item.Implementation, attachment: string, { ask = true }: { ask?: boolean } = {}): Promise<boolean> {
  const rec = recipeRecords(stored(item))[attachment];
  const recipe = await recipeData(rec?.source, rec?.recipe);
  const source = (await libraryRecipes()).find(r => r.flag.id === rec?.recipe)?.uuid ?? rec?.source;
  if (!rec || !recipe || !canEditEntries(item)) return false;
  const kept = keptChoices(stored(item), attachment, recipe);
  let choices: AttachChoices | undefined = kept.choices;
  if (kept.missing.length || kept.newChanges.length) choices = ask ? await reviewRecipe(item, source!, { update: attachment }) : undefined;
  if (!choices) return false;
  await write(item, planUpdate(stored(item), attachment, recipe, choices, () => foundry.utils.randomID(), source));
  return true;
}

/**
 * An attachment's parts chosen again (which of the item's activities or effects it uses): its rules are written again
 * naming the new ones; a part it brought that is still chosen stays as it is
 * @returns whether it was changed
 */
export async function rechooseRecipe(item: Item.Implementation, attachment: string): Promise<boolean> {
  const rec = recipeRecords(stored(item))[attachment];
  const recipe = await recipeData(rec?.source, rec?.recipe);
  const source = (await libraryRecipes()).find(r => r.flag.id === rec?.recipe)?.uuid ?? rec?.source;
  if (!rec || !recipe || !source || !canEditEntries(item)) return false;
  const picked = await reviewRecipe(item, source, { rechoose: attachment });
  if (!picked) return false;
  const { choices, keepParts } = rechosen(stored(item), attachment, recipe, picked.slots);
  // New field changes asked in the same review are approved there
  choices.changes = picked.changes;
  await write(item, planUpdate(stored(item), attachment, recipe, choices, () => foundry.utils.randomID(), source, keepParts));
  return true;
}

const homeOfKind = (kind: string): EntryHome => kind === "activity" || kind === "effect" ? kind : "item";

/**
 * The requirements review: what the recipe needs (its host, its slots), what it adds, what it changes on the item
 * (each approved or not) and its settings. Nothing is written here.
 * @param options.update an attachment being updated: only what is new is asked
 * @param options.host the activity or effect it is attached to, when that is already chosen
 * @returns the choices, or undefined when closed
 */
export async function reviewRecipe(item: Item.Implementation, recipeUuid: string, options: { update?: string, host?: string, rechoose?: string } = {}): Promise<AttachChoices | undefined> {
  const recipe = await recipeData(recipeUuid);
  const flag = recipe ? recipeFlag(recipe) : undefined;
  if (!recipe || !flag) return undefined;
  const itemData = stored(item);
  // An update asks only what is new; choosing its parts again asks for every part, as it stands
  const again = options.rechoose ? recipeRecords(itemData)[options.rechoose] : undefined;
  const kept = options.update ?? options.rechoose ? keptChoices(itemData, (options.update ?? options.rechoose)!, recipe) : undefined;
  const fields = recipeFields(recipe);
  const slots = fields.filter(f => f.type === "activity" || f.type === "effect").filter(f => !!again || !kept || kept.missing.includes(f.key));
  const asked = pendingChanges(itemData, recipe).filter(c => !kept || kept.newChanges.includes(c.key));
  const hosts = kept || flag.attach === "item" ? [] : hostCandidates(item, flag).filter(o => !options.host || o.value === options.host);
  const activities = Object.entries(((recipe.system as Stored | undefined)?.activities ?? {}) as Record<string, { name?: string, type?: string, flags?: Record<string, { entries?: Entry[] } | undefined> }>);
  const effects = ((recipe.effects ?? []) as { _id: string, name?: string, flags?: Record<string, { entries?: Entry[] }> }[]);
  const names = { activities: activities.map(([id, a]) => ({ id, name: a.name || a.type })), effects: effects.map(e => ({ id: e._id, name: e.name })) };
  const words = (entries: Entry[] | undefined, home: EntryHome) => (entries ?? []).map(entry =>
    entrySentence(entry, { home, ...names, parent: item }).lines.map(line => line.parts.map(part => part.text).join(" ")).join(" "));
  const brought = (id: string) => fields.some(f => f.bring === id);
  const show = (value: unknown) => value === undefined || value === null || value === "" ? say("Review.Empty") : typeof value === "object" ? JSON.stringify(value) : String(value);
  const content = await foundry.applications.handlebars.renderTemplate("modules/midi-qol-editor/templates/recipeReview.hbs", {
    update: !!kept,
    intro: say(again ? "Review.IntroRechoose" : kept ? "Review.IntroUpdate" : "Review.Intro", { recipe: String(recipe.name ?? flag.id), version: flag.version, item: item.name }),
    hosts: hosts.length ? { label: say(`Review.Host.${flag.attach}`), options: hosts } : undefined,
    slots: slots.map(f => {
      const candidates = slotCandidates(item, f);
      // First offered: the item's own part that fits; the recipe's own when the recipe says so (`default: "@bring"`: nothing of the item's is likelier)
      const own = f.bring ? [{ value: BRING, label: say("Review.Bring") }] : [];
      const fitting = candidates.map(o => ({ value: o.value, label: o.label }));
      const ordered = f.default === BRING ? [...own, ...fitting] : [...fitting, ...own];
      const now = again?.slots?.[f.key];
      const optionsOf = ordered.map(o => ({ ...o, selected: now ? o.value === now : o === ordered[0] }));
      return { key: f.key, label: String(f.label ?? f.key), hint: f.hint, options: optionsOf, blocked: optionsOf.length ? "" : say("Review.Lacks", { what: String(f.label ?? f.key) }) };
    }),
    rules: kept ? [] : [...words((recipe.flags as Record<string, { entries?: Entry[] }> | undefined)?.[MODULE_ID]?.entries, homeOfKind(flag.attach)),
      ...activities.flatMap(([, a]) => words(a.flags?.[MODULE_ID]?.entries, "activity")), ...effects.flatMap(e => words(e.flags?.[MODULE_ID]?.entries, "effect"))],
    parts: kept ? [] : [...activities.map(([id, a]) => say(brought(id) ? "Review.PartIfBrought" : "Review.Part.activity", { name: String(a.name || a.type) })),
      ...effects.map(e => say(brought(e._id) ? "Review.PartIfBrought" : "Review.Part.effect", { name: String(e.name ?? "") }))],
    changes: asked.map(c => ({ key: c.key, text: say("Review.Change", { key: c.key.replace(/^system\./, ""), was: show(c.was), set: show(c.set) }) })),
    hasSettings: !kept && fields.some(f => f.type !== "activity" && f.type !== "effect")
  });
  // The recipe's ordinary settings, drawn by midi's settings form on an item in memory that has only them
  const plain = fields.filter(f => f.type !== "activity" && f.type !== "effect").map(f => { const { scope, bring, ...rest } = f; void scope; void bring; return rest; });
  const settings: Stored = {};
  const result = await foundry.applications.api.DialogV2.wait({
    window: { title: say(again ? "Review.TitleRechoose" : kept ? "Review.TitleUpdate" : "Review.Title"), icon: "fa-solid fa-book-open" },
    position: { width: 560 },
    classes: ["midi-qol-recipe-review"],
    content,
    render: (_event: Event, dialog: { element: HTMLElement }) => {
      const pane = dialog.element.querySelector<HTMLElement>("[data-recipe-settings]");
      if (!pane || !plain.length) return;
      const holder = workingItem({ name: item.name, type: item.type, flags: { [MODULE_ID]: { configSpec: plain } } });
      const shown = () => ({ ...Object.fromEntries(plain.filter(f => f.default !== undefined).map(f => [f.key, f.default])), ...settings });
      mountEntries(pane, { single: true, home: "item", get: () => [], set: async () => undefined,
        settings: { fields: configSchema(holder), values: shown, save: async (key: string, value: unknown) => { if (value === undefined) delete settings[key]; else settings[key] = value; } } });
    },
    buttons: [{
      action: "attach", label: say(again ? "Review.Rechoose" : kept ? "Review.Update" : "Review.Attach"), icon: "fa-solid fa-check", default: true,
      callback: (_event: Event, button: HTMLButtonElement) => {
        const form = button.form!;
        const picked = (name: string) => (form.elements.namedItem(name) as HTMLSelectElement | null)?.value ?? "";
        const chosen: AttachChoices = { ...(kept?.choices ?? { slots: {}, changes: [] }) };
        chosen.slots = { ...chosen.slots };
        for (const slot of slots) chosen.slots[slot.key] = picked(`slot.${slot.key}`);
        if (slots.some(slot => !chosen.slots[slot.key])) return "blocked";
        if (hosts.length) chosen.host = picked("host");
        chosen.changes = [...(kept?.choices.changes ?? []), ...Array.from(form.querySelectorAll<HTMLInputElement>("input[name='change']:checked")).map(input => input.value)];
        if (!kept) chosen.settings = settings;
        return chosen;
      }
    }, { action: "cancel", label: game.i18n?.localize("Cancel") ?? "Cancel", icon: "fa-solid fa-xmark" }],
    rejectClose: false
  } as never).catch(() => undefined) as AttachChoices | string | null | undefined;
  if (result === "blocked") { ui.notifications?.warn(say("Review.Blocked")); return undefined; }
  return result && typeof result === "object" ? result : undefined;
}

/** The recipes offered for the item: one chosen, reviewed and attached. Returns the attachment's id */
export async function chooseAndAttach(item: Item.Implementation): Promise<string | undefined> {
  if (!canEditEntries(item)) return undefined;
  const recipes = (await libraryRecipes()).filter(r => r.uuid !== item.uuid).map(r => ({ ...r, reason: recipeBlocked(item, r) }));
  if (!recipes.length) { ui.notifications?.info(say("Choose.None")); return undefined; }
  // Under its source and folder, as the compendium is browsed
  let group = "";
  const rows = recipes.map(r => {
    const heading = [r.sourceLabel, r.folder].filter(Boolean).join(" · ");
    const head = heading !== group ? `<h4 class="midi-qol-recipe-group">${escape(heading)}</h4>` : "";
    group = heading;
    return `${head}<label class="midi-qol-recipe-choice ${r.reason ? "blocked" : ""}"><input type="radio" name="recipe" value="${escape(r.uuid)}" ${r.reason ? "disabled" : ""}>
    <span><strong>${escape(r.name)}</strong> <span class="hint">${escape(say("Choose.Version", { version: r.flag.version }))}</span>${r.reason ? `<br><span class="hint">${escape(r.reason)}</span>` : ""}</span></label>`;
  }).join("");
  const uuid = await foundry.applications.api.DialogV2.prompt({
    window: { title: say("Choose.Title"), icon: "fa-solid fa-book-open" }, position: { width: 480 }, classes: ["midi-qol-recipe-review"],
    content: `<p class="hint">${escape(say("Choose.Hint", { item: item.name }))}</p><div class="midi-qol-recipe-choices scrollable">${rows}</div>`,
    ok: { label: say("Choose.Review"), callback: (_event: Event, button: HTMLButtonElement) => (button.form?.querySelector<HTMLInputElement>("input[name='recipe']:checked"))?.value ?? "" },
    rejectClose: false
  }).catch(() => undefined) as string | undefined;
  if (!uuid) return undefined;
  const choices = await reviewRecipe(item, uuid);
  return choices ? attachRecipe(item, uuid, choices) : undefined;
}

/**
 * A recipe item dropped on the item (its view): reviewed and attached; one that can't apply says why.
 * @param host the activity or effect it was dropped on, taken when the recipe attaches to one of that kind
 * @returns the attachment's id; undefined when it is no recipe, can't apply or the review was closed
 */
export async function attachDropped(item: Item.Implementation, uuid: string, host?: { kind: string, id: string }): Promise<string | undefined> {
  const data = await recipeData(uuid);
  const flag = data ? recipeFlag(data) : undefined;
  if (!data || !flag || uuid === item.uuid || !canEditEntries(item)) return undefined;
  const reason = recipeBlocked(item, { uuid, name: String(data.name ?? flag.id), flag, fields: recipeFields(data), source: "", sourceLabel: "", folder: "" });
  if (reason) { ui.notifications?.warn(`${String(data.name ?? flag.id)}: ${reason}`); return undefined; }
  const onHost = host && host.kind === flag.attach && hostCandidates(item, flag).some(option => option.value === host.id) ? host.id : undefined;
  const choices = await reviewRecipe(item, uuid, onHost ? { host: onHost } : {});
  return choices ? attachRecipe(item, uuid, choices) : undefined;
}

/** Detach, asked first; brought parts the creator edited are kept unless ticked */
export async function confirmDetach(item: Item.Implementation, attachment: string): Promise<boolean> {
  const rec = recipeRecords(stored(item))[attachment];
  if (!rec) return false;
  const edited = planDetach(stored(item), attachment).kept;
  const answer = await foundry.applications.api.DialogV2.prompt({
    window: { title: say("Detach.Title") },
    content: `<p>${escape(say("Detach.Confirm", { recipe: String(rec.name ?? rec.recipe), item: item.name }))}</p>${edited.length
      ? `<label class="checkbox"><input type="checkbox" name="removeEdited"> ${escape(say("Detach.Edited", { names: edited.map(p => p.name).join(", ") }))}</label>` : ""}`,
    ok: { label: say("Detach.Button"), callback: (_event: Event, button: HTMLButtonElement) => ({ removeEdited: !!(button.form?.elements.namedItem("removeEdited") as HTMLInputElement | null)?.checked }) },
    rejectClose: false
  }).catch(() => undefined) as { removeEdited: boolean } | undefined;
  if (!answer) return false;
  await detachRecipe(item, attachment, answer);
  return true;
}

/**
 * Where a recipe of the item is written: the item, or for an overlay its result in memory, saved to the overlay after
 * (an overlay keeps only its difference from its base)
 */
export async function recipeTarget(item: Item.Implementation): Promise<{ item: Item.Implementation, save(): Promise<void> }> {
  const flag = item.parent ? undefined : item.getFlag(MODULE_ID, "overlay");
  const base = flag ? await overlayBase(item, flag).catch(() => undefined) : undefined;
  if (!base) return { item, save: async () => undefined };
  const working = overlayResult(item, base).item;
  return { item: working, save: async () => { await saveOverlayResult(item, working, base); } };
}

/** Every item with a recipe attached (the world's, and its actors'), each attachment against the library; the ticked ones updated */
export async function recipeStatusDialog(): Promise<void> {
  const items = [...(game.items ?? []), ...[...(game.actors ?? [])].flatMap(actor => [...actor.items])].filter(item => !!midiFlag(item, "recipes") && canEditEntries(item));
  const rows: { item: Item.Implementation, status: RecipeStatus }[] = [];
  for (const item of items) for (const status of await recipeStatus(item)) rows.push({ item, status });
  if (!rows.length) { ui.notifications?.info(say("Status.None")); return; }
  const line = ({ item, status }: typeof rows[number], at: number) => `<tr><td>${status.due ? `<input type="checkbox" name="update" value="${at}" checked>` : ""}</td>
    <td>${escape(item.parent ? `${item.parent.name}: ${item.name}` : item.name)}</td><td>${escape(status.name)}</td><td>${escape(status.version)}</td>
    <td>${escape(status.found ? status.latest ?? "" : say("Status.NotFound"))}</td></tr>`;
  const picked = await foundry.applications.api.DialogV2.prompt({
    window: { title: say("Status.Title"), icon: "fa-solid fa-book-open" }, position: { width: 620 }, classes: ["midi-qol-recipe-review"],
    content: `<table class="midi-qol-recipe-status"><thead><tr><th></th><th>${escape(say("Status.Item"))}</th><th>${escape(say("Status.Recipe"))}</th><th>${escape(say("Status.Attached"))}</th><th>${escape(say("Status.Library"))}</th></tr></thead>
      <tbody>${rows.map(line).join("")}</tbody></table>`,
    ok: { label: say("Status.Update"), callback: (_event: Event, button: HTMLButtonElement) => Array.from(button.form?.querySelectorAll<HTMLInputElement>("input[name='update']:checked") ?? []).map(input => Number(input.value)) },
    rejectClose: false
  }).catch(() => undefined) as number[] | undefined;
  let updated = 0;
  for (const at of picked ?? []) {
    const target = await recipeTarget(rows[at].item);
    if (!await updateRecipe(target.item, rows[at].status.attachment)) continue;
    await target.save();
    updated++;
  }
  if (picked?.length) ui.notifications?.info(say("Status.Updated", { n: String(updated) }));
}

/** The item view's recipes bar: the item's attachments and what can be done with each */
export async function recipesBarContext(item: Item.Implementation | undefined) {
  if (!(item instanceof Item) || !canEditEntries(item)) return undefined;
  const attached = (await recipeStatus(item)).map(status => ({ attachment: status.attachment, name: status.name, version: say("Bar.Version", { version: status.version }), due: status.due,
    parts: status.found && !!Object.keys(status.record.slots ?? {}).length,
    note: !status.found ? say("Bar.NotFound") : status.due ? say("Bar.Due", { latest: status.latest ?? "" }) : "" }));
  return { attached, gm: !!game.user?.isGM };
}

/** The recipe a rule of the item belongs to, by the item's records: its name, else nothing */
export function recipeOfRule(item: Item.Implementation | undefined, home: EntryHome, homeId: string, ruleId: string): string | undefined {
  if (!(item instanceof Item) || home === "object") return undefined;
  const records = (midiFlag(item, "recipes") ?? {}) as Record<string, RecipeRecord>;
  const key = `${home}:${home === "item" ? "" : homeId}:${ruleId}`;
  const found = Object.values(records).find(rec => rec.rules?.includes(key));
  return found ? String(found.name ?? found.recipe) : undefined;
}

/** What other code (and the tests) call: MidiQOL.apps.Recipes */
export const recipesApi = { library: libraryRecipes, blocked: recipeBlocked, slotCandidates, hostCandidates, review: reviewRecipe, attach: attachRecipe, chooseAndAttach, detach: detachRecipe, confirmDetach,
  attachDropped, update: updateRecipe, rechoose: rechooseRecipe, makeMine: makeRecipeMine, status: recipeStatus, statusDialog: recipeStatusDialog,
  sources: recipeSources, setSources: setRecipeSources, sourcesDialog: recipeSourcesDialog, target: recipeTarget };
