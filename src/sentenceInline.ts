import { support } from "./midi.js";

/*
 * Inline sentence editing: in midi's rules shown as sentences, an opened action reads as its sentence with each
 * field's own input where its template names it (midi's outline draws the keys the sentence doesn't place).
 */

type Drawer = NonNullable<Parameters<typeof support.setSentenceDrawer>[0]>;
type Piece = Parameters<Drawer>[0]["pieces"][number];

const fieldsOf = (pieces: Piece[]): string[] => pieces.flatMap(piece => piece.optional ? fieldsOf(piece.optional) : piece.field ? [piece.field] : []);

const drawSentence: Drawer = ({ pieces, shows, input }) => {
  // Every field the sentence names must have an input of its own, or the outline draws the action
  if (!fieldsOf(pieces).every(name => input(name))) return undefined;
  const line = document.createElement("div");
  line.className = "midi-qol-entries-inline";
  const placed = new Set<string>();
  const add = (list: Piece[]) => {
    for (const piece of list) {
      const drawn = piece.field ? input(piece.field) : undefined;
      // A part worded for a blank field ({field!}) is drawn only while it is; the others always, to be filled in
      if (piece.optional) { if (!piece.optional.some(p => p.blank) || shows(piece.optional)) add(piece.optional); }
      else if (piece.blank || (piece.field && placed.has(piece.field))) continue;
      else if (!piece.field || !drawn) line.append(piece.text ?? "");
      else {
        placed.add(piece.field);
        const named = drawn.element.matches("[name]") ? drawn.element : drawn.element.querySelector("[name]");
        named?.setAttribute("aria-label", drawn.label);
        if (named instanceof HTMLInputElement && named.type === "text") {
          named.placeholder = drawn.label;
          named.size = Math.max(named.value.length, drawn.label.length, 3) + 1;
        }
        drawn.element.dataset.tooltip = drawn.label;
        line.append(drawn.element);
      }
    }
  };
  add(pieces);
  return { line, drawn: [...placed] };
};

export function registerSentenceInline(): void {
  support.setSentenceDrawer(drawSentence);
}
