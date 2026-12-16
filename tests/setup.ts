import { engineWho, storedWhoName } from "../../midi-qol-next/src/module/lib/entries/names.js";
import { branchKeys } from "../../midi-qol-next/src/module/lib/entries/branches.js";

// The pure code under test calls only midi's naming helpers: MidiQOL.internals with those, every other name there but
// doing nothing (the editor's midi.ts refuses a name midi doesn't have)
const have: Record<string, unknown> = { engineWho, storedWhoName };
(globalThis as unknown as { MidiQOL: unknown }).MidiQOL = { entries: { branchKeys }, internals: new Proxy(have, { has: () => true, get: (target, name) => target[String(name)] ?? (() => undefined) }) };
