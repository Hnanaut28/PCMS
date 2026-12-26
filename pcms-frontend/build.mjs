import { readFile, mkdir, copyFile } from "node:fs/promises";
import { Script } from "node:vm";
import { dirname } from "node:path";

// Keep classic scripts in document order for existing inline event handlers.
const html = await readFile("index.html", "utf8");
const scripts = [...html.matchAll(/<script src="(src\/[\w./-]+\.js)"/g)].map(m => m[1]);
if (scripts.at(-1) !== "src/main.js" || new Set(scripts).size !== scripts.length)
  throw new Error("Check script order and duplicates in index.html");
for (const file of ["index.html", "style.css", ...scripts]) {
  if (file.includes("..")) throw new Error("Invalid asset path");
  if (file.endsWith(".js")) new Script(await readFile(file, "utf8"), { filename: file });
  await mkdir(dirname("dist/" + file), { recursive: true });
  await copyFile(file, "dist/" + file);
}
console.log("PCMS frontend ready in dist");
