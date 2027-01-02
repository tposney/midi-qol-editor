import type { INTERNALS_VERSION } from "@midi-qol/internals";
import { injectMidiCompletions } from "./midiCompletions.js";

/*
 * Midi QOL Editor: the item view (an item's rules, activities and effects as sentences, edited in one window). It is
 * built on midi's own functions (MidiQOL.internals), which are there once midi has set up: the editor is loaded then,
 * if midi's are the ones it was built on.
 */

/** MidiQOL.internals.version this build takes its functions from (the type: midi's own, as it was built against) */
const INTERNALS: typeof INTERNALS_VERSION = 1;

type Services = { define(id: string, options: { kind: "contributors", description: string }): unknown };

/**
 * The item view's own contributor services, there from midi's registerServices on (other modules register into them
 * then or later): what an activity type does by itself, common effects, targeting presets, what "Add what it does"
 * makes, an activity's basics fields (cardServices.ts)
 */
Hooks.once("midi-qol.registerServices" as never, ((services: Services) => {
  services.define("midi-qol-editor.activityCards", { kind: "contributors", description: "What an activity type does by itself, read as an entry (the item view's activity card)" });
  services.define("midi-qol-editor.effectPresets", { kind: "contributors", description: "Common effects the item view's \"+ effect\" offers" });
  services.define("midi-qol-editor.targetPresets", { kind: "contributors", description: "Targeting presets the item view offers beyond its own" });
  services.define("midi-qol-editor.addKinds", { kind: "contributors", description: "What the item view's \"Add what it does\" offers beyond its own" });
  services.define("midi-qol-editor.basicsFields", { kind: "contributors", description: "Fields of an activity's basics line beyond activation, duration and uses" });
}) as never);

// midi's completions for the Macro Autocomplete module, registered as this loads: its ready hook may fire before midi sets up
injectMidiCompletions();

Hooks.once("midi-qol.setup", () => {
  const notLoaded = (message: string, err?: unknown) => {
    console.error(`midi-qol-editor | ${message}`, err ?? "");
    Hooks.once("ready", () => { if (game.user?.isGM) ui.notifications?.error(message, { permanent: true }); });
  };
  const have = (globalThis as unknown as { MidiQOL?: { internals?: { version?: number } } }).MidiQOL?.internals?.version;
  if (have !== INTERNALS)
    return notLoaded(`Midi QOL Editor was built for another version of Midi QOL (its internals ${INTERNALS}, this one's ${have ?? "none"}): update both. The editor is not loaded.`);
  void import("./editor.js").then(editor => editor.start())
    .catch((err: unknown) => notLoaded(`Midi QOL Editor is not loaded: ${err instanceof Error ? err.message : String(err)}`, err));
});
