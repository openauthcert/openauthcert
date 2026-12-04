// Publishes the badge schemas at their canonical $id paths so they dereference:
//   /schema/badge/v2  (+ /schema/badge/v2.json)  — current
//   /schema/badge/v1  (+ /schema/badge/v1.json)  — archived
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

const outDir = fileURLToPath(new URL("../docs/public/schema/badge/", import.meta.url));
mkdirSync(outDir, { recursive: true });

const v2 = readFileSync(
  fileURLToPath(new URL("../../specs/badge-spec/schema-v2.json", import.meta.url)),
  "utf8",
);
const v1 = readFileSync(
  fileURLToPath(new URL("../../specs/badge-spec/archive/schema-v1.json", import.meta.url)),
  "utf8",
);

for (const [name, body] of [
  ["v2", v2],
  ["v2.json", v2],
  ["v1", v1],
  ["v1.json", v1],
]) {
  writeFileSync(`${outDir}${name}`, body);
}
console.log(`published schemas -> ${outDir}{v1,v2}[.json]`);
