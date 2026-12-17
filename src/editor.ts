import { EntryEditor, registerEntryEditorControls } from "./EntryEditor.js";
import { registerSentenceInline } from "./sentenceInline.js";
import { registerItemAutomationSection } from "./itemAutomationSection.js";
import { registerCardContributors } from "./cardServices.js";
import { registerRuleChoices } from "./ruleChoices.js";
import { registerRunRecord } from "./runRecord.js";
import { recipesApi, registerRecipeLibrary } from "./recipeItems.js";

/** The item view's services and contributors, its window on midi's API, its buttons on the sheets */
export async function start() {
  registerSentenceInline();
  // The window's partials (its templates name each other): there before it can be opened
  await foundry.applications.handlebars.loadTemplates([
    "modules/midi-qol-editor/templates/entryPane.hbs",
    "modules/midi-qol-editor/templates/sentenceRow.hbs",
    "modules/midi-qol-editor/templates/pickerGroup.hbs",
    "modules/midi-qol-editor/templates/ruleSentence.hbs",
    "modules/midi-qol-editor/templates/useBlock.hbs",
    "modules/midi-qol-editor/templates/launch.hbs",
    "modules/midi-qol-editor/templates/homePane.hbs",
    "modules/midi-qol-editor/templates/activityCard.hbs",
    "modules/midi-qol-editor/templates/cardFields.hbs",
    "modules/midi-qol-editor/templates/automationNotes.hbs",
    "modules/midi-qol-editor/templates/settings.hbs",
    "modules/midi-qol-editor/templates/itemAutomation.hbs",
    "modules/midi-qol-editor/templates/editorSection.hbs",
    "modules/midi-qol-editor/templates/recipeReview.hbs"
  ]);
  registerRunRecord();
  registerCardContributors();
  registerRuleChoices();
  registerEntryEditorControls();
  registerItemAutomationSection();
  registerRecipeLibrary();
  const apps = (globalThis as unknown as { MidiQOL: { apps: { EntryEditor?: unknown, Recipes?: unknown } } }).MidiQOL.apps;
  apps.EntryEditor = EntryEditor;
  apps.Recipes = recipesApi;
}
