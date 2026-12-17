# Midi QOL Editor

The item view for [Midi QOL](https://github.com/tposney/midi-qol) (midi-next, 14.20.0): everything an item does (its
activities, effects and rules) read as sentences in one window and edited there (an activity from its sentence, a
rule as the outline of its keys), and recipes attached to items.

Midi QOL itself edits rules on each sheet (an activity's Rules tab, an item's or effect's Midi QOL settings), one
document at a time: read as sentences, edited as an outline of each rule's keys. This module adds the whole-item editor on top. Rules written with it
are ordinary rules: a world without the module runs them, and shows and edits them on the sheets.

## Requirements

- Foundry VTT 14, D&D 5e 6.1.0 or later.
- Midi QOL 14.20.0 or later. The editor uses Midi QOL's internals, so the two are released together: use the editor
  released with the Midi QOL you run. With a Midi QOL it wasn't built for, it isn't loaded and the GM is told so.

## Installing

In Foundry, *Install Module* and paste the manifest URL:

    https://github.com/tposney/midi-qol-editor/releases/download/latest-next-beta/module.json

It is published on the same beta line as midi-qol 14.20 (`latest-next-beta`): Foundry offers its later releases to
those who installed from this URL. Install it with the Midi QOL it was released with: the editor uses Midi QOL's internals.

## What it supplies

- **The item view**: an item's activities, effects and rules, arranged by how each behaviour starts (uses, reactions,
  triggers, bonuses, effects), each a sentence. Three zones: an outline of the item's sections, the reading column, and
  an inspector for the part selected (a rule's steps in its sentence's order). Rules can also be shown as a form or
  as JSON; the view you used last is remembered. Changes are written with Save.
- **The activity card**: what an activity does by itself (its attack, save, damage, targeting, area and effects) in
  words, edited in place and written back to the activity.
- **Last runs**: each rule shows its last runs, naming the use's choices.
- **Rule templates** ("Add from a rule template"): one-rule starting points from Midi QOL and other modules.
- **Recipes** (below).
- **Overlays shown as the item they make**: the result, what the overlay changes, the base, or the overlay itself.
  Midi QOL's *Edit as overlay* on a compendium item opens the world's overlay for it here.
- **Your own named terms** for triggers and runs of actions.
- **An Automation tab** in an item's Midi QOL settings, saying what the item does.
- **Offer as a roll bonus**, in an activity sheet's header: makes the activity a bonus offered on rolls.

The item view is opened from Edit on the **Midi rules** tab Midi QOL draws on item sheets, or by clicking a rule there
(it opens at that rule), and from the Automation tab. Who may edit: the GM, and an item's owner when the world lets
players edit rules (Midi QOL's *Players can edit rules*).

### Recipes

A recipe is a ready-made piece of automation (rules, the activities and effects they need, settings, and fields to set
on the item) attached to an item. Attaching writes all of that into the item, so it works without the recipe being
present.

- **Attach a recipe** on the item view's Recipes bar lists the recipes that can apply (one that can't says what the
  item lacks), or drag a recipe onto the item view (onto an activity's or effect's block to attach it to that one).
  A review shows what it needs (pick the item's activity or effect, or add the recipe's own), what it adds, what it
  changes (untick a change to skip it) and its settings. Nothing is written until you press Attach.
- The recipe's rules are marked with its name and are read-only. Its options are in the item's settings.
- On the bar: **Parts** (choose again which activities or effects it uses), **Update** (when the library has another
  version; your settings, chosen parts and edited parts are kept), **Detach** (removes what it added and restores the
  fields it set, unless you changed them since), **Make this mine** (keeps everything as the item's own, editable, no
  longer updated).
- **All items' recipes** lists every item you can edit with a recipe attached, against the library's version, and
  updates the ticked ones.
- **Recipes on overlays**: an overlay shown as the item it makes takes recipes as an item does (GM only); what they
  write is stored in the overlay.
- **Recipe sources** (GM): the world's recipe items (priority 400), Item compendiums the GM marked (right-click:
  *Holds midi recipes*; 300) and modules' compendiums declared in their manifest (200 unless declared), each with an
  on/off switch and a priority. Of recipes with the same id, the highest priority source's is used.
  [Midi QOL Content](https://github.com/tposney/midi-qol-content) ships 44 recipes at priority 100.

## Documentation

The [Midi QOL wiki](https://github.com/tposney/midi-qol/wiki):
[Automating items](https://github.com/tposney/midi-qol/wiki/midi-next-Authoring-and-Overlays) (where you edit, authoring an item, overlays, recipes and making
one) and [Companion modules](https://github.com/tposney/midi-qol/wiki/midi-next-Companion-Modules).

## How it is built

The editor reads and calls Midi QOL's internals through `MidiQOL.internals`, which is not a public contract. It is
loaded when Midi QOL has set up (`midi-qol.setup`). The item view's contributor services (`midi-qol-editor.*`) and
`MidiQOL.apps.EntryEditor` / `MidiQOL.apps.Recipes` are there for other modules.

```
npm run types      # in midi-qol (the declarations this module is checked against)
npm run build      # here: tsc, then dist/
npm test           # unit tests: the activity card, the behaviour model, recipes
```

Its Quench tests are in midi-qol-tests-next (`itEditor`: skipped when this module is not active; recipes in batch 227).


## Releasing

As midi-qol: raise `version` in `package.json` (and `module.json`'s), add the changelog entry, then
`npm run release` (writes `package/module.json` and `package/midi-qol-editor-v<version>.zip`), commit `package/`, and
`npm run tag`. The tag starts `.github/workflows/release.yml`: the GitHub release for the version and the
`latest-next-beta` manifest. A line that isn't a beta is also published to foundryvtt.com (the `foundry`
environment's `FOUNDRY_API_TOKEN`).

## Licence

MIT: see [LICENSE](LICENSE).
