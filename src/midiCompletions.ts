// midi's completions for macro-autocomplete: the MidiQOL namespace, workflow, midi's scope fields and args[0]. Kept in
// the editor module (authoring); macro-autocomplete has dnd5e's Activity and Chris Premades' functions itself.

interface CompletionEntry {
  type?: string;
  detail?: string;
  info?: string;
  children?: CompletionNode;
  staticChildren?: CompletionNode;
  instanceChildren?: CompletionNode;
  constructorDetail?: string;
}

/** A workflow token set (TokenDocumentSet): members added, removed and tested as a Token, TokenDocument or uuid */
function tokenSetEntry(info: string): CompletionEntry {
  return {
    type: "property", detail: "TokenDocumentSet",
    info: `${info}. Read it with documents (every member), tokens (the canvas tokens), uuids or count; plain iteration, size and first() give canvas tokens by default in 14.7, TokenDocuments with the tokenDocumentSets setting on (the default from 14.8.0)`,
    children: {
      documents: { type: "property", detail: "TokenDocument5e[]", info: "Every member's TokenDocument, with a canvas token or not" },
      tokens: { type: "property", detail: "Token5e[]", info: "The members' canvas tokens (and midi's own Token for an actor with none)" },
      uuids: { type: "property", detail: "string[]", info: "Every member's TokenDocument uuid" },
      count: { type: "property", detail: "number", info: "How many members, with a canvas token or not" },
      has: { type: "method", detail: "(member) => boolean", info: "Whether a Token, TokenDocument or uuid is a member" },
      add: { type: "method", detail: "(member) => TokenDocumentSet", info: "Add a Token, TokenDocument or uuid" },
      delete: { type: "method", detail: "(member) => boolean", info: "Remove a Token, TokenDocument or uuid" },
      clear: { type: "method", detail: "() => void", info: "Remove every member" },
      difference: { type: "method", detail: "(other: Set) => TokenDocumentSet", info: "Members not in other (matched by document)" },
      union: { type: "method", detail: "(other: Set) => TokenDocumentSet", info: "Members of either set" },
      intersection: { type: "method", detail: "(other: Set) => TokenDocumentSet", info: "Members of both sets" },
      size: { type: "property", detail: "number", info: "How many members iteration gives: those with a canvas token by default in 14.7, every member with tokenDocumentSets on; count is always every member" },
      first: { type: "method", detail: "() => Token5e | TokenDocument5e | undefined", info: "The first member: its canvas token by default in 14.7, its TokenDocument with tokenDocumentSets on; documents[0] or tokens[0] say which" },
    }
  };
}

interface CompletionNode {
  [key: string]: CompletionEntry;
}

const MIDI_COMPLETIONS: CompletionNode = {
  MidiQOL: {
    children: {
      // Workflow classes
      Workflow: {
        type: "class", detail: "class", info: "Main workflow class",
        children: {
          getWorkflow: { type: "function", detail: "(uuid) => Workflow", info: "Get a workflow by its message UUID" },
          workflowFor: { type: "function", detail: "(activity) => Workflow", info: "The workflow of the use an activity belongs to, before its card exists" },
        }
      },
      DamageOnlyWorkflow: { type: "class", detail: "class", info: "Workflow for damage-only rolls" },
      TrapWorkflow: { type: "class", detail: "class", info: "Workflow for trap effects" },
      RollModifierTracker: { type: "class", detail: "class", info: "Tracks roll modifiers (advantage, critical, etc.)" },

      // Item/activity use
      completeItemUse: { type: "function", detail: "(item, config?, dialog?, message?) => Promise<Workflow>", info: "Complete an item use workflow.\n- item: Item or UUID string\n- config.chooseActivity: show dialog to pick activity\n- config.midiOptions: {advantage, disadvantage, critical, fastForward, targetUuids, ...}\nReturns: Workflow or undefined" },
      completeActivityUse: { type: "function", detail: "(activity, usage?, dialog?, message?) => Promise<Workflow>", info: "Complete an activity use workflow.\n- activity: Activity or UUID string\n- usage.midiOptions: {advantage, disadvantage, critical, fastForward, fastForwardAttack, fastForwardDamage, targetUuids, targetsToUse, rollAs, ignoreUserTargets, ...}\nReturns: Workflow or undefined" },

      // Distance and targeting
      getDistance: { type: "function", detail: "(token1, token2, options?) => number", info: "Preferred. Distance between two tokens in grid units, honouring the Distance Measurement setting (default/centre/perimeter) and the fudge factor, so it agrees with midi's own range checks.\n- options.wallsBlock: block if no LOS (default false)\n- options.includeCover: include cover calc (default true)\n- options.includeElevation: include height difference\nReturns: distance, -1 if walls block, or Infinity if the tokens can't be measured (another scene or level, no token); compare with 0 <= d && d <= range" },
      computeDistance: { type: "function", detail: "(token1, token2, options?) => number", info: "Centre-based primitive; prefer getDistance, which also honours perimeter measurement. Compute distance between two tokens in grid units.\n- options.wallsBlock: block if no LOS (default false)\n- options.includeCover: include cover calc (default true)\n- options.includeElevation: include height difference\nReturns: distance, -1 if walls block, or Infinity if the tokens can't be measured (another scene or level, no token); compare with 0 <= d && d <= range" },
      measureTokens: { type: "function", detail: "(token1, token2, options?) => {ok, distance} | {ok: false, reason}", info: "The distance getDistance gives, or why it can't be measured.\n- reason: \"blocked\" (walls), \"differentScene\", \"notDrawn\" (not on the level being viewed), \"noPosition\" (no token), \"noCanvas\"\nTokens, TokenDocuments or uuids" },
      checkDistance: { type: "function", detail: "(t1, t2, distance, options?) => boolean", info: "Check if two tokens are within a given distance.\n- distance: max distance in grid units\n- options.wallsBlock: block if no LOS (default false)\n- options.includeCover: include cover calc (default true)\nReturns: true if distance <= threshold" },
      findNearby: { type: "function", detail: "(disposition, token, distance, options?) => Token[]", info: "Find all tokens within distance matching disposition.\n- disposition: -1=hostile, 0=neutral, 1=friendly, null/\"all\"=any, or array\n- options: {includeIncapacitated, canSee, isSeen, includeToken, maxSize, relative}\n- relative (default true): disposition relative to token\nReturns: Token[]" },
      findNearbyCount: { type: "function", detail: "(disposition, token, distance, options?) => number", info: "Count tokens within distance matching disposition.\n- disposition: -1=hostile, 0=neutral, 1=friendly, null/\"all\"=any, or array\n- options: {includeIncapacitated, canSee, isSeen, includeToken, maxSize, relative}\nReturns: number of matching tokens" },
      checkNearby: { type: "function", detail: "(disposition, token, distance, options?) => boolean", info: "Check if any token is within distance matching disposition.\n- disposition: -1=hostile, 0=neutral, 1=friendly, null/\"all\"=any\n- options: {includeIncapacitated, canSee, isSeen, includeToken, maxSize, relative}\nReturns: true if at least one match found" },
      computeCoverBonus: { type: "function", detail: "(attacker, target, activity?) => number", info: "Compute cover AC bonus for target against attacker.\n- attacker/target: Token or TokenDocument\n- activity: optional, used for ignore-cover checks\nReturns: 0=none, 2=half, 5=three-quarters, Infinity=total" },
      getCoverBonus: { type: "function", detail: "(attacker, target, activity?) => number", info: "The target's cover AC bonus against attacker, as midi applies it: total cover from the Cover Total status, else the larger of the status cover bonus and computeCoverBonus.\nReturns: 0=none, 2=half, 5=three-quarters, Infinity=total" },
      highlightTokens: { type: "function", detail: "(tokens, options?) => {setActive, remove}", info: "Pulsing rings around tokens, seen only by this client (e.g. the tokens a choice applies to).\n- options.color: ring colour (number), default the user's colour\nReturns: setActive(token?) pulses that token brighter (none when omitted); remove() clears the rings. Call remove when done, e.g. in a finally block." },
      checkActivityRange: { type: "function", detail: "(activity, token, targets?, showWarning?) => object", info: "Check if targets are within activity's range.\n- showWarning: display UI warning if out of range (default true)\nReturns: {result, attackingToken, range, longRange}\n- result: \"normal\", \"longRange\", or \"outOfRange\"" },
      selectTargetsFromTemplates: { type: "function", detail: "(templates, selfTokenRef?, ignoreSelf?, AoETargetType?, autoTarget?) => Token[]", info: "Target tokens in template area and update game.user.targets.\n- AoETargetType: \"any\", \"enemy\", \"ally\", \"self\", \"neutral\"\n- autoTarget: \"none\", \"wallsBlock\", \"wallsBlockIgnoreDefeated\", \"wallsBlockIgnoreIncapacitated\", \"walledtemplates\"\nReturns: Token[]" },
      computeTargetsFromTemplates: { type: "function", detail: "(templates, selfTokenRef?, ignoreSelf?, AoETargetType?, autoTarget?) => Token[]", info: "Compute tokens in template area WITHOUT modifying game.user.targets.\n- AoETargetType: \"any\", \"enemy\", \"ally\", \"self\", \"neutral\"\n- autoTarget: \"none\", \"wallsBlock\", \"wallsBlockIgnoreDefeated\", \"wallsBlockIgnoreIncapacitated\"\nReturns: Token[]" },
      requiresTargetConfirmation: { type: "function", detail: "(activity, options) => boolean", info: "Whether using the activity with the current targets would show the target confirmation dialog" },

      // Conditions and effects
      hasCondition: { type: "function", detail: "(actorRef, condition) => 0 | 1", info: "Check if actor/token has a condition.\n- actorRef: Actor, Token, TokenDocument, or UUID string\n- condition: status id (e.g. \"prone\", \"blinded\", \"concentrating\", \"stunned\")\nReturns: 1 if condition exists, 0 if not or immune" },
      checkIncapacitated: { type: "function", detail: "(actorRef?, log?, warn?) => string | false", info: "Check if actor is incapacitated.\n- actorRef: Actor, Token, or UUID string\n- log: log result to console (default true)\n- warn: show UI warning (default false)\nReturns: condition name (e.g. \"dead\", \"unconscious\") or false" },
      createConditionData: { type: "function", detail: "({actor, condition, ...}) => object", info: "Create condition/rollData for evalCondition.\n- Fields: {workflow, target, actor, item, activity, token, extraData, options}\nReturns: object with rollData, damage info, combat state for condition evaluation" },
      getConcentrationEffect: { type: "function", detail: "(actor?, item?) => ActiveEffect | undefined", info: "Get the concentration effect for an actor" },
      addConcentrationDependent: { type: "function", detail: "(actorRef, dependent, item?) => Promise", info: "Add a concentration dependent" },
      createEffects: { type: "function", detail: "({actorUuid, effects, options}) => Promise<boolean>", info: "Create active effects on an actor (runs as GM).\n- actorUuid: actor UUID string\n- effects: array of ActiveEffect.CreateData objects\n- options: {keepId: boolean}\nReturns: true on success, false on failure" },
      removeEffects: { type: "function", detail: "({actorUuid, effects}) => Promise<boolean>", info: "Remove active effects from an actor (runs as GM).\n- actorUuid: actor UUID string\n- effects: array of effect ID strings\nReturns: true on success, false on failure" },
      updateEffects: { type: "function", detail: "({actorUuid, updates}) => Promise", info: "Update effects on an actor by UUID" },
      chooseEffect: { type: "function", detail: "({actor, token?, item?, ...}) => Promise<ActiveEffect | false>", info: "Show dialog to choose which effect to apply from an item.\n- Fields: {actor, token, item, workflow, options}\n- options.chooseAll: auto-apply all without dialog\n- options.timeout: dialog timeout in ms\nReturns: selected ActiveEffect or false" },

      // Damage
      applyTokenDamage: { type: "function", detail: "(damageDetail, totalDamage, targets, item, saves, options?) => Promise<string[]>", info: "Apply damage to a set of tokens, creating damage cards.\n- damageDetail: [{value, type, properties}] array\n- targets/saves: Sets of Tokens or TokenDocuments (a workflow token set works)\n- options: {workflow, superSavers, semiSuperSavers, forceApply, noConcentrationCheck}\nReturns: array of damage card UUIDs" },
      applyTokenDamageMany: { type: "function", detail: "(targetDamages, item, options?) => Promise<string[]>", info: "Apply different damage/healing amounts to multiple targets, producing a single damage card.\n- targetDamages: [{token, damageDetail, totalDamage}] — each entry has its own damage detail and total\n- item: Item responsible for the damage (used for card display)\n- options: {workflow, forceApply, updateOptions}\nReturns: array of damage card UUIDs" },
      createDamageDetail: { type: "function", detail: "({roll, activity, defaultType?}) => DamageDescription[]", info: "Create damage detail from roll results.\n- roll: Roll or Roll[]\n- activity: Activity (for damage type info)\n- defaultType: fallback damage type\nReturns: [{value, type, formula, properties}]" },
      getTraitMult: { type: "function", detail: "(actor, damageType, item, props?) => number", info: "Get damage trait multiplier for an actor.\n- damageType: e.g. \"fire\", \"slashing\", \"healing\"\n- props: string[] of damage properties (e.g. \"mgc\")\nReturns: -1=healing, 0=immune, 0.5=resistant, 1=normal, 2=vulnerable" },
      modifyDamageBy: { type: "function", detail: "({damageItem, value, multiplier?, type?, reason?}) => object", info: "Modify damage during isDamaged macro pass only.\n- damageItem: DamageListEntry from workflow\n- value: amount to add/subtract\n- multiplier: optional damage multiplier\n- type/reason: for logging\nReturns: damage modification object" },

      // Rolls
      addRollTo: { type: "function", detail: "(roll, bonusRoll) => Roll", info: "Add a bonus roll to another roll; rolls with dice must already be rolled" },
      addRollToAsync: { type: "function", detail: "async (roll, bonusRoll) => Roll", info: "Add a bonus roll to another roll, rolling either first if needed" },
      doConcentrationCheck: { type: "function", detail: "(actor, saveDC) => Promise<Roll>", info: "Perform a concentration check" },
      playerWaits: {
        type: "object", info: "Waits on players, shown to the GM in the player list with choices to answer for them (see MACROS.md, Waiting on Players).",
        children: {
          begin: { type: "function", detail: "(spec) => PlayerWait | undefined", info: "Register a wait on a player: spec { kind, userId, actorUuid?, label, source?, choices: { id: () => value | { label, value } }, onSettled?, keepDialogs? }. The first choice is the default; keepDialogs leaves the player's open roll dialog alone when the GM answers. Returns { id, ref, settled, end(), active }, or undefined for a GM. End it when the player answers." },
          track: { type: "function", detail: "(spec, start: (ref) => Promise) => Promise", info: "begin + your request: start(ref) sends it; resolves with the player's answer or the value of the GM's choice, whichever comes first." },
          claim: { type: "function", detail: "async (ref) => boolean", info: "On the player's client before acting on their answer: false if the GM has already answered for them." },
          settle: { type: "function", detail: "async (id, choice) => boolean", info: "Answer a wait with one of its choices (as the GM's popover does)." },
          known: { type: "function", detail: "() => WaitInfo[]", info: "On a GM: every pending wait." }
        }
      },
      addCardNote: { type: "function", detail: "async (card | uuid | workflow, html, options?) => Promise<ChatMessage | undefined>", info: "Add a note to a midi usage card: a message linked to the card, drawn by it and hidden in the log.\n- options.anchor: buttons, attack, hits, damage, otherDamage, bonusDamage, utility, saves, top, bottom (default bottom)\n- options.position: before, prepend, append, after (default append)\n- options.key: adding again with the same key replaces your earlier note\n- options.visibility: all, gm, owner; or options.whisper (user ids)\n- options.label, cssClass, sort\n- options.kind, options.data: drawn by the renderer registered for kind (registerCardNoteRenderer); html is the fallback\nhtml may hold links, inline rolls and enricher text." },
      removeCardNote: { type: "function", detail: "async (card | uuid | workflow, key) => Promise<number>", info: "Remove the notes with this key that you may delete" },
      registerCardNoteRenderer: { type: "function", detail: "(kind, renderer) => void", info: "Draw card notes of this kind with your function: renderer({ note, card, data, messages }) => html, called per viewer whenever the card is drawn. messages are the note's own (see cardNoteMessageData). Register on every client at load (a module or world script). A note whose renderer is not registered shows its html." },
      cardNoteMessageData: { type: "function", detail: "(note, role?) => object", info: "Message data making a roll's message belong to a card note: pass as the roll's message data, e.g. actor.rollSkill({ skill }, {}, { data: MidiQOL.cardNoteMessageData(note, \"source\") })." },
      renderLinkedMessage: { type: "function", detail: "async (message) => string", info: "A message as a card draws it (dnd5e's summary), or \"\" if this viewer may not see it or it is shown in the log instead." },
      visibleRollTotal: { type: "function", detail: "(message) => number | undefined", info: "A message's roll total if this viewer may see it (not private to others, hidden, or obscured by midi's Blind roll display), else undefined." },
      contestedRoll: { type: "function", detail: "(data) => Promise<{result, rolls}>", info: "Perform a contested roll between two actors.\n- data.source/target: {rollType, ability, token, rollOptions}\n- rollType: \"test\" (ability check), \"save\", \"skill\"\n- data.success/failure/drawn: callback functions\nReturns: {result: number (+source wins, -target wins, 0=draw), rolls}" },
      displayDSNForRoll: { type: "function", detail: "(rolls?, rollType?, rollMode?) => Promise", info: "Display Dice So Nice 3D dice animation" },
      sumRolls: { type: "function", detail: "(rolls?, countHealing?) => number", info: "Sum roll results.\n- countHealing: how healing and temporary hit point rolls count: \"positive\" (default), \"negative\", \"ignore\", \"negativeIgnoreTemp\", \"positiveIgnoreTemp\"" },
      damageTotals: { type: "object", detail: "{ amounts, healingAdjusted, healingAdjustedRolls, byCategory, sumRolls }", info: "Figures worked out from a damage entry or a use's rolls; they work on a copy of an entry too.\n- amounts(calculatedDamages): { amount, healing, temp, vitality, tempMax }\n- healingAdjusted(damageItem | calculatedDamages): damage plus healing (negative), not limited to the creature's hit points\n- healingAdjustedRolls(rolls): rolls summed with healing negative, temporary hit points left out\n- byCategory(damageItem): the lists by midi's category (defaultDamage, otherDamage, bonusDamage, raw..., combinedDamage)" },
      computeAbilityAdvantage: { type: "function", detail: "(actor, ability) => string | null", info: "Compute advantage/disadvantage for ability roll" },
      computeSkillAdvantage: { type: "function", detail: "(actor, skill) => string | null", info: "Compute advantage/disadvantage for skill roll" },
      computeToolAdvantage: { type: "function", detail: "(actor, tool) => string | null", info: "Compute advantage/disadvantage for tool check" },

      // Token/actor helpers
      tokenForActor: { type: "function", detail: "(actor) => Token | undefined", info: "Get the first token for an actor" },
      actorFromUuid: { type: "function", detail: "(uuid?) => Actor | null", info: "Get actor from UUID string" },
      playerFor: { type: "function", detail: "(target?) => User | null", info: "Get the player controlling a token" },
      playerForActor: { type: "function", detail: "(actor?) => User | undefined", info: "Get the player controlling an actor" },
      getTokenPlayerName: { type: "function", detail: "(token, checkGM?) => string", info: "Get the player name controlling a token" },
      raceOrType: { type: "function", detail: "(entity) => string", info: "Get race (PCs) or creature type (NPCs)" },
      sizeNumeric: { type: "function", detail: "(size: string) => number | undefined", info: "Get numerical size index (0=tiny, 1=sm, 2=med, 3=lg, 4=huge, 5=grg). Accepts short keys (\"sm\", \"lg\") or long names (\"Small\", \"Large\"), case insensitive." },
      typeOrRace: { type: "function", detail: "(entity) => string", info: "Get creature type (NPCs) or race (PCs)" },
      canSee: { type: "function", detail: "(token, target) => boolean", info: "Check if token can see target (sight-based detection only).\n- token/target: Token, TokenDocument, or UUID string\nReturns: true if token has line of sight to target" },
      canSense: { type: "function", detail: "(token, target, validModes?) => boolean", info: "Check if token can detect target via detection modes.\n- validModes: [\"all\"] (default), or specific modes:\n  \"basicSight\", \"lightPerception\", \"blindsight\", \"darkvision\", \"tremorsense\", \"truesight\"\nReturns: true if any valid mode detects target" },
      canSenseModes: { type: "function", detail: "(token, target, validModes?) => string[]", info: "Get detection modes token can use to sense target" },
      getOrCreateTokenForActor: { type: "function", detail: "(actor?) => Token | undefined", info: "Get or create a token for an actor" },
      moveToken: { type: "function", detail: "(tokenRef, newCenter, options?) => Promise", info: "Move a token to a new position (runs as GM). Uses Foundry's TokenDocument.move() for proper hook/region support.\n- tokenRef: Token, TokenDocument, or UUID string\n- newCenter: {x, y, elevation?} canvas center coordinates; elevation in grid units (default: unchanged)\n- options: {animate?, teleport?, ignoreWalls?, ignoreTokens?, autoRotate?}\n  animate: animate the movement (default true); false = instant but still checks walls/tokens\n  teleport: instant move, ignores walls and tokens (default false)\n  ignoreWalls: ignore wall collisions (default false)\n  ignoreTokens: ignore token blocking (default false)\n  autoRotate: rotate token to face movement direction (default false)" },
      moveTokenAwayFromPoint: { type: "function", detail: "(targetRef, distance, point, options?) => Promise", info: "Push a token away from a point (runs as GM). Uses Foundry's TokenDocument.move() for proper hook/region support.\n- targetRef: Token, TokenDocument, or UUID string\n- distance: distance to push in grid units\n- point: {x, y} origin point to push away from\n- options: {animate?, teleport?, ignoreWalls?, ignoreTokens?, autoRotate?}\n  animate: animate the movement (default true)\n  teleport: instant move, ignores walls and tokens (default false)\n  ignoreWalls: ignore wall collisions (default false)\n  ignoreTokens: ignore token blocking (default false)\n  autoRotate: rotate token to face movement direction (default false)" },
      teleportToken: { type: "function", detail: "(tokenRef, destination) => Promise", info: "Teleport a token instantly (runs as GM). Supports cross-scene teleportation.\n- tokenRef: Token, TokenDocument, or UUID string\n- destination: {x, y, elevation?, sceneUuid?}\n  x, y: center coordinates on destination scene\n  elevation: elevation in grid units (optional)\n  sceneUuid: destination scene UUID (omit for same scene)" },

      // Action economy
      hasUsedReaction: { type: "function", detail: "(actor) => boolean", info: "Check if reaction has been used this turn" },
      hasUsedBonusAction: { type: "function", detail: "(actor) => boolean", info: "Check if bonus action has been used this turn" },
      setReactionUsed: { type: "function", detail: "(actor, active?) => Promise", info: "Mark reaction as used (or remove if false)" },
      setBonusActionUsed: { type: "function", detail: "(actor) => Promise", info: "Mark bonus action as used" },
      removeReactionUsed: { type: "function", detail: "(actor, force?) => Promise", info: "Remove reaction used flag" },
      removeBonusActionUsed: { type: "function", detail: "(actor, force?) => Promise", info: "Remove bonus action used flag" },
      removeActionUsed: { type: "function", detail: "(actor) => Promise", info: "Remove action used flag" },

      // Over-time effects
      doOverTimeEffect: { type: "function", detail: "(actor, effect, startTurn?, options?) => Promise", info: "Execute an over-time effect" },

      // Conditions helpers
      removeHiddenCondition: { type: "function", detail: "(tokenRef?) => Promise", info: "Remove hidden condition from token" },
      removeInvisibleCondition: { type: "function", detail: "(tokenRef?) => Promise", info: "Remove invisible condition from token" },

      // Undo
      undoMostRecentWorkflow: { type: "function", detail: "() => Promise", info: "Undo the most recent workflow" },
      showUndoQueue: { type: "function", detail: "()", info: "Display the undo queue" },
      getUndoQueue: { type: "function", detail: "() => ChatMessage[]", info: "Get the undo queue" },

      // Macro resolution
      resolveItemMacro: { type: "function", detail: "(item, macroName, macroText, rollData) => Promise", info: "Resolve and execute an item macro" },
      resolveActivityMacro: { type: "function", detail: "(activity, macroName, macroText, rollData) => Promise", info: "Resolve and execute an activity macro" },

      // Condition evaluation
      evalCondition: { type: "function", detail: "(condition, conditionData, options?) => any", info: "Evaluate a condition expression using roll data.\n- condition: formula string with @references, number, or boolean\n- conditionData: rollData object (from createConditionData)\n- options: {errorReturn (default false), async (default false)}\nReturns: evaluated result (boolean/number), or Promise if async" },
      evalAllConditions: { type: "function", detail: "(actorRef, flag, conditionData) => Promise<boolean>", info: "Evaluate all conditions for a flag" },

      // Settings and config
      configSettings: { type: "function", detail: "() => object", info: "Get current midi-qol configuration settings" },
      checkRule: { type: "function", detail: "(rule) => any", info: "Get the value of a configured rule" },
      safeGetGameSetting: { type: "function", detail: "(scope, key) => any", info: "Safely get a game setting" },

      // Vitality system
      hasVitalitySystem: { type: "function", detail: "(actor?) => boolean", info: "Check if actor uses vitality system" },
      getVitalityItem: { type: "function", detail: "(actor?) => Item | undefined", info: "Get the vitality item for an actor" },
      getVitalityValue: { type: "function", detail: "(actor?) => number | undefined", info: "Get current vitality value" },
      getVitalityMax: { type: "function", detail: "(actor?) => number | undefined", info: "Get max vitality value" },

      // Origin / item resolution
      getItemFromEffectOrigin: { type: "function", detail: "(origin: string) => Item | undefined", info: "Resolve an effect's origin to the source Item, traversing concentration and other ActiveEffect chains. Handles recursive origins with cycle detection." },

      // Misc
      showItemInfo: { type: "function", detail: "(item) => Promise<ChatMessage>", info: "Show item information in chat" },
      getChanges: { type: "function", detail: "(actorOrItem, key) => ActiveEffect[]", info: "Get effects that modify a specific key" },
      addDependent: { type: "function", detail: "(document, dependent) => void", info: "Add a dependent to a document" },

      // Localization
      i18n: { type: "function", detail: "(key) => string", info: "Localize a string key" },
      i18nFormat: { type: "function", detail: "(key, data?) => string", info: "Localize and format a string key" },

      // Logging
      debug: { type: "function", detail: "(...args) => void", info: "Log debug message (only when debug enabled)" },
      log: { type: "function", detail: "(...args) => void", info: "Log normal message" },
      warn: { type: "function", detail: "(...args) => void", info: "Log warning message" },
      error: { type: "function", detail: "(...args) => void", info: "Log error message" },
    }
  },

  workflow: {
    type: "variable", detail: "Workflow", info: "The midi-qol workflow instance",
    children: {
      tracker: {
        type: "property", detail: "RollModifierTracker", info: "The attack roll modifier tracker",
        children: {
          advantage: {
            type: "property", detail: "AdvantageDisadvantageTracker", info: "Advantage sub-tracker",
            children: {
              add: { type: "method", detail: "(source?, displayName?)", info: "Add a source of advantage" },
              clear: { type: "method", detail: "()", info: "Clear active state" },
              suppress: { type: "method", detail: "(source?, displayName?)", info: "Suppress advantage" },
              setOverride: { type: "method", detail: "(source?, displayName?)", info: "Force advantage, bypassing suppression" },
              clearOverride: { type: "method", detail: "()", info: "Clear override state" },
              reset: { type: "method", detail: "()", info: "Reset all state" },
              isActive: { type: "property", detail: "true | undefined", info: "Computed final state" },
              isAdded: { type: "property", detail: "boolean", info: "Whether at least one source was added" },
              isSuppressed: { type: "property", detail: "boolean", info: "Whether suppressed" },
              hasOverride: { type: "property", detail: "boolean", info: "Whether override is set" },
              get: { type: "property", detail: "{ active, suppressed, override }", info: "Full state snapshot" },
            }
          },
          disadvantage: {
            type: "property", detail: "AdvantageDisadvantageTracker", info: "Disadvantage sub-tracker",
            children: {
              add: { type: "method", detail: "(source?, displayName?)", info: "Add a source of disadvantage" },
              clear: { type: "method", detail: "()", info: "Clear active state" },
              suppress: { type: "method", detail: "(source?, displayName?)", info: "Suppress disadvantage" },
              setOverride: { type: "method", detail: "(source?, displayName?)", info: "Force disadvantage, bypassing suppression" },
              clearOverride: { type: "method", detail: "()", info: "Clear override state" },
              reset: { type: "method", detail: "()", info: "Reset all state" },
              isActive: { type: "property", detail: "true | undefined", info: "Computed final state" },
              isAdded: { type: "property", detail: "boolean", info: "Whether at least one source was added" },
              isSuppressed: { type: "property", detail: "boolean", info: "Whether suppressed" },
              hasOverride: { type: "property", detail: "boolean", info: "Whether override is set" },
              get: { type: "property", detail: "{ active, suppressed, override }", info: "Full state snapshot" },
            }
          },
          critical: {
            type: "property", detail: "CriticalFumbleTracker", info: "Critical hit sub-tracker",
            children: {
              setNatural: { type: "method", detail: "(source, displayName?)", info: "Set from dice roll" },
              force: { type: "method", detail: "(source, displayName?)", info: "Force critical hit" },
              suppress: { type: "method", detail: "(source, displayName?)", info: "Prevent critical hit" },
              setOverride: { type: "method", detail: "(value, source, displayName?)", info: "Absolute control (true=force, false=prevent)" },
              clearOverride: { type: "method", detail: "()", info: "Clear override" },
              reset: { type: "method", detail: "()", info: "Reset all state" },
              isActive: { type: "property", detail: "boolean", info: "Computed final critical state" },
              isNatural: { type: "property", detail: "boolean", info: "From dice roll" },
              isForced: { type: "property", detail: "boolean", info: "Forced by flag" },
              isSuppressed: { type: "property", detail: "boolean", info: "Prevented by flag" },
              hasOverride: { type: "property", detail: "boolean", info: "Override is set" },
            }
          },
          fumble: {
            type: "property", detail: "CriticalFumbleTracker", info: "Fumble sub-tracker",
            children: {
              setNatural: { type: "method", detail: "(source, displayName?)", info: "Set from dice roll" },
              force: { type: "method", detail: "(source, displayName?)", info: "Force fumble" },
              suppress: { type: "method", detail: "(source, displayName?)", info: "Prevent fumble" },
              setOverride: { type: "method", detail: "(value, source, displayName?)", info: "Absolute control" },
              clearOverride: { type: "method", detail: "()", info: "Clear override" },
              reset: { type: "method", detail: "()", info: "Reset all state" },
              isActive: { type: "property", detail: "boolean", info: "Computed final fumble state" },
              isNatural: { type: "property", detail: "boolean", info: "From dice roll" },
              isForced: { type: "property", detail: "boolean", info: "Forced by flag" },
              isSuppressed: { type: "property", detail: "boolean", info: "Prevented by flag" },
              hasOverride: { type: "property", detail: "boolean", info: "Override is set" },
            }
          },
          modifiers: {
            type: "property", detail: "RollValueTracker", info: "Roll value modifier sub-tracker",
            children: {
              fail: { type: "method", detail: "(source, displayName?)", info: "Set auto-fail" },
              succeed: { type: "method", detail: "(source, displayName?)", info: "Set auto-success" },
              min: { type: "method", detail: "(value, source, displayName?)", info: "Set minimum roll value" },
              max: { type: "method", detail: "(value, source, displayName?)", info: "Set maximum roll value" },
              forceMin: { type: "method", detail: "(value, source, displayName?)", info: "Force minimum roll value" },
              forceMax: { type: "method", detail: "(value, source, displayName?)", info: "Force maximum roll value" },
              reset: { type: "method", detail: "()", info: "Reset all state" },
              willFail: { type: "property", detail: "boolean", info: "Auto-fail is set" },
              willSucceed: { type: "property", detail: "boolean", info: "Auto-success is set" },
              minValue: { type: "property", detail: "number", info: "Minimum roll value" },
              maxValue: { type: "property", detail: "number", info: "Maximum roll value" },
            }
          },
          hasAdvantage: { type: "property", detail: "true | undefined", info: "Effective advantage state" },
          hasDisadvantage: { type: "property", detail: "true | undefined", info: "Effective disadvantage state" },
          isCritical: { type: "property", detail: "boolean", info: "Computed final critical state" },
          isFumble: { type: "property", detail: "boolean", info: "Computed final fumble state" },
          advantageMode: { type: "property", detail: "number", info: "ADV_MODE.ADVANTAGE, NORMAL, or DISADVANTAGE" },
          attribution: { type: "property", detail: "object", info: "Attribution map { ADV: {...}, DIS: {...} }" },
          reset: { type: "method", detail: "(options?)", info: "Reset all sub-trackers and attribution" },
        }
      },
      targets: tokenSetEntry("The targeted tokens"),
      hitTargets: tokenSetEntry("Tokens that were hit"),
      failedSaves: tokenSetEntry("Tokens that failed their save"),
      saves: tokenSetEntry("Tokens that saved"),
      actor: {
        type: "property", detail: "Actor5e", info: "The D&D 5e actor performing the action",
        children: {
          system: {
            type: "property", detail: "object", info: "Actor system data",
            children: {
              abilities: { type: "property", detail: "object", info: "Ability scores { str, dex, con, int, wis, cha }" },
              attributes: { type: "property", detail: "object", info: "Actor attributes (hp, ac, movement, etc.)" },
              skills: { type: "property", detail: "object", info: "Skill data" },
              traits: { type: "property", detail: "object", info: "Damage/condition traits (di, dr, dv, ci)" },
              details: { type: "property", detail: "object", info: "Character details (level, cr, race)" },
              spells: { type: "property", detail: "object", info: "Spell slots" },
            }
          },
          items: { type: "property", detail: "Collection<Item5e>", info: "Actor's item collection" },
          effects: { type: "property", detail: "Collection<ActiveEffect5e>", info: "Actor's active effects" },
          classes: { type: "property", detail: "object", info: "Character's class items" },
          rollAbilityTest: { type: "method", detail: "(abilityId, options?) => Promise<D20Roll>", info: "Roll an ability check" },
          rollAbilitySave: { type: "method", detail: "(abilityId, options?) => Promise<D20Roll>", info: "Roll a saving throw" },
          rollSkill: { type: "method", detail: "(skillId, options?) => Promise<D20Roll>", info: "Roll a skill check" },
          applyDamage: { type: "method", detail: "(amount, options?) => Promise<Actor5e>", info: "Apply damage/healing" },
          getRollData: { type: "method", detail: "() => object", info: "Get data for roll formulas" },
          getFlag: { type: "method", detail: "(scope, key) => any", info: "Get a flag value" },
          setFlag: { type: "method", detail: "(scope, key, value) => Promise", info: "Set a flag value" },
        }
      },
      item: {
        type: "property", detail: "Item5e", info: "The D&D 5e item being used",
        children: {
          system: {
            type: "property", detail: "object", info: "Item system data",
            children: {
              description: { type: "property", detail: "object", info: "Item description" },
              damage: { type: "property", detail: "object", info: "Damage configuration" },
              save: { type: "property", detail: "object", info: "Save configuration" },
              range: { type: "property", detail: "object", info: "Range configuration" },
              target: { type: "property", detail: "object", info: "Target configuration" },
              duration: { type: "property", detail: "object", info: "Duration configuration" },
              uses: { type: "property", detail: "object", info: "Limited uses" },
              level: { type: "property", detail: "number", info: "Spell level" },
              properties: { type: "property", detail: "Set<string>", info: "Item properties" },
            }
          },
          activities: { type: "property", detail: "Collection<Activity>", info: "Item's activities" },
          effects: { type: "property", detail: "Collection<ActiveEffect>", info: "Item's effects" },
          actor: { type: "property", detail: "Actor5e | null", info: "Owning actor" },
          use: { type: "method", detail: "(config?, dialog?, message?) => Promise<ChatMessage[]>", info: "Use the item" },
          getRollData: { type: "method", detail: "() => object", info: "Get data for roll formulas" },
          getFlag: { type: "method", detail: "(scope, key) => any", info: "Get a flag value" },
          setFlag: { type: "method", detail: "(scope, key, value) => Promise", info: "Set a flag value" },
        }
      },
      activity: {
        type: "property", detail: "Activity", info: "The D&D 5e activity being used",
      },
      token: {
        type: "property", detail: "Token5e", info: "The D&D 5e token performing the action",
        children: {
          actor: { type: "property", detail: "Actor5e | null", info: "The actor this token represents" },
          document: { type: "property", detail: "TokenDocument5e", info: "The token document" },
          name: { type: "property", detail: "string", info: "Token display name" },
          center: { type: "property", detail: "{ x, y }", info: "Token center point" },
          visible: { type: "property", detail: "boolean", info: "Whether token is visible" },
          inCombat: { type: "property", detail: "boolean", info: "Whether token is in combat" },
        }
      },
      tokenDocument: { type: "property", detail: "TokenDocument5e", info: "The TokenDocument of the token performing the action (workflow.token.document)" },
      attackingToken: { type: "property", detail: "Token5e", info: "The token attacking (workflow.token)" },
      attackingTokenDocument: { type: "property", detail: "TokenDocument5e", info: "The attacking token's TokenDocument" },
      inCombat: { type: "property", detail: "boolean", info: "Whether the actor was in a combat when the use started" },
      isTurn: { type: "property", detail: "boolean", info: "Whether it was the actor's turn when the use started" },
      isCritical: { type: "property", detail: "boolean", info: "Whether the attack is a critical hit" },
      isFumble: { type: "property", detail: "boolean", info: "Whether the attack is a fumble" },
      attackRoll: {
        type: "property", detail: "D20Roll", info: "The attack roll",
        children: {
          total: { type: "property", detail: "number", info: "The total result of the roll" },
          formula: { type: "property", detail: "string", info: "The roll formula" },
          result: { type: "property", detail: "string", info: "The roll result string" },
          terms: { type: "property", detail: "RollTerm[]", info: "The parsed roll terms" },
          dice: { type: "property", detail: "DiceTerm[]", info: "The dice terms in the roll" },
          isCritical: { type: "property", detail: "boolean", info: "Whether the roll is a natural 20" },
          isFumble: { type: "property", detail: "boolean", info: "Whether the roll is a natural 1" },
          hasAdvantage: { type: "property", detail: "boolean", info: "Whether rolled with advantage" },
          hasDisadvantage: { type: "property", detail: "boolean", info: "Whether rolled with disadvantage" },
          toMessage: { type: "method", detail: "(messageData?, options?) => Promise<ChatMessage>", info: "Send the roll to chat" },
        }
      },
      attackTotal: { type: "property", detail: "number", info: "Attack roll total" },
      damageRolls: {
        type: "property", detail: "DamageRoll[]", info: "Damage rolls",
        children: {
          length: { type: "property", detail: "number", info: "Number of damage rolls" },
          forEach: { type: "method", detail: "(callback) => void", info: "Execute a function for each roll" },
          map: { type: "method", detail: "(callback) => Array", info: "Map each roll to a new value" },
          filter: { type: "method", detail: "(callback) => DamageRoll[]", info: "Filter damage rolls" },
          reduce: { type: "method", detail: "(callback, initial?) => any", info: "Reduce damage rolls to a value" },
          find: { type: "method", detail: "(callback) => DamageRoll | undefined", info: "Find a damage roll matching a condition" },
        }
      },
      damageTotal: { type: "property", detail: "number", info: "Total damage" },
      damageDetail: {
        type: "property", detail: "object[]", info: "Damage breakdown by type",
        children: {
          length: { type: "property", detail: "number", info: "Number of damage entries" },
          forEach: { type: "method", detail: "(callback) => void", info: "Execute a function for each entry" },
          map: { type: "method", detail: "(callback) => Array", info: "Map each entry to a new value" },
          filter: { type: "method", detail: "(callback) => object[]", info: "Filter damage entries" },
          find: { type: "method", detail: "(callback) => object | undefined", info: "Find a damage entry matching a condition" },
        }
      },
      saveResults: {
        type: "property", detail: "Map<string, object>", info: "Save results by token UUID",
        children: {
          size: { type: "property", detail: "number", info: "Number of entries in the map" },
          get: { type: "method", detail: "(key) => object | undefined", info: "Get a save result by token UUID" },
          has: { type: "method", detail: "(key) => boolean", info: "Check if a token UUID has a result" },
          set: { type: "method", detail: "(key, value) => Map", info: "Set a save result for a token UUID" },
          delete: { type: "method", detail: "(key) => boolean", info: "Remove a save result" },
          forEach: { type: "method", detail: "(callback) => void", info: "Execute a function for each entry" },
          keys: { type: "method", detail: "() => Iterator", info: "Returns an iterator of keys" },
          values: { type: "method", detail: "() => Iterator", info: "Returns an iterator of values" },
          entries: { type: "method", detail: "() => Iterator", info: "Returns an iterator of [key, value] pairs" },
        }
      },
      templateId: { type: "property", detail: "string", info: "Placed template ID" },
      uuid: { type: "property", detail: "string", info: "Workflow UUID" },
      id: { type: "property", detail: "string", info: "Workflow ID" },
    }
  },
};

// The scope executeMacroWithScope() (Workflow.ts) passes. `ref`: shares that tree entry's children. Entries already in
// the tree (workflow, item, args) are not overwritten.
const MIDI_SCOPE_MAP: Array<{ key: string; detail: string; info: string; ref?: string }> = [
  { key: "workflow", detail: "Workflow", info: "The midi-qol workflow instance" },
  { key: "rolledActivity", detail: "Activity", info: "The activity that was rolled/used", ref: "activity" },
  { key: "macroActivity", detail: "Activity", info: "The activity the macro is attached to (may differ from rolledActivity)", ref: "activity" },
  { key: "item", detail: "Item", info: "Item being used" },
  { key: "rolledItem", detail: "Item", info: "The item that was rolled/used (same as item in most cases)", ref: "item" },
  { key: "macroItem", detail: "Item", info: "The item the macro is attached to (may differ from rolledItem for transferred macros)", ref: "item" },
  { key: "args", detail: "any[]", info: "Macro arguments array, args[0] is MidiMacroData" },
  { key: "options", detail: "object", info: "Options passed to callMacro" },
  { key: "tokenDocument", detail: "TokenDocument5e", info: "The TokenDocument of `token`; in a target macro the target's, there even when the target has no canvas token (token is then undefined)" },
  { key: "midiData", detail: "MidiMacroData", info: "Full midi macro data object (same as args[0] and scope.midiData)" },
];

// args[0] / midiData: Workflow.getMacroData() plus tag/macroPass/speaker added by callMacros/callMacro.
const MIDI_ARGS0: CompletionEntry = {
  type: "property", detail: "MidiMacroData", info: "Midi-qol macro data (from workflow.getMacroData())",
  children: {
    // Actor info
    actor: { type: "property", detail: "Actor5e", info: "The actor performing the action" },
    actorData: { type: "property", detail: "object", info: "Actor source data (actor.toObject(false))" },
    actorUuid: { type: "property", detail: "string", info: "Actor UUID" },

    // Attack info
    advantage: { type: "property", detail: "boolean", info: "Whether the roll had advantage" },
    disadvantage: { type: "property", detail: "boolean", info: "Whether the roll had disadvantage" },
    attackD20: { type: "property", detail: "number", info: "The natural d20 roll result" },
    attackRoll: { type: "property", detail: "Roll", info: "The attack roll" },
    attackTotal: { type: "property", detail: "number", info: "The attack roll total" },
    diceRoll: { type: "property", detail: "number", info: "The natural d20 roll result (same as attackD20)" },
    isCritical: { type: "property", detail: "boolean", info: "Whether the attack was a critical hit" },
    isFumble: { type: "property", detail: "boolean", info: "Whether the attack was a fumble" },

    // Damage info
    damageDetail: { type: "property", detail: "DamageDescription[]", info: "Damage breakdown by type" },
    damageList: { type: "property", detail: "DamageListEntry[]", info: "Each target's damage record (see damageItem for its fields)" },
    damageItem: {
      type: "property", detail: "DamageListEntry", info: "The damage record of the target being damaged (preTargetDamageApplication, isDamaged, isHealed)",
      children: {
        damages: { type: "property", detail: "DamageDescription[]", info: "The damage as rolled: what dnd5e's actor.applyDamage(damages, options) takes" },
        options: { type: "property", detail: "DamageApplicationOptions", info: "The damage application options (saves, ignores, downgrades, the attacker's dnd5e rules)" },
        calculatedDamages: { type: "property", detail: "DamageDescription[]", info: "actor.calculateDamage(damages, options): what is applied. Change it in place to change the damage" },
        hpDamage: { type: "property", detail: "number", info: "HP lost (negative for healing)" },
        tempDamage: { type: "property", detail: "number", info: "Temp HP lost" },
        totalDamage: { type: "property", detail: "number", info: "Total damage after modifiers" },
        oldHP: { type: "property", detail: "number", info: "HP before" },
        newHP: { type: "property", detail: "number", info: "HP after" },
        oldTempHP: { type: "property", detail: "number", info: "Temp HP before" },
        newTempHP: { type: "property", detail: "number", info: "Temp HP after" },
        actorUuid: { type: "property", detail: "string", info: "The target actor's UUID" },
        targetUuid: { type: "property", detail: "string", info: "The target token's UUID" },
        saved: { type: "property", detail: "boolean", info: "The target saved" },
        details: { type: "property", detail: "string[]", info: "Reasons the damage was changed" },
      }
    },
    damageRoll: { type: "property", detail: "Roll", info: "The combined damage roll" },
    damageRolls: { type: "property", detail: "Roll[]", info: "Individual damage rolls" },
    damageTotal: { type: "property", detail: "number", info: "Total damage dealt" },

    // Bonus damage
    bonusDamageDetail: { type: "property", detail: "DamageDescription[]", info: "Bonus damage breakdown by type" },
    bonusDamageRoll: { type: "property", detail: "Roll", info: "The combined bonus damage roll" },
    bonusDamageRolls: { type: "property", detail: "Roll[]", info: "Individual bonus damage rolls" },
    bonusDamageTotal: { type: "property", detail: "number", info: "Total bonus damage" },

    // Other damage
    otherDamageDetail: { type: "property", detail: "DamageDescription[]", info: "Other damage breakdown by type" },
    otherDamageTotal: { type: "property", detail: "number", info: "Other damage total" },

    // Targets
    targets: { type: "property", detail: "TokenDocument[]", info: "All targeted token documents" },
    targetUuids: { type: "property", detail: "string[]", info: "UUIDs of all targeted tokens" },
    hitTargets: { type: "property", detail: "TokenDocument[]", info: "Token documents that were hit" },
    hitTargetUuids: { type: "property", detail: "string[]", info: "UUIDs of hit targets" },
    hitTargetsEC: { type: "property", detail: "TokenDocument[]", info: "Token documents hit with EC (extra critical)" },
    hitTargetUuidsEC: { type: "property", detail: "string[]", info: "UUIDs of EC hit targets" },

    // Saves
    saves: { type: "property", detail: "TokenDocument[]", info: "Token documents that saved" },
    saveUuids: { type: "property", detail: "string[]", info: "UUIDs of tokens that saved" },
    failedSaves: { type: "property", detail: "TokenDocument[]", info: "Token documents that failed saves" },
    failedSaveUuids: { type: "property", detail: "string[]", info: "UUIDs of tokens that failed saves" },
    superSavers: { type: "property", detail: "TokenDocument[]", info: "Token documents that super-saved (e.g. evasion)" },
    superSaverUuids: { type: "property", detail: "string[]", info: "UUIDs of super savers" },
    semiSuperSavers: { type: "property", detail: "TokenDocument[]", info: "Token documents that semi-super-saved" },
    semiSuperSaverUuids: { type: "property", detail: "string[]", info: "UUIDs of semi-super savers" },
    criticalSaves: { type: "property", detail: "TokenDocument[]", info: "Token documents that critically saved" },
    criticalSaveUuids: { type: "property", detail: "string[]", info: "UUIDs of critical savers" },
    fumbleSaves: { type: "property", detail: "TokenDocument[]", info: "Token documents that fumbled their save" },
    fumbleSaveUuids: { type: "property", detail: "string[]", info: "UUIDs of fumble savers" },

    // Item info
    item: { type: "property", detail: "object", info: "Item source data (item.toObject(false)) with uuid" },
    itemData: { type: "property", detail: "object", info: "Item source data (same as item)" },
    itemUuid: { type: "property", detail: "string", info: "Item UUID" },
    itemCardUuid: { type: "property", detail: "string", info: "Chat card UUID for the item use" },

    // Spell/cast info
    castLevel: { type: "property", detail: "number", info: "The level the spell was cast at" },
    spellLevel: { type: "property", detail: "number", info: "The level the spell was cast at (same as castLevel)" },
    castData: { type: "property", detail: "object", info: "Casting data" },

    // Roll info
    rollData: { type: "property", detail: "object", info: "Roll data for formula evaluation" },
    rollOptions: { type: "property", detail: "object", info: "Workflow roll options" },
    event: { type: "property", detail: "Event", info: "The triggering event (if any)" },

    // Workflow info
    workflow: { type: "property", detail: "Workflow", info: "The midi-qol workflow instance" },
    workflowId: { type: "property", detail: "string", info: "Workflow ID" },
    workflowOptions: { type: "property", detail: "object", info: "Workflow options" },
    id: { type: "property", detail: "string", info: "Workflow ID" },

    // Macro context (added by callMacros/callMacro)
    tag: { type: "property", detail: "string", info: "Macro tag (OnUse, DamageBonus, etc.)" },
    macroPass: { type: "property", detail: "string", info: "Current macro pass (preItemRoll, postActiveEffects, preSave, etc.)" },
    speaker: { type: "property", detail: "object", info: "Chat speaker data" },
    sourceItemUuid: { type: "property", detail: "string", info: "UUID of the source item the macro was found on" },
    options: { type: "property", detail: "object", info: "Options passed to callMacro" },

    // Template/token
    templateId: { type: "property", detail: "string", info: "Placed template ID (deprecated)" },
    templateUuid: { type: "property", detail: "string", info: "Placed template UUID" },
    tokenUuid: { type: "property", detail: "string", info: "Token UUID of the acting token" },
    uuid: { type: "property", detail: "string", info: "Item UUID (deprecated, use itemUuid)" },
  }
};

/**
 * Adds midi's completions to macro-autocomplete on its "macro-autocomplete.ready" hook. Core's Macro#executeScript
 * provides actor/token/speaker and spreads the other scope keys (item, activity, workflow...) as top-level variables.
 */
export function injectMidiCompletions(): void {
  (Hooks as any).on("macro-autocomplete.ready", ({ tree, rebuildSignatureMap, schemaToCompletions, mergeCompletions, classToCompletions,
    registerCategoryConfigs, registerBlockColours, registerScopeMergeKeys }: {
    tree: CompletionNode;
    rebuildSignatureMap: () => void;
    schemaToCompletions?: (schema: any) => CompletionNode;
    mergeCompletions?: (target: { children?: CompletionNode }, additions: CompletionNode) => void;
    classToCompletions?: (cls: any) => { staticChildren: CompletionNode; instanceChildren: CompletionNode; constructorDetail?: string };
    registerCategoryConfigs?: (configs: Record<string, { display: string; colour: string; order: number; namespaceOnly?: boolean }>) => void;
    registerBlockColours?: (colours: Record<string, number>) => void;
    registerScopeMergeKeys?: (keys: string[]) => void;
  }) => {
    console.log("midi-qol | Injecting midi-qol completions into macro-autocomplete");

    // Blockly visual editor
    registerCategoryConfigs?.({
      activity: { display: "activity", colour: "#e76f51", order: 10 },
      workflow: { display: "workflow", colour: "#e63946", order: 13 },
      rolledItem: { display: "rolledItem", colour: "#6a994e", order: 17 },
      macroItem: { display: "macroItem", colour: "#6a994e", order: 18 },
      rolledActivity: { display: "rolledActivity", colour: "#e76f51", order: 19 },
      macroActivity: { display: "macroActivity", colour: "#e76f51", order: 20 },
      options: { display: "options", colour: "#a5805b", order: 23 },
      midiData: { display: "midiData", colour: "#e63946", order: 24 },
      MidiQOL: { display: "MidiQOL", colour: "#e63946", order: 30 },
      chrisPremades: { display: "Chris Premades", colour: "#e76f51", order: 31, namespaceOnly: true },
      // Condition editor categories
      "Actor Data": { display: "Actor Data", colour: "#457b9d", order: 70 },
      "Target Data": { display: "Target Data", colour: "#2a9d8f", order: 71 },
      "Workflow": { display: "Workflow", colour: "#e63946", order: 72 },
      "World": { display: "World", colour: "#e9c46a", order: 73 },
      "Combat": { display: "Combat", colour: "#5ba580", order: 74 },
      "Functions": { display: "Functions", colour: "#9b59b6", order: 75 },
    });
    registerBlockColours?.({
      MidiQOL: 0,
      workflow: 350,
    });
    registerScopeMergeKeys?.(["macroItem", "rolledItem", "macroActivity", "rolledActivity"]);

    const cfg = (globalThis as any).CONFIG;

    tree.MidiQOL = MIDI_COMPLETIONS.MidiQOL;

    tree.workflow = MIDI_COMPLETIONS.workflow;

    // Merge, not replace: macro-autocomplete already filled tree.item from the schema and prototype.
    if (!tree.item) {
      tree.item = { type: "variable", detail: "Item", info: "Item being used (available in midi-qol macros, spread from scope)", children: {} };
    }
    tree.item.type = "variable";
    tree.item.detail = "Item";
    tree.item.info = "Item being used (available in midi-qol macros, spread from scope)";
    if (mergeCompletions) {
      mergeCompletions(tree.item, {
        name: { type: "property", detail: "string", info: "Item name" },
        type: { type: "property", detail: "string", info: "Item type (weapon, spell, feat, equipment, consumable, ...)" },
        img: { type: "property", detail: "string", info: "Item image path" },
        uuid: { type: "property", detail: "string", info: "Item UUID" },
        id: { type: "property", detail: "string", info: "Item ID" },
        isOwner: { type: "property", detail: "boolean", info: "Current user is owner" },
        items: { type: "property", detail: "Collection<Item>", info: "Actor's item collection" },
        effects: { type: "property", detail: "Collection<ActiveEffect>", info: "Item's effects" },
        actor: { type: "property", detail: "Actor | null", info: "Owning actor" },
      });
    }

    // midi's own members of an activity (MidiActivityMixin), added to dnd5e's (macro-autocomplete's Activity)
    const MIDI_ACTIVITY_CHILDREN: CompletionNode = {
      mastery: { type: "property", detail: "string | undefined", info: "The weapon mastery midi applies for the attack (topple, push...): set only for a weapon its user has mastered, while midi provides weapon masteries (the Services tab)" },
      isProvider: { type: "function", detail: "(service, provider) => boolean", info: "Whether a provider answers a single service, e.g. isProvider('weaponMastery', 'midi-qol')" },
      // Conditions (midi-qol MidiActivityMixin getters)
      useCondition: { type: "property", detail: "string", info: "Use activation condition text" },
      effectCondition: { type: "property", detail: "string", info: "Effect activation condition text" },
      otherActivity: { type: "property", detail: "Activity | null", info: "Associated 'other activity' (ammunition, triggered, etc.)" },
      
      // Midi-specific
      macro: { type: "property", detail: "Macro", info: "Activity on-use macro" },
      midiProperties: {
        type: "property", detail: "object", info: "Midi-qol activity properties",
        children: {
          ignoreTraits: { type: "property", detail: "Set<string>", info: "Ignored damage traits (idi, idr, idv, ida)" },
          triggeredActivityId: { type: "property", detail: "string", info: "Triggered activity ID" },
          triggeredActivityConditionText: { type: "property", detail: "string", info: "Triggered activity condition" },
          triggeredActivityTargets: { type: "property", detail: "string", info: "Triggered activity target mode" },
          triggeredActivityRollAs: { type: "property", detail: "string", info: "Triggered activity roll-as mode" },
          autoConsume: { type: "property", detail: "boolean", info: "Auto-consume resources" },
          confirmTargets: { type: "property", detail: "string", info: "Target confirmation mode" },
          autoTargetType: { type: "property", detail: "string", info: "Auto-targeting type" },
          automationOnly: { type: "property", detail: "boolean", info: "Hidden from manual use (automation only)" },
          otherActivityCompatible: { type: "property", detail: "boolean", info: "Can be used as 'other activity'" },
          identifier: { type: "property", detail: "string", info: "Custom identifier" },
          displayActivityName: { type: "property", detail: "boolean", info: "Show activity name on chat card" },
          rollMode: { type: "property", detail: "string", info: "Roll mode override" },
          chooseEffects: { type: "property", detail: "boolean", info: "Prompt to choose which effects to apply" },
          toggleEffect: { type: "property", detail: "boolean", info: "Toggle effect on/off" },
          magicEffect: { type: "property", detail: "boolean", info: "Effects are magical" },
          magicDamage: { type: "property", detail: "boolean", info: "Damage is magical" },
          noConcentrationCheck: { type: "property", detail: "boolean", info: "Skip concentration check" },
        }
      },
    };
    if (!tree.Activity) tree.Activity = { type: "class", detail: "Activity", info: "dnd5e Activity base class" };
    const ACTIVITY_CHILDREN: CompletionNode = Object.assign(tree.Activity.instanceChildren ??= {}, MIDI_ACTIVITY_CHILDREN);

    tree.activity = {
      type: "variable", detail: "Activity", info: "Activity being used (available in midi-qol macros, spread from scope)",
      children: ACTIVITY_CHILDREN,
    };

    // The full set, not workflow's abbreviated one.
    if (tree.workflow?.children?.activity) {
      tree.workflow.children.activity.children = ACTIVITY_CHILDREN;
    }

    // For typed_var blocks and type resolution of values typed Workflow.
    tree.Workflow = {
      type: "class", detail: "Workflow", info: "midi-qol Workflow class",
      instanceChildren: tree.workflow?.children ?? {},
    };

    // Instance methods from the runtime prototypes
    if (classToCompletions && mergeCompletions) {
      const itemCls = cfg?.Item?.documentClass;
      if (itemCls) {
        const walked = classToCompletions(itemCls);
        if (!tree.item.instanceChildren) tree.item.instanceChildren = {};
        mergeCompletions({ children: tree.item.instanceChildren }, walked.instanceChildren);
      }

      // The configured activity classes, to include MidiActivityMixin's methods.
      const activityTypes = cfg?.DND5E?.activityTypes;
      if (activityTypes && typeof activityTypes === "object") {
        for (const entry of Object.values(activityTypes) as any[]) {
          const ActCls = entry?.documentClass;
          if (ActCls?.prototype) {
            const walked = classToCompletions(ActCls);
            if (!tree.activity.instanceChildren) tree.activity.instanceChildren = {};
            mergeCompletions({ children: tree.activity.instanceChildren }, walked.instanceChildren);
            if (!tree.Activity.instanceChildren) tree.Activity.instanceChildren = {};
            mergeCompletions({ children: tree.Activity.instanceChildren }, walked.instanceChildren);
          }
        }
      }
    }

    if (schemaToCompletions && mergeCompletions) {
      const itemDataModels = cfg?.Item?.dataModels;
      if (itemDataModels && typeof itemDataModels === "object" && tree.item?.children?.system) {
        for (const [, DataModel] of Object.entries(itemDataModels) as [string, any][]) {
          if (DataModel?.schema) {
            const sc = schemaToCompletions(DataModel.schema);
            mergeCompletions(tree.item.children.system, sc);
          }
        }
      }
    }

    if (tree.args?.children) {
      tree.args.children["0"] = MIDI_ARGS0;
    }

    // Before the scope loop, so its !tree[key] check skips it.
    tree.midiData = {
      type: "variable", detail: "MidiMacroData", info: "Full midi macro data object (same as args[0] and scope.midiData)",
      children: MIDI_ARGS0.children,
    };

    // Each scope entry as scope.xxx and as a top-level variable, as executeMacroWithScope() provides them.
    for (const { key, detail, info, ref } of MIDI_SCOPE_MAP) {
      const source = ref ? tree[ref] : undefined;
      if (tree.scope?.children) {
        tree.scope.children[key] = {
          type: "property", detail, info,
          ...(source?.children && { children: source.children }),
          ...(source?.instanceChildren && { instanceChildren: source.instanceChildren }),
        };
      }
      if (!tree[key]) {
        tree[key] = {
          type: "variable", detail, info,
          ...(source?.children && { children: source.children }),
          ...(source?.instanceChildren && { instanceChildren: source.instanceChildren }),
        };
      }
    }


    // Rebuild signature map with the new completions
    rebuildSignatureMap();

    console.log("midi-qol | Midi-qol completions injected successfully");
  });
}
