// Bundles src/ into dist/: the loader (midi-qol-editor.js, the module's script) and the editor it loads once midi has
// set up (editor.js); copies the module's static files (module.json with package.json's version, styles, lang,
// templates, LICENSE). Built beside dist/ and swapped in only when everything succeeded: a failed build leaves the
// last good one where the dev servers' links point.
import { build } from "esbuild";
import { cpSync, mkdirSync, rmSync, existsSync, readFileSync, writeFileSync, renameSync } from "node:fs";
// keepNames: the window is found by its class name (EntryEditor), as when it was in midi
const options = { bundle: true, format: "esm", target: "es2022", sourcemap: true, logLevel: "warning", keepNames: true };
const OUT = "dist.building";
rmSync(OUT, { recursive: true, force: true });
mkdirSync(OUT, { recursive: true });
await build({ ...options, entryPoints: ["src/midi-qol-editor.ts"], outfile: `${OUT}/midi-qol-editor.js`, external: ["./editor.js"] });
await build({ ...options, entryPoints: ["src/editor.ts"], outfile: `${OUT}/editor.js` });
for (const dir of ["styles", "lang", "templates"]) if (existsSync(`module/${dir}`)) cpSync(`module/${dir}`, `${OUT}/${dir}`, { recursive: true });
cpSync("LICENSE", `${OUT}/LICENSE`);
// One version: package.json's
const manifest = JSON.parse(readFileSync("module/module.json", "utf8"));
manifest.version = JSON.parse(readFileSync("package.json", "utf8")).version;
writeFileSync(`${OUT}/module.json`, `${JSON.stringify(manifest, null, 2)}\n`);
// Swapped in whole (a server's link names the path, so it holds across the swap)
rmSync("dist", { recursive: true, force: true });
renameSync(OUT, "dist");
console.log("dist/ built");
