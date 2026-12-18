import { describe, expect, it } from "vitest";
import { BRING, applyWrites, rechosen, attachmentOfRule, keptChoices, pendingChanges, planAttach, planDetach, planMakeMine, planUpdate, offeredRecipes, defaultSourcePriority, recipeMismatch, recipeRecords, resealedRecords, sealRecord, updateDue } from "../src/recipes.js";

type Stored = Record<string, unknown>;
const midi = (doc: Stored) => (doc.flags as Record<string, Stored>)["midi-qol"];
let made = 0;
const newId = () => `new${String(++made).padStart(13, "0")}`;

/** A save that is repeated: needs a save activity (or brings its own), adds a rule to it and an effect with a rule */
const recipe = (version = "1", extra: Stored = {}): Stored => ({
  name: "Repeat the save", type: "feat",
  system: { activities: { recipeSave000000: { _id: "recipeSave000000", type: "save", name: "Repeat", effects: [{ _id: "recipeEffect0000" }], flags: { "midi-qol": { entries: [{ id: "again", on: "use.saves", do: [{ type: "use", activity: "@config.save" }] }] } } } } },
  effects: [{ _id: "recipeEffect0000", name: "Repeating", flags: { "midi-qol": { entries: [{ id: "each", on: "turnEnd", do: [{ type: "use", activity: "@config.save" }, { type: "note", text: "@choices.pick" }] }] } } }],
  flags: { "midi-qol": {
    recipe: { id: "repeat-save", version, attach: "item", itemTypes: ["spell", "feat"], changes: [{ key: "system.uses.max", value: "1" }, { key: "system.uses.spent", value: 0 }] },
    configSpec: [{ key: "save", label: "The save", type: "activity", filter: "type === 'save'", bring: "recipeSave000000" }, { key: "times", label: "Times", type: "number", default: 1 }],
    entries: [{ id: "pick", on: "use.configure", do: [], choose: { type: "ask" } }],
    ...extra
  } }
});
const item = (): Stored => ({
  name: "Hold", type: "spell",
  system: { uses: { max: "", spent: 0 }, activities: { itemSave00000000: { _id: "itemSave00000000", type: "save", name: "Hold", flags: { "midi-qol": { entries: [{ id: "own", on: "use.hit", do: [] }] } } } } },
  effects: [{ _id: "itemEffect000000", name: "Held", flags: {} }],
  flags: { "midi-qol": { entries: [{ id: "mine", on: "hit", do: [] }], configSpec: [{ key: "colour", label: "Colour", type: "text" }], config: { colour: "red" } } }
});
const attach = (to: Stored, slot: string, settings: Stored = {}) => {
  const writes = planAttach(to, recipe(), { slots: { save: slot }, changes: ["system.uses.max"], settings }, newId, "Item.recipe");
  const next = applyWrites(to, writes);
  midi(next).recipes = { ...recipeRecords(next), [writes.attachment]: sealRecord(next, writes.record!) };
  return { writes, next };
};

describe("recipes", () => {
  it("says why a recipe is not offered", () => {
    expect(recipeMismatch(recipe(), "spell", "item")).toBe("");
    expect(recipeMismatch(recipe(), "weapon", "item")).toBe("itemType");
    expect(recipeMismatch(recipe(), "spell", "effect")).toBe("attach");
    expect(recipeMismatch({ flags: {} }, "spell", "item")).toBe("notRecipe");
  });

  it("lists only the field changes that change something", () => {
    expect(pendingChanges(item(), recipe())).toEqual([{ key: "system.uses.max", was: "", set: "1" }]);
  });

  it("attaches with a slot filled from the item: rules under the attachment's id naming the part, its options as settings in its scope", () => {
    const { writes, next } = attach(item(), "itemSave00000000", { times: 3 });
    expect(writes.attachment).toBe("repeat-save");
    const activities = (next.system as Stored).activities as Record<string, Stored>;
    // The recipe's own save is not brought: its rule goes to the item's save, beside that one's own
    expect(Object.keys(activities)).toEqual(["itemSave00000000"]);
    expect((midi(activities.itemSave00000000 as Stored).entries as Stored[]).map(e => e.id)).toEqual(["own", "repeat-save.again"]);
    expect((midi(activities.itemSave00000000 as Stored).entries as Stored[])[1].settings).toBe("repeat-save");
    expect((midi(next).entries as Stored[]).map(e => e.id)).toEqual(["mine", "repeat-save.pick"]);
    // Its effect is brought under a new id, and what read another rule's choice follows that rule's new id
    const effects = next.effects as Stored[];
    expect(effects).toHaveLength(2);
    expect(effects[1]._id).not.toBe("recipeEffect0000");
    const each = (midi(effects[1]).entries as Stored[])[0];
    expect(each.id).toBe("repeat-save.each");
    expect((each.do as Stored[])[1].text).toBe("@choices.repeat-save.pick");
    // The part chosen for the slot is named in the rules, not read from a setting
    expect((each.do as Stored[])[0].activity).toBe("itemSave00000000");
    expect(JSON.stringify(next)).not.toContain("@config.save");
    // Only its options are settings of the item
    expect(midi(next).config).toEqual({ colour: "red", "repeat-save": { times: 3 } });
    expect((midi(next).configSpec as Stored[]).map(f => [f.key, f.scope])).toEqual([["colour", undefined], ["times", "repeat-save"]]);
    // Only the approved change that changes something
    expect((next.system as { uses: Stored }).uses.max).toBe("1");
    const rec = recipeRecords(next)["repeat-save"];
    expect(rec.changes).toEqual([{ key: "system.uses.max", was: "", set: "1" }]);
    expect(rec.slots).toEqual({ save: "itemSave00000000" });
    expect(rec.rules).toEqual(["item::repeat-save.pick", "activity:itemSave00000000:repeat-save.again", `effect:${String(effects[1]._id)}:repeat-save.each`]);
    expect(Object.keys(rec.parts.effects)).toEqual([effects[1]._id]);
    expect(rec.parts.effects[String(effects[1]._id)].hash).not.toBe("");
    expect(attachmentOfRule(next, "item", "", "repeat-save.pick")).toBe("repeat-save");
    expect(attachmentOfRule(next, "item", "", "mine")).toBe("");
  });

  it("brings the recipe's own part when the slot says so, its references following the new ids", () => {
    const { next } = attach(item(), BRING);
    const activities = (next.system as Stored).activities as Record<string, Stored>;
    const brought = Object.keys(activities).find(id => id !== "itemSave00000000")!;
    const effect = (next.effects as Stored[])[1];
    expect((activities[brought].effects as Stored[])[0]._id).toBe(effect._id);
    expect(recipeRecords(next)["repeat-save"].slots).toEqual({ save: brought });
    expect(((midi(effect).entries as Stored[])[0].do as Stored[])[0].activity).toBe(brought);
    expect(recipeRecords(next)["repeat-save"].parts.activities[brought].from).toBe("recipeSave000000");
  });

  it("attaches twice, each with its own ids and settings", () => {
    const second = attach(attach(item(), "itemSave00000000", { times: 2 }).next, BRING, { times: 5 });
    expect(second.writes.attachment).toBe("repeat-save-2");
    expect((midi(second.next).entries as Stored[]).map(e => e.id)).toEqual(["mine", "repeat-save.pick", "repeat-save-2.pick"]);
    const config = midi(second.next).config as Record<string, Stored>;
    expect(config["repeat-save"].times).toBe(2);
    expect(config["repeat-save-2"].times).toBe(5);
    expect(Object.keys(recipeRecords(second.next))).toEqual(["repeat-save", "repeat-save-2"]);
  });

  it("detaches: its rules, parts, settings and record go, and a field it set goes back", () => {
    const { next } = attach(item(), BRING);
    const back = applyWrites(next, planDetach(next, "repeat-save"));
    expect(back).toEqual({ ...item(), flags: { "midi-qol": { ...midi(item()), config: { colour: "red" }, recipes: {} } } });
  });

  it("detaching leaves a field changed by hand since, and keeps an edited part unless told", () => {
    const { next } = attach(item(), BRING);
    (next.system as { uses: Stored }).uses.max = "3";
    const effect = (next.effects as Stored[])[1];
    effect.name = "Renamed";
    const writes = planDetach(next, "repeat-save");
    expect(writes.kept).toEqual([{ kind: "effect", id: effect._id, name: "Renamed" }]);
    const back = applyWrites(next, writes);
    expect((back.system as { uses: Stored }).uses.max).toBe("3");
    expect((back.effects as Stored[]).map(e => e.name)).toEqual(["Held", "Renamed"]);
    // Kept, but no longer the recipe's rules
    expect(midi((back.effects as Stored[])[1]).entries).toEqual([]);
    expect(applyWrites(next, planDetach(next, "repeat-save", { removeEdited: true })).effects).toHaveLength(1);
  });

  it("updates to a new version: rules replaced, settings and slots kept, an edited part kept", () => {
    const { next } = attach(item(), "itemSave00000000", { times: 4 });
    const effect = (next.effects as Stored[])[1];
    effect.name = "Renamed";
    const v2 = recipe("2");
    (midi(v2).entries as Stored[])[0].on = "use.targeted";
    (midi(v2).recipe as { changes: Stored[] }).changes.push({ key: "system.level", value: 2 });
    expect(updateDue(recipeRecords(next)["repeat-save"], v2)).toBe(true);
    expect(updateDue(recipeRecords(next)["repeat-save"], recipe())).toBe(false);
    const kept = keptChoices(next, "repeat-save", v2);
    expect(kept.missing).toEqual([]);
    expect(kept.newChanges).toEqual(["system.level"]);
    expect(kept.choices).toEqual({ host: undefined, slots: { save: "itemSave00000000" }, changes: ["system.uses.max"], settings: { times: 4 } });
    const writes = planUpdate(next, "repeat-save", v2, kept.choices, newId, "Item.recipe");
    const updated = applyWrites(next, writes);
    expect((midi(updated).entries as Stored[]).map(e => [e.id, e.on])).toEqual([["mine", "hit"], ["repeat-save.pick", "use.targeted"]]);
    // The edited effect stays, with the new version's rule, and still counts as edited
    expect((updated.effects as Stored[]).map(e => e.name)).toEqual(["Held", "Renamed"]);
    expect((midi((updated.effects as Stored[])[1]).entries as Stored[]).map(e => e.id)).toEqual(["repeat-save.each"]);
    const rec = sealRecord(updated, writes.record!);
    expect(rec.version).toBe("2");
    expect(rec.parts.effects[String(effect._id)]).toEqual(recipeRecords(next)["repeat-save"].parts.effects[String(effect._id)]);
    expect(rec.changes).toEqual([{ key: "system.uses.max", was: "", set: "1" }]);
    expect((midi(updated).config as Record<string, Stored>)["repeat-save"]).toEqual({ times: 4 });
    expect((midi(updated).configSpec as Stored[]).filter(f => f.scope === "repeat-save").map(f => f.key)).toEqual(["times"]);
    expect(rec.slots).toEqual({ save: "itemSave00000000" });
  });

  it("an update asks for a slot whose part is gone", () => {
    const { next } = attach(item(), "itemSave00000000");
    delete ((next.system as Stored).activities as Stored).itemSave00000000;
    const noBring = recipe("2");
    delete (midi(noBring).configSpec as Stored[])[0].bring;
    expect(keptChoices(next, "repeat-save", noBring).missing).toEqual(["save"]);
    expect(keptChoices(next, "repeat-save", recipe("2")).choices.slots).toEqual({ save: BRING });
  });

  it("a change declined at attach is not asked about again at an update", () => {
    const writes = planAttach(item(), recipe(), { slots: { save: BRING }, changes: [] }, newId);
    const next = applyWrites(item(), writes);
    expect(recipeRecords(next)["repeat-save"].declined).toEqual(["system.uses.max"]);
    const kept = keptChoices(next, "repeat-save", recipe("2"));
    expect(kept.newChanges).toEqual([]);
    const updated = applyWrites(next, planUpdate(next, "repeat-save", recipe("2"), kept.choices, newId));
    expect((updated.system as { uses: Stored }).uses.max).toBe("");
    expect(recipeRecords(updated)["repeat-save"].declined).toEqual(["system.uses.max"]);
  });

  it("a slot's default only orders the review: it is not kept as the setting's default on the item", () => {
    const first = recipe();
    (midi(first).configSpec as Stored[])[0].default = BRING;
    const next = applyWrites(item(), planAttach(item(), first, { slots: { save: BRING }, changes: [] }, newId));
    expect((midi(next).configSpec as Stored[]).find(f => f.key === "save")).toBeUndefined();
    expect((midi(next).configSpec as Stored[]).find(f => f.key === "times")?.default).toBe(1);
  });

  it("its parts chosen again: the rules name the new part; a part it brought that is still chosen stays as it is", () => {
    const { next } = attach(item(), BRING, { times: 2 });
    const brought = recipeRecords(next)["repeat-save"].slots!.save;
    // The same part again: kept, not made anew
    const same = rechosen(next, "repeat-save", recipe(), { save: brought });
    expect(same).toEqual({ choices: { host: undefined, slots: { save: BRING }, changes: ["system.uses.max"], settings: { times: 2 } }, keepParts: [brought] });
    const again = applyWrites(next, planUpdate(next, "repeat-save", recipe(), same.choices, newId, undefined, same.keepParts));
    expect(Object.keys((again.system as Stored).activities as Stored)).toEqual(["itemSave00000000", brought]);
    expect(recipeRecords(again)["repeat-save"].slots).toEqual({ save: brought });
    // The item's own part chosen in its place: the recipe's own goes, and the rules name the item's
    const other = rechosen(next, "repeat-save", recipe(), { save: "itemSave00000000" });
    expect(other.keepParts).toEqual([]);
    const moved = applyWrites(next, planUpdate(next, "repeat-save", recipe(), other.choices, newId, undefined, other.keepParts));
    expect(Object.keys((moved.system as Stored).activities as Stored)).toEqual(["itemSave00000000"]);
    const each = (midi((moved.effects as Stored[]).at(-1)!).entries as Stored[])[0];
    expect((each.do as Stored[])[0].activity).toBe("itemSave00000000");
    expect((midi(moved).config as Record<string, Stored>)["repeat-save"]).toEqual({ times: 2 });
  });

  it("make this mine removes only the record", () => {
    const { next } = attach(item(), BRING);
    const mine = applyWrites(next, planMakeMine(next, "repeat-save"));
    expect(recipeRecords(mine)).toEqual({});
    expect({ ...mine, flags: { "midi-qol": { ...midi(mine), recipes: undefined } } }).toEqual({ ...next, flags: { "midi-qol": { ...midi(next), recipes: undefined } } });
  });

  it("attaches to a host effect: the recipe item's rules go to it, and a rule that names its host names that effect", () => {
    const onEffect = recipe("1");
    (midi(onEffect).recipe as Stored).attach = "effect";
    const writes = planAttach(item(), onEffect, { host: "itemEffect000000", slots: { save: "itemSave00000000" }, changes: [] }, newId);
    const next = applyWrites(item(), writes);
    expect((midi((next.effects as Stored[])[0]).entries as Stored[]).map(e => e.id)).toEqual(["repeat-save.pick"]);
    expect(midi(next).entries).toEqual(midi(item()).entries);
    expect(writes.record!.host).toEqual({ kind: "effect", id: "itemEffect000000" });
    const hosted = recipe("1");
    (midi(hosted).recipe as Stored).attach = "effect";
    (midi(hosted).entries as Stored[])[0] = { id: "pick", on: "turnEnd", if: "hasEffect(self, { effect: config.host }) && config.times > 1", do: [{ type: "effect", mode: "remove", what: "@config.host", to: "self" }] };
    const rule = (midi((applyWrites(item(), planAttach(item(), hosted, { host: "itemEffect000000", slots: { save: "itemSave00000000" }, changes: [] }, newId)).effects as Stored[])[0]).entries as Stored[])[0];
    expect((rule.do as Stored[])[0].what).toBe("itemEffect000000");
    // In a condition the part is named too; an option is still read as a setting
    expect(rule.if).toBe("hasEffect(self, { effect: 'itemEffect000000' }) && config.times > 1");
    expect(() => planAttach(item(), onEffect, { slots: { save: BRING }, changes: [] }, newId)).toThrow();
  });

  it("offers one recipe per id: the source of highest priority's, none from a source switched off", () => {
    const found = [{ id: "a", source: "midi-qol-content" }, { id: "a", source: "world" }, { id: "b", source: "midi-qol-content" }, { id: "c", source: "world:world.mine" }, { id: "c", source: "other-module" }];
    const names = (list: typeof found) => list.map(r => `${r.id}@${r.source}`);
    // The world's own first, then a compendium the GM marked, then a module's (a module may declare its own)
    expect([defaultSourcePriority("world"), defaultSourcePriority("world:world.mine"), defaultSourcePriority("other-module"), defaultSourcePriority("midi-qol-content", 100)]).toEqual([400, 300, 200, 100]);
    expect(names(offeredRecipes(found, {}, { "midi-qol-content": 100 }))).toEqual(["a@world", "b@midi-qol-content", "c@world:world.mine"]);
    expect(names(offeredRecipes(found, { world: { off: true } }, { "midi-qol-content": 100 }))).toEqual(["a@midi-qol-content", "b@midi-qol-content", "c@world:world.mine"]);
    expect(names(offeredRecipes(found, { "other-module": { priority: 500 }, "midi-qol-content": { priority: 450 } }))).toEqual(["a@midi-qol-content", "b@midi-qol-content", "c@other-module"]);
  });

  it("seals a record again where its parts are stored anew: an unedited part stays unedited, an edited one stays edited", () => {
    const attached = applyWrites(item(), planAttach(item(), recipe("1"), { slots: { save: BRING }, changes: [] }, newId));
    const rec = Object.values(recipeRecords(attached))[0];
    const [activityId] = Object.keys(rec.parts.activities), [effectId] = Object.keys(rec.parts.effects);
    const sealed = { ...attached, flags: { "midi-qol": { ...midi(attached), recipes: { [Object.keys(recipeRecords(attached))[0]]: sealRecord(attached, rec) } } } } as Stored;
    // Stored elsewhere: the effect gains another module's flag there
    const elsewhere = JSON.parse(JSON.stringify(sealed)) as Stored;
    const effect = (elsewhere.effects as Stored[]).find(e => e._id === effectId)!;
    effect.flags = { ...(effect.flags as Stored), other: { added: true } };
    const again = Object.values(resealedRecords(sealed, elsewhere))[0];
    expect(again.parts.effects[effectId].hash).not.toBe(Object.values(recipeRecords(sealed))[0].parts.effects[effectId].hash);
    expect(planDetach({ ...elsewhere, flags: { "midi-qol": { ...midi(elsewhere), recipes: { [Object.keys(recipeRecords(sealed))[0]]: again } } } } as Stored, Object.keys(recipeRecords(sealed))[0]).kept).toEqual([]);
    // Edited before it was stored again: its seal is left, so it still reads as edited
    const editedBefore = JSON.parse(JSON.stringify(sealed)) as Stored;
    ((editedBefore.system as Stored).activities as Record<string, Stored>)[activityId].name = "Mine now";
    expect(Object.values(resealedRecords(editedBefore, editedBefore))[0].parts.activities[activityId].hash).toBe(Object.values(recipeRecords(sealed))[0].parts.activities[activityId].hash);
  });
});
