import { i18n } from "./midi.js";

/*
 * The inspector: a rule's form (midi's, drawn by mountEntries) arranged in the order its sentence reads. midi's fields
 * and controls are moved, never remade, into steps: when, condition, ask, do, who, more. A closed step says what it
 * holds; a step with nothing set starts closed.
 */

export type Step = "when" | "if" | "ask" | "do" | "who" | "more";
const ORDER: readonly Step[] = ["when", "if", "ask", "do", "who", "more"];
/** A field's step, by the first part of its name; the rest are "more" */
const STEP_OF: Record<string, Step> = { on: "when", distance: "when", if: "if", choose: "ask", offer: "ask", who: "who" };
const TITLE: Record<Step, string> = {
  when: "midi-qol.Sentence.When", if: "midi-qol.EntryEditor.Field.if", ask: "midi-qol.EntryEditor.Field.choose",
  do: "midi-qol-editor.Step.do", who: "midi-qol.EntryEditor.Field.who", more: "midi-qol.Entries.Form.More"
};

const valueOf = (root: ParentNode, field: string): string => {
  const input = root.querySelector<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>(`[data-entries-field="${field}"]`);
  if (!input) return "";
  if (input instanceof HTMLSelectElement) return input.value ? input.selectedOptions[0]?.textContent?.trim() ?? "" : "";
  return String(input.value ?? "").trim();
};

const isEmpty = (group: HTMLElement): boolean => Array.from(group.querySelectorAll<HTMLElement>("[data-entries-field]")).every(input => {
  if (input instanceof HTMLInputElement && input.type === "checkbox") return !input.checked;
  const value = (input as unknown as { value?: unknown }).value;
  return Array.isArray(value) ? !value.length : value === undefined || value === null || String(value) === "";
});

/** A step's groups with nothing set go under More (midi's own fold), its first field kept in view; a group that only wraps the step's fields loses its frame */
function foldEmpty(body: HTMLElement): void {
  const groups: HTMLElement[] = [];
  for (const child of Array.from(body.children) as HTMLElement[]) {
    if (child.matches("fieldset.midi-qol-entries-sub") && body.children.length <= 2) {
      child.classList.add("midi-qol-insp-flat");
      groups.push(...Array.from(child.children).filter((c): c is HTMLElement => c instanceof HTMLElement && c.tagName !== "LEGEND"));
    } else groups.push(child);
  }
  const empty = groups.slice(1).filter(group => group.matches(".form-group") && isEmpty(group));
  if (!empty.length) return;
  const more = document.createElement("details");
  more.className = "midi-qol-entries-more";
  const summary = document.createElement("summary");
  summary.textContent = i18n("midi-qol.Entries.Form.More");
  empty[0].before(more);
  more.append(summary, ...empty);
}

/** A choice's options as rows (a value and its label), kept in midi's own field (typed "value: label, ...") */
function optionsTable(body: HTMLElement): void {
  const input = body.querySelector<HTMLInputElement>('input[data-entries-field="choose.options"]');
  const group = input?.closest<HTMLElement>(".form-group");
  if (!input || !group || !input.value.trim()) return;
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
  // The rows say how options are typed: the label keeps its name only
  const label = group.querySelector<HTMLElement>(":scope > label");
  if (label) label.textContent = (label.textContent ?? "").replace(/\s*\(.*$/, "");
}

/**
 * Arrange a mounted rule form into steps
 * @param pane where mountEntries drew the rule
 * @param words the rule's when and condition in words (its sentence's)
 * @param open the steps the reader opened or closed (kept between draws): "+step" / "-step"
 * @param lead what goes first in the when step (the trigger's own controls)
 */
export function arrangeInspector(pane: HTMLElement, words: { when: string, if: string }, open: Set<string>, lead?: HTMLElement | null): void {
  const card = pane.querySelector<HTMLElement>(".midi-qol-entries-entry");
  if (!card || card.querySelector(":scope > .midi-qol-insp-step")) return;
  const parts = new Map<Step, HTMLElement[]>(ORDER.map(step => [step, []]));
  for (const child of Array.from(card.children) as HTMLElement[]) {
    if (child.tagName === "LEGEND") continue;
    const first = child.querySelector<HTMLElement>("[data-entries-field]");
    const step: Step = child.classList.contains("midi-qol-entries-actions") ? "do" : STEP_OF[(first?.dataset.entriesField ?? "").split(".")[0]] ?? "more";
    parts.get(step)!.push(child);
  }
  const actions = card.querySelectorAll(":scope > .midi-qol-entries-actions > .midi-qol-entries-action, :scope > .midi-qol-entries-actions > .midi-qol-entries-sentence").length;
  const summary: Record<Step, string> = {
    when: words.when, if: valueOf(card, "if") ? words.if : "",
    ask: valueOf(card, "choose.kind") ? [valueOf(card, "choose.label"), valueOf(card, "choose.kind")].filter(Boolean).join(" · ") : valueOf(card, "offer"),
    do: actions ? String(actions) : "", who: valueOf(card, "who.is"),
    more: valueOf(card, "label")
  };
  // Open: what the reader chose; else the sentence's own parts when they hold something
  const startsOpen: Record<Step, boolean> = { when: true, if: !!summary.if, ask: !!valueOf(card, "choose.kind"), do: true, who: false, more: false };
  for (const step of ORDER) {
    const children = parts.get(step)!;
    if (!children.length) continue;
    const details = document.createElement("details");
    details.className = `midi-qol-insp-step midi-qol-insp-${step}`;
    details.open = open.has(`+${step}`) || (!open.has(`-${step}`) && startsOpen[step]);
    const head = document.createElement("summary");
    const title = document.createElement("strong");
    title.textContent = i18n(TITLE[step]);
    const said = document.createElement("span");
    said.textContent = summary[step];
    head.append(title, said);
    const body = document.createElement("div");
    body.className = "midi-qol-insp-body";
    if (step === "when" && lead) body.append(lead);
    body.append(...children);
    if (step !== "do" && step !== "when" && step !== "if") foldEmpty(body);
    if (step === "ask") optionsTable(body);
    details.append(head, body);
    details.addEventListener("toggle", () => {
      open.delete(`+${step}`); open.delete(`-${step}`);
      open.add(`${details.open ? "+" : "-"}${step}`);
    });
    card.append(details);
  }
}
