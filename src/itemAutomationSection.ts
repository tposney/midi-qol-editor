import { CONFIG_PARTS, i18n, registerConfigPart, setRulesTabView } from "./midi.js";
import { canEditEntries, EntryEditor, toEvents } from "./EntryEditor.js";

/*
 * An item's Automation tab in its Midi QOL settings: midi's automation as entry editor sentences, so an item automated
 * only by entries doesn't look empty, Edit opening the editor. The item sheet's Midi rules tab is the same view of the
 * complete item (every activity and effect, midi's or not).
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

/** The item sheet's Midi rules tab: the automation view; Edit, or anything in it, swaps the sheet for the item view (at the rule clicked) */
async function drawTab(item: Item.Implementation, tab: HTMLElement, sheet: Parameters<typeof toEvents>[0]) {
  const editor = new EntryEditor(item as unknown as ItemDoc);
  tab.innerHTML = await foundry.applications.handlebars.renderTemplate(TEMPLATE, { ...editor.summary(true), canEdit: canEditEntries(item) });
  const ruleAt = (target: EventTarget | null) => {
    const row = target instanceof HTMLElement ? target.closest<HTMLElement>("[data-home][data-index]") : null;
    const home = row ? editor.ed.homes[Number(row.dataset.home)] : undefined;
    const entry = home?.drafts[Number(row?.dataset.index)]?.entry;
    return home?.document.uuid && entry ? { uuid: home.document.uuid, id: entry.id } : undefined;
  };
  tab.querySelector(".midi-qol-item-automation")?.addEventListener("click", event => {
    event.preventDefault();
    toEvents(sheet, item as unknown as Parameters<typeof toEvents>[1], ruleAt(event.target));
  });
}

export function registerItemAutomationSection() {
  setRulesTabView(drawTab);
  registerConfigPart("midi-qol-editor.automation", { order: CONFIG_PARTS.rules, rulesView: true,
    applies: doc => doc instanceof Item && !!summaryOf(doc as Item.Implementation),
    build: doc => automationPart(doc as Item.Implementation) });
}
