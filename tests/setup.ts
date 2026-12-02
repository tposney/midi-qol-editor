import { engineWho, storedWhoName } from "../../midi-qol-next/src/module/lib/entries/names.js";

// The pure code under test calls only midi's naming helpers: MidiQOL.editorSupport with those lets its modules load
(globalThis as unknown as { MidiQOL: unknown }).MidiQOL = { editorSupport: { engineWho, storedWhoName } };
