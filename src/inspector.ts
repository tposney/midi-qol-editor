import { i18n, mountConditionRows } from "./midi.js";

/*
 * The inspector: a rule's outline (midi's, drawn by mountEntries: the keys the rule has, as its JSON) with the editor's
 * own controls on midi's fields: each condition as midi's builder rows, a choice's options as rows. midi's fields are
 * kept (hidden) and written to, never remade.
 */

/** A choice's options as rows (a value and its label), kept in midi's own field (typed "value: label, ...") */
function optionsTable(body: HTMLElement): void {
  const input = body.querySelector<HTMLInputElement>('input[data-entries-field="choose.options"]');
  if (!input || !input.value.trim() || input.hidden) return;
  const rows = input.value.split(",").map(item => item.trim()).filter(Boolean).map(item => {
    const at = item.indexOf(":");
    return at > 0 ? [item.slice(0, at).trim(), item.slice(at + 1).trim()] : [item, ""];
  });
  const table = document.createElement("div");
  table.className = "midi-qol-insp-options";
  const write = () => {
    const now = Array.from(table.querySelectorAll<HTMLElement>(".midi-qol-insp-option")).map(row => {
      const [value, label] = Array.from(row.querySelectorAll("input")).map(i => i.value.trim().replace(/,/g, " "));
      return value ? (label ? `${value}: ${label}` : value) : "";
    }).filter(Boolean);
    input.value = now.join(", ");
    input.dispatchEvent(new Event("change", { bubbles: true }));
  };
  const addRow = (value = "", label = "") => {
    const row = document.createElement("div");
    row.className = "midi-qol-insp-option";
    for (const text of [value, label]) {
      const field = document.createElement("input");
      field.type = "text";
      field.value = text;
      field.addEventListener("change", event => { event.stopPropagation(); write(); });
      row.append(field);
    }
    const remove = document.createElement("button");
    remove.type = "button";
    remove.innerHTML = '<i class="fa-solid fa-trash"></i>';
    remove.setAttribute("aria-label", i18n("midi-qol.EntryEditor.Remove"));
    remove.addEventListener("click", () => { row.remove(); write(); });
    row.append(remove);
    table.append(row);
    return row;
  };
  for (const [value, label] of rows) addRow(value, label);
  const add = document.createElement("button");
  add.type = "button";
  add.className = "midi-qol-insp-option-add";
  add.innerHTML = `<i class="fa-solid fa-plus"></i> ${i18n("midi-qol.EntryEditor.Choice.add")}`;
  add.addEventListener("click", () => { add.before(addRow()); (add.previousElementSibling?.querySelector("input") as HTMLInputElement | null)?.focus(); });
  table.append(add);
  input.hidden = true;
  input.after(table);
}

/** Each condition (the rule's, an action's) as midi's builder rows, written into midi's own field (its builder and code buttons kept beside it) */
function conditionRows(body: HTMLElement, parent: Actor | Item | null, scope?: readonly string[]): void {
  for (const input of Array.from(body.querySelectorAll<HTMLTextAreaElement>('textarea[data-entries-field="if"]'))) {
    conditionRowsOf(input, parent, document.activeElement === input, scope);
  }
}

/** Each condition's rows as last arranged (by where it is in the rule): the pane is drawn again at every change */
const keptRows = new Map<string, { tree?: unknown }>();

function conditionRowsOf(input: HTMLTextAreaElement, parent: Actor | Item | null, focused: boolean, scope?: readonly string[]): void {
  const group = input.closest<HTMLElement>(".midi-qol-entries-condition");
  if (!group || input.hidden) return;
  const rows = document.createElement("div");
  const at = `${input.dataset.entriesAt ?? ""}.${input.dataset.entriesField ?? ""}`;
  const keep = keptRows.get(at) ?? keptRows.set(at, {}).get(at);
  void mountConditionRows(rows, { value: input.value, label: i18n("midi-qol.EntryEditor.Field.if"), parent, scope, keep, onChange: value => {
    input.value = value;
    input.dispatchEvent(new Event("change", { bubbles: true }));
  } }).then(() => { if (focused && rows.isConnected) rows.querySelector<HTMLElement>("select, input, button")?.focus(); });
  input.hidden = true;
  group.classList.add("midi-qol-insp-condition");
  group.prepend(rows);
}

/**
 * The editor's controls on a rule's drawn outline
 * @param root what mountEntries drew (its `arranged` callback's)
 * @param parent the document a condition's lists are drawn from (its item or actor)
 * @param scope the rule's events: the condition phrases offered there
 */
export function arrangeInspector(root: HTMLElement, parent: Actor | Item | null = null, scope?: readonly string[]): void {
  conditionRows(root, parent, scope);
  optionsTable(root);
}
