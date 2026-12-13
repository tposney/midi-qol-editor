import { CONFIG_PARTS, i18n, registerConfigPart, setRulesTabView } from "./midi.js";
import { canEditEntries, EntryEditor } from "./EntryEditor.js";

/*
 * An item's Automation tab in its Midi QOL settings: midi's automation as entry editor sentences, so an item automated
 * only by entries doesn't look empty, Edit opening the editor. The item sheet's Midi rules tab is the item view itself.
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

const RULES_WIDTH = 1240;
type TabSheet = { tabGroups?: Record<string, string>, position: { width?: number | null }, setPosition(position: { width: number }): unknown,
  changeTab(tab: string, group: string, options?: object): void, close(options?: object): Promise<unknown> };
/** Each open sheet's rules view (kept across the sheet's redraws: its unsaved edits stay), the width the sheet had, and when the item it shows was last changed */
const tabViews = new WeakMap<object, { editor: EntryEditor, width?: number, seen: number }>();

/** The sheet as wide as the rules view while its Midi rules tab shows, its own width otherwise */
function fitSheet(sheet: TabSheet) {
  const kept = tabViews.get(sheet);
  if (!kept) return;
  const shown = sheet.tabGroups?.primary === "midiRules";
  if (shown && kept.width === undefined) { kept.width = Number(sheet.position.width) || undefined; sheet.setPosition({ width: RULES_WIDTH }); }
  else if (!shown && kept.width !== undefined) { sheet.setPosition({ width: kept.width }); kept.width = undefined; }
}

const newView = (item: Item.Implementation) => new EntryEditor(item as unknown as ItemDoc, { view: "sentence", window: { frame: false, positioned: false } });

/** The item sheet's Midi rules tab: the item view itself, drawn in the tab (no window of its own) */
async function drawTab(item: Item.Implementation, tab: HTMLElement, given: object) {
  const sheet = given as TabSheet;
  const changed = Math.max(...[item, ...item.effects].map(d => Number((d as { _stats?: { modifiedTime?: number | null } })._stats?.modifiedTime) || 0));
  let kept = tabViews.get(sheet);
  // The item changed elsewhere (not this view's own save) and nothing is unsaved here: the view is made again
  if (kept && changed > kept.seen && !kept.editor.unsaved && Date.now() - kept.editor.savedAt > 2000) {
    await kept.editor.close({ discard: true });
    kept.editor = newView(item);
  }
  if (!kept) {
    kept = { editor: newView(item), seen: changed };
    tabViews.set(sheet, kept);
    // The sheet follows its tabs in width, and asks about unsaved rules before it closes
    const changeTab = sheet.changeTab.bind(sheet), close = sheet.close.bind(sheet), views = kept;
    sheet.changeTab = (...args) => { changeTab(...args); fitSheet(sheet); };
    sheet.close = async options => {
      await views.editor.close();
      if (views.editor.rendered) return sheet;
      tabViews.delete(sheet);
      return close(options);
    };
  }
  kept.seen = changed;
  const editor = kept.editor;
  (editor as unknown as { _insertElement(element: HTMLElement): void })._insertElement = element => {
    // As its window's content is: Foundry's standard form
    element.classList.add("standard-form");
    tab.replaceChildren(element);
    // Its own form inside the sheet's: its changes are not the sheet's to submit
    for (const type of ["change", "input", "submit"]) element.addEventListener(type, event => event.stopPropagation());
  };
  if (editor.rendered) tab.replaceChildren(editor.element);
  else await editor.render({ force: true });
  fitSheet(sheet);
}

export function registerItemAutomationSection() {
  setRulesTabView(drawTab);
  registerConfigPart("midi-qol-editor.automation", { order: CONFIG_PARTS.rules, rulesView: true,
    applies: doc => doc instanceof Item && !!summaryOf(doc as Item.Implementation),
    build: doc => automationPart(doc as Item.Implementation) });
}
