import type {} from "@midi-qol/types";
import type { MidiInternals } from "@midi-qol/internals";

/*
 * midi's own functions the editor is built on (MidiQOL.internals): there once midi has set up, which is when this
 * loads. Kept by hand: a name the editor comes to need is added to midi's api/internals.ts and here (the type says
 * when one is missing there); when midi drops or changes one, both versions rise (midi-qol-editor.ts).
 */
const given = (globalThis as unknown as { MidiQOL: { internals: MidiInternals } }).MidiQOL.internals;
/** midi's internals; asking for one this midi doesn't have (a midi older than this editor) says so, rather than failing where it is first called */
export const support: MidiInternals = new Proxy(given, {
  get(target, name, receiver) {
    if (typeof name === "string" && !(name in target)) throw new Error(`Midi QOL Editor needs Midi QOL's internals.${name}, which this Midi QOL doesn't have: update Midi QOL`);
    return Reflect.get(target, name, receiver) as unknown;
  }
});
export const {
  isOwnSheet,
  CONFIG_PARTS,
  actionLabel,
  actionProblems,
  activityOvertimeEntries,
  addWorldTerm,
  adoptOverlay,
  applyingActivity,
  ask,
  askTermWords,
  automationNotes,
  canEditEntries,
  conditionInWords,
  conditionText,
  configOptions,
  configSchema,
  contributedEventText,
  defineService,
  describeRuleFor,
  drawRulesSummary,
  editorSections,
  engineWho,
  entries,
  entriesOfDocument,
  entryHomeOf,
  entryRoot,
  entrySentence,
  eventRecord,
  i18n,
  isActivity,
  isReactionRule,
  itemOfEffect,
  matchesRole,
  mergeOverlay,
  mountConditionRows,
  mountEntries,
  onUseConversion,
  onUseMacroOptions,
  optionList,
  overlayBase,
  overlayModeOf,
  overlayNoteFor,
  overlayReach,
  overlaySummary,
  overlayRemovedParts,
  overlaysOn,
  overtimeEntries,
  recipe,
  recipeHint,
  recipeLabel,
  recipesFor,
  recognisedTrigger,
  register,
  registerConfigPart,
  registeredEvents,
  formatRuleText,
  parseRuleText,
  reportServiceProblem,
  ruleFor,
  rulesInWords,
  sectionValues,
  setOverlayChange,
  setOverlayOpener,
  setRulesOpener,
  setRulesTabView,
  specialDurationChoices,
  storedWhoName,
  termName,
  triggerGroups,
  triggerTypeOf,
  triggersFor,
  unusedRuleFor,
  workingItem,
  writeOverlayFrom
} = support;
export const MODULE_ID = "midi-qol";
/** midi's condition builder (its window's own members are not in the declarations) */
export const ConditionBuilder = support.ConditionBuilder as unknown as new (options: ConstructorParameters<typeof support.ConditionBuilder>[0]) => { render(options: object): unknown };
export type {
  ConfigField,
  EditorSection,
  EditorSectionView,
  Entry,
  EntryAction,
  EntryCheck,
  EntryDocument,
  EntryHome,
  EntryWho,
  FieldOption,
  OverlayMarks,
  OverlayMode,
  OverlaySummary,
  RulesGroup
} from "@midi-qol/internals";
