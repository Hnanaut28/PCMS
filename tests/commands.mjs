// Optional cross-project check. Neither standalone build depends on the other project.
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { join } from "node:path";

const root = fileURLToPath(new URL("../", import.meta.url));
const web = join(root, "pcms-frontend");
const java = join(root, "pcms-backend/src/main/java/com/pcms/backend/service");
const html = readFileSync(join(web, "index.html"), "utf8");
const client = new Set();
const server = new Set();
for (const [, path] of html.matchAll(/<script src="(src\/[^"]+)"/g)) {
  const js = readFileSync(join(web, path), "utf8");
  for (const [, key] of js.matchAll(/commit\("([^"]+)"/g)) client.add(key);
}
for (const file of readdirSync(java, { recursive: true })) {
  if (!file.endsWith("Service.java")) continue;
  const source = readFileSync(join(java, file), "utf8");
  for (const [, key] of source.matchAll(/@Service\("([^"]+)"\)/g)) server.add(key);
}
assert(server.size > 0);
assert.deepEqual(client, server);
console.log(`OK: ${server.size} command names match`);
