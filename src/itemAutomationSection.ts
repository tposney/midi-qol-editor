import { CONFIG_PARTS, i18n, registerConfigPart } from "./midi.js";
import { canEditEntries, EntryEditor } from "./EntryEditor.js";

/*
 * An item's Automation tab in its Midi QOL settings: midi's automation as entry editor sentences, so an item automated
 * only by entries doesn't look empty, Edit opening the editor.
 */

const TEMPLATE = "modules/midi-qol-editor/templates/itemAutomation.hbs";

type ItemDoc = ConstructorParameters<typeof EntryEditor>[0];
const summaryOf = (item: Item.Implementation) => new EntryEditor(item as unknown as ItemDoc).summary();

async function automationPart(item: Item.Implementation) {
  const summary = summaryOf(item);
  if (!summary) return undefined;
  const content = await foundry.applications.handlebars.renderTemplate(TEMPLATE, { ...summary, canEdit: canEditEntries(item) });
  const fieldset = document.createElement("fieldset");
  fieldset.innerHTML = content;
  fieldset.querySelector("[data-midi-open-entries]")?.addEventListener("click", () => {
    void new EntryEditor(item as unknown as ItemDoc, { view: "sentence" }).render({ force: true });
  });
  return { fieldset, label: i18n("midi-qol.ItemAutomation.Title"), on: true, toggle: false };
}

export function registerItemAutomationSection() {
  registerConfigPart("midi-qol-editor.automation", { order: CONFIG_PARTS.rules, rulesView: true,
    applies: doc => doc instanceof Item && !!summaryOf(doc as Item.Implementation),
    build: doc => automationPart(doc as Item.Implementation) });
}
