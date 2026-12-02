// Bundles src/ into dist/: the loader (midi-qol-editor.js, the module's script) and the editor it loads once midi has
// set up (editor.js); copies the module's static files (module.json, styles, lang, templates)
import { build } from "esbuild";
import { cpSync, mkdirSync, rmSync, existsSync } from "node:fs";
// keepNames: the window is found by its class name (EntryEditor), as when it was in midi
const options = { bundle: true, format: "esm", target: "es2022", sourcemap: true, logLevel: "warning", keepNames: true };
rmSync("dist", { recursive: true, force: true });
mkdirSync("dist", { recursive: true });
await build({ ...options, entryPoints: ["src/midi-qol-editor.ts"], outfile: "dist/midi-qol-editor.js", external: ["./editor.js"] });
await build({ ...options, entryPoints: ["src/editor.ts"], outfile: "dist/editor.js" });
for (const dir of ["styles", "lang", "templates"]) if (existsSync(`module/${dir}`)) cpSync(`module/${dir}`, `dist/${dir}`, { recursive: true });
cpSync("module/module.json", "dist/module.json");
console.log("dist/ built");
