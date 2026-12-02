/*
 * Midi QOL Editor: the item view (an item's rules, activities and effects as sentences, edited in one window). It is
 * built on midi's internals (MidiQOL.editorSupport), which are there once midi has set up: the editor is loaded then.
 */
Hooks.once("midi-qol.setup", () => {
  void import("./editor.js").then(editor => editor.start(), err => console.error("midi-qol-editor | not loaded", err));
});
