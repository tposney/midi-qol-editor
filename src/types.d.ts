export {};

declare module "fvtt-types/configuration" {
  interface SettingConfig {
    "midi-qol-editor.view": string;
    "midi-qol-editor.recipePacks": string[];
    "midi-qol-editor.recipeSources": Record<string, { priority?: number, off?: boolean }>;
  }
}
