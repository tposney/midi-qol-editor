# Recipes: attaching one to an item

Design of 2026-12-16; built 2026-12-17 (see "As built" at the end). The text below is the design as reviewed. It covers the attach step and its requirements review, and the
update, detach and "make this mine" steps that depend on how attaching stores things. The library browser and recipe
authoring are sketched at the end.

It follows the decisions already made: the item's creator attaches a recipe from the editor; attaching writes the
recipe's pieces into the item; midi-next needs no new run-time code; a recipe may be attached twice; a recipe's version
is set by hand; requirements are slots, and a slot is a setting whose value is one of the item's activities or effects.

## What already exists and is reused

| Need | What is there | Where |
|---|---|---|
| A setting that names an activity or effect, with a filter | `configSpec` types `activity` / `effect`, `filter` | midi-next `lib/entries/config.ts` |
| Settings per attachment | a field's `scope`, a rule's `settings` key | same |
| A rule naming a part through a setting | `"@config.<key>"` | same |
| The format of a bundle of rules, activities, effects and field changes | the overlay item | midi-next `lib/entries/rules.ts`, `overlays.ts` |
| Merging such a bundle into an item's data, with a list of what was added | `mergeOverlay` and its marks | midi-next `lib/entries/overlayMerge.ts` |
| Read-only rules with a notice in the editor | how a registered rule is shown | editor `entryEditorView.ts` |
| A settings form | `mountEntries` settings fieldset | midi-next `apps/entriesForm.ts` |

One thing in midi-next works in a recipe's favour: an item with rules of its own is never given a registered rule or
overlay for its identifier. A homebrew item with a recipe attached is therefore left alone by overlays.

## The name

"Recipe" is already used in the editor for something smaller: a starting template for one rule ("Add from a recipe",
20 of them in midi-next's `midiRecipes.ts`). Two things with one name will confuse.

**Proposed:** the bundle keeps the name recipe. The one-rule templates become "rule templates" in the editor's wording.
That is a change of labels only; the code names (`Recipe`, `registerVocabulary({ recipes })`) can stay until there is a
reason to touch them.

## What a recipe is

A recipe is an item in a compendium or the world with `flags.midi-qol.recipe`:

```js
flags["midi-qol"].recipe = {
  id: "repeat-save-ends",          // its identity, set by its creator
  version: "3",                     // set by hand
  attach: "effect",                 // where it attaches: "item", "activity" or "effect"
  host: "!transfer",                // optional: which activities or effects it can attach to (a filter, as a slot's)
  itemTypes: ["spell", "feat"],     // optional: the item types it is offered for
  changes: [{ key: "system.uses.max", value: "1" }]   // optional: fields it sets on the item (as an overlay's)
}
```

Beside the flag it carries, in the same places an item does:

- **its rules**: on the item, on its activities, on its effects;
- **the parts it brings**: activities and effects of the recipe item;
- **its settings**: `flags.midi-qol.configSpec`. A field of type `activity` or `effect` is a **slot**.

A recipe's rules name every part through a setting (`"@config.save"`), never by id. That is what lets one recipe be
attached twice, and to items whose ids it has never seen.

A slot can say what happens when the item has nothing that fits:

```js
{ key: "save", label: "The save it repeats", type: "activity", filter: "type === 'save'", bring: "<id of an activity in the recipe>" }
```

`bring` is new. With it, the review offers "add the recipe's own" beside the item's candidates. Without it, the slot
must be filled from the item, or the recipe cannot be attached.

## The attach step

From the editor, on an item (or on one of its activities or effects): **Attach a recipe**. A list shows the recipes
that can apply here and, greyed with the reason, those that cannot ("needs a save activity"). Choosing one opens the
review.

### The requirements review

One window, four parts, nothing written until **Attach**:

1. **What it needs.** One row per slot: its label, a select of the item's parts that fit its filter, and "add the
   recipe's own" when the slot has `bring`. A slot with one candidate is filled in. A slot with none and no `bring`
   blocks the attach and says what the item lacks.
2. **What it adds.** The rules in the editor's sentence view, and the activities and effects it brings, by name.
3. **What it changes on the item.** Each field change as "uses: none → 1", each with a tick box. Unticked changes are
   not made. A change whose field already has that value is not listed.
4. **Its settings.** The recipe's ordinary settings with their defaults, as the settings form draws them.

The creator sees what the item must have, what will be put in it, and approves each change to what is already there.

### What Attach writes

Each attachment has an **attachment id**: the recipe's id, with a number when it is attached again
(`repeat-save-ends`, `repeat-save-ends-2`).

- **Rules** are written into the home they belong to with the id `<attachment id>.<rule id>` and
  `settings: "<attachment id>"`. Their ids cannot collide with the item's or another attachment's, and each attachment
  reads its own settings.
- **Settings** go to `flags.midi-qol.config.<attachment id>.<key>`, and the recipe's fields are added to the item's
  `configSpec` with `scope: "<attachment id>"`. Slots are stored the same way: the chosen part's id.
- **Brought parts** are created with new ids, and the slot that brought them is set to that id.
- **Approved field changes** are written.
- **The record**:

```js
flags["midi-qol"].recipes["repeat-save-ends-2"] = {
  recipe: "repeat-save-ends", version: "3", source: "<the recipe's uuid>",
  host: { kind: "effect", id: "<effect id>" },
  rules: ["effect:<effect id>:repeat-save-ends-2.repeat"],     // home, home id, rule id
  parts: { activities: { "<id>": "<hash>" }, effects: {} },    // what it brought, and its content when written
  changes: { "system.uses.max": { was: "", set: "1" } }
}
```

The record is the only new stored thing. A rule carries no tag of its own: the record lists the recipe's rules, so
midi-next's rule format does not change and nothing at run time reads the record.

## After attaching

- **In the editor** a recipe's rules are shown read-only, grouped under the recipe's name and version, with **Detach**
  and **Make this mine**. Its settings and slots are edited in the settings form like any others.
- **Update.** When the recipe in the library has another version than the record's:
  - the recorded rules are replaced by the new version's;
  - a brought part whose content still matches its hash is replaced; one that was edited is listed for the creator to
    keep or replace;
  - settings and slots are kept; a slot or setting that is new opens the review for those only;
  - field changes: new ones are asked about, as at attach.
- **Detach** removes the recorded rules, the brought parts (an edited one is asked about), the scope's settings and
  spec fields, and puts back each changed field that still holds what the recipe set.
- **Make this mine** deletes the record and nothing else. The rules become the item's own and editable. This is also
  what exporting does.
- **Status.** A list like CAT's medkit: per item, each attachment, its version and the library's, with Update for one
  or all. A recipe no longer in the library shows as "not found" and is left as it is.

## Where the code goes

All in midi-qol-editor. midi-next changes: none for attach, update or detach.

| Piece | Size | Notes |
|---|---|---|
| `recipes.ts`: plan an attach, update or detach from plain data (item, recipe, choices → the writes and the record) | about 350 lines | no Foundry globals, unit tested like `behaviour.ts` |
| Review window (ApplicationV2) and its template | about 250 lines | reuses the sentence view and midi's settings form |
| Editor: the Attach action, read-only recipe groups, Detach / Make this mine | about 150 lines in 3 files | |
| Library: which packs hold recipes, the list with "can apply" reasons | about 150 lines | pack marking as overlay packs have |
| Status list and Update | about 150 lines | |
| Tests | unit tests for the planner; one Quench batch for attach, attach twice, update, detach | 2 to 3 server runs |

Two small gaps in the editor found on the way, to fix first: its settings pane ignores a field's `scope` when reading
and saving values (`entryEditorCard.ts` `settingsContext`, `EntryEditor.ts` settings save).

## Later, not in this step

- **Authoring a recipe**: "Save as recipe" on an item in the editor: pick the rules and parts, turn each part a rule
  names into a slot, set id and version.
- **Broad recipes** made of granular ones.
- **Shipped library**: a recipes pack in Midi QOL Content.

## Decisions

Given 2026-12-17:

1. **The name**: recipe for the bundle; today's one-rule recipes become "rule templates".
2. **`bring` on a slot**: allowed. A recipe may supply a part the item lacks.
3. **Field changes**: approved one by one.
4. **Detach and changed fields**: each field the recipe changed goes back to its old value, unless it no longer holds
   what the recipe set (changed by hand since).
5. **An edited brought part at update**: the creator's edit is always kept.
6. **Rule ids** `<attachment id>.<rule id>`: accepted ("yes I think").
7. **Who may attach**: whoever may edit the item's rules: midi-next's `canEditEntries` (the GM; an owner when the world setting `EntryEditorPlayers` is on and no edit guard refuses). No new setting.

## As built (2026-12-17)

Code: `src/recipes.ts` (what attach, update and detach write, from stored data; unit tests `tests/recipes.test.ts`),
`src/recipeItems.ts` (the library, the review, the writes, the status list, `MidiQOL.apps.Recipes`), the recipes bar
and read-only recipe rules in the item view. Quench: midi-qol-tests-next batch 227. Wiki: Authoring and Overlays,
"Recipes".

Where it differs from the design above:

- **The record** also names the recipe (`name`), lists its settings' keys, and the changes the creator declined
  (`declined`: not asked about again at an update). `changes` is a list of `{ key, was, set }` (a field path as a key
  would be stored nested). `parts` holds, per brought part, the recipe's part it came from and its content hash.
- **The host** of a recipe attached to an activity or effect is also a setting of the attachment: rules name it as
  `"@config.host"`.
- **A part of the recipe no slot brings** is always added. Ids of the recipe's parts are replaced by the new ids
  wherever the brought parts and rules name them.
- **A rule reading another recipe rule's choice** (`"@choices.<rule id>"`) follows that rule's new id.
- **Attach, update and detach write at once**, not with the editor's Save; they are refused while the editor has
  unsaved changes.
- **Read-only** means: a recipe's rule shows its recipe, has no remove button, and its form takes no input. The JSON
  view does not stop an edit.
- **The library** is the world's recipe items and compendiums marked by the GM (world setting
  `midi-qol-editor.recipePacks`) or in a manifest (`flags.midi-qol.recipes` on the pack). Greyed-out reasons come from
  the index, without loading the recipes.
- **The status list** is a dialog (tick and update), opened from the recipes bar.
- **Attach from an activity or effect**: there is one Attach button, on the item; the review asks which activity or
  effect when the recipe attaches to one.

Added 2026-12-17, after the first build:

- **Sources.** A recipe's source is the world's items (`world`), a compendium the GM marked (`world:<pack>`) or a
  module (its id), as midi's overlay sources are. World setting `midi-qol-editor.recipeSources` holds each source's
  switch and priority (defaults 400 / 300 / 200, or what a module's manifest declares). Of several recipes with one
  id only the highest priority source's is offered; status and Update resolve a recipe by its id through the library
  first, then by the uuid it was attached from. The GM's Recipe sources window sets them and adds or drops a world
  compendium. What is found is kept until a recipe, a recipe compendium or the settings change.
- **The shipped pack**: Midi QOL Content `pack-src/recipes` (44 recipes in 11 folders, pack `midiqol-recipes`,
  priority 100), from a survey of the rules in the sample, SRD and overlay items; `test/recipes.test.mjs` checks them.
- **A setting or a choice as any value of an action** (midi-next `lib/entries/namedValues.ts`, read in the engine's
  `runAction`): built for the four recipes that needed it, added to the pack (18 recipes): extra damage of a chosen
  type on the caster's hits, damage of a chosen type each turn, a check of a chosen ability and skill to break free,
  advantage or disadvantage on the save.

- **A recipe dragged onto the item view** is reviewed and attached (`attachDropped`); on an activity's or effect's
  block, to that one.

- **Parts are written into the rules (2026-12-17, the user's choice of "C").** A slot is no longer a setting of the
  item. On attaching, `"@config.<slot>"` (and `config.<slot>` in a condition, and the host) in the recipe's rules is
  replaced by the chosen part's id; the record keeps the choice (`slots`). Only the recipe's other settings become
  scoped settings of the item. **Parts** on the bar chooses them again (`rechosen`, then the update's writes): a part
  the recipe brought that is still chosen stays, one no longer chosen is removed. This replaces "slots are stored
  the same way: the chosen part's id" above.
- **Overlay items (2026-12-17).** A recipe is attached to an overlay through its result (the base with the overlay
  applied, an item in memory: `overlayResult`), from the overlay's item view shown as the item it makes, or by
  `MidiQOL.apps.Recipes.target(overlay)` (the item to write to, and `save()`). `saveOverlayResult` then writes the
  overlay: its difference from the base (midi's `writeOverlayFrom`), and three flags the difference doesn't carry,
  kept on the overlay item: `recipes` (the records), `configSpec` and `config`. A setting's chosen value is written as
  its field's default, since an overlaid item reads the overlay's `configSpec` and has no values of its own. Records
  are sealed again against what the overlay stores (`resealedRecords`): the server and other modules add to a new
  effect, which must not read as an edit. Shown as the overlay alone or as the base, the bar is off; an overlay with
  no base takes recipes on itself. Limit: a base item with a `configSpec` of its own hides the overlay's (midi reads
  the item's first), so a recipe's options don't reach items overlaid from such a base.

Not built: "Save as recipe" (authoring), broad recipes made of granular ones.
