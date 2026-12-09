import type { EntryCheck } from "./midi.js";

/*
 * What became of each rule the last times its event came up on this client (midi's `midi-qol.entryChecked`): kept for
 * the item view's last runs, in memory only, the latest few hundred.
 */

const MAX_CHECKS = 300;
const checks: EntryCheck[] = [];
const listeners: ((check: EntryCheck) => void)[] = [];

/** The recorded checks, oldest first */
export function entryChecks(): readonly EntryCheck[] { return checks; }

/** Told each check as it is recorded */
export function onEntryCheck(listener: (check: EntryCheck) => void) { listeners.push(listener); }

export function registerRunRecord() {
  Hooks.on("midi-qol.entryChecked", check => {
    checks.push(check);
    if (checks.length > MAX_CHECKS) checks.splice(0, checks.length - MAX_CHECKS);
    for (const listener of listeners) listener(check);
  });
}
