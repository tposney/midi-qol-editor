import { describe, expect, it } from "vitest";
import { mergeOverlay } from "../../midi-qol-next/src/module/lib/entries/overlayMerge.js";
import { behaviourItem, buildBehaviour } from "../src/behaviour.js";


const base = {
  name: "Wall", type: "spell", flags: { "midi-qol": { entries: [{ id: "own", on: "use.end", do: [] }] } },
  system: { activities: {
    cast000000000000: { _id: "cast000000000000", type: "utility", name: "Create", range: { units: "ft", value: 120 }, regionBarrier: { enabled: false } },
    other00000000000: { _id: "other00000000000", type: "save", name: "" } } },
  effects: [{ _id: "eff0000000000000", name: "Burning", flags: {} }]
};
const overlay = {
  name: "Wall (overlay)", type: "spell",
  flags: { "midi-qol": { entries: [{ id: "given", on: "use.hit", if: "use.activity.id === 'cast000000000000'", do: [] }], overlay: { identifier: "wall", version: "2", changes: [
    { key: "system.activities.cast000000000000.regionBarrier.enabled", value: "true", type: "override" },
    { key: "system.activities.cast000000000000.range.units", value: "self", type: "override" },
    { key: "system.activities.cast000000000000.regionBarrier.sideDepth", value: "10", type: "override" },
    { key: "system.activities.gone000000000000.range.units", value: "self", type: "override" },
    { key: "name", value: "Wall of Fire", type: "override" }] } } },
  system: { activities: {
    stub000000000000: { _id: "stub000000000000", type: "utility", name: "Create", flags: { "midi-qol": { entries: [{ id: "step", on: "use.targeted", do: [] }] } } },
    side000000000000: { _id: "side000000000000", type: "damage", name: "Side Damage", midiProperties: { automationOnly: true } } } },
  effects: [
    { _id: "ovEff00000000000", name: "Burning", flags: { "midi-qol": { overlayRole: true, entries: [{ id: "tick", on: "turnStart", do: [] }] } } },
    { _id: "ovNew00000000000", name: "Scorched", flags: {} }]
};

describe("an overlay merged with its base, as the item view reads it", () => {
  it("the merged item is what the behaviour model reads: the overlay's entry for a base activity is that activity's step", () => {
    const model = buildBehaviour(behaviourItem(mergeOverlay(base, overlay).merged));
    const create = model.uses.find(u => u.activityId === "cast000000000000")!;
    expect(create.steps.map(r => r.entry.id)).toEqual(["step", "given"]);
    expect(model.unreached.map(u => u.activityId)).toEqual(["side000000000000"]);
  });
});
