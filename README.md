# Midi QOL Editor

The item view for [Midi QOL](https://github.com/tposney/midi-qol) (midi-next, 14.20 or later) and D&D 5e 6.1: everything an item does, read as
sentences in one window and edited there.

Midi QOL itself edits rules on each sheet (an activity's Rules tab, an item's or effect's Midi QOL settings), as a form
or as sentences. This module adds the whole-item editor on top:

- **The item view**: an item's activities, effects and rules arranged by how each behaviour starts (uses, reactions,
  triggers, bonuses, effects), each a sentence.
- **The activity card**: what an activity does by itself (its attack, save, damage, targeting, area and effects) in
  words, edited in place and written back to the activity.
- **Overlays** shown as the item they make: the result, what the overlay changes, the base, or the overlay itself.
- **Recipes** and your own named terms for triggers and runs of actions.
- **An Automation tab** in an item's Midi QOL settings, saying what the item does.

Opened from the button in the header of an item, effect or activity sheet, and from the rules summary Midi QOL draws on
those sheets.

## How it is built

The editor reads and calls Midi QOL's internals through `MidiQOL.internals`, which is not a public contract: the
two are released together. It is loaded when Midi QOL has set up (`midi-qol.setup`).

```
npm run types      # in midi-qol (the declarations this module is checked against)
npm run build      # here: tsc, then dist/
npm test           # the activity card's and the behaviour model's unit tests
```

Its Quench tests are in midi-qol-tests (`itEditor`: skipped when this module is not active).
