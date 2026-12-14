/**
 * Items the code recognizes by name (e.g. the competence Standhaftigkeit, #75) have that name under
 * KRISTALLPUNK.ItemName in lang/de.json. Compendium documents store their name as plain text, so this test
 * makes sure each of these names still matches a document in packs/_source/.
 */

import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = fileURLToPath(new URL("../../", import.meta.url));
const SOURCE = join(ROOT, "packs", "_source");

const { ItemName: itemNames = {} } = JSON.parse(readFileSync(join(ROOT, "lang", "de.json"), "utf8")).KRISTALLPUNK;

const sourceNames = new Set(
  readdirSync(SOURCE, { withFileTypes: true })
    .filter(entry => entry.isDirectory())
    .flatMap(pack =>
      readdirSync(join(SOURCE, pack.name))
        .filter(file => file.endsWith(".json"))
        .map(file => JSON.parse(readFileSync(join(SOURCE, pack.name, file), "utf8")).name)
    )
);

describe("item names", () => {
  for (const [key, name] of Object.entries(itemNames)) {
    it(`finds "${name}" (KRISTALLPUNK.ItemName.${key}) in the compendium sources`, () => {
      assert.ok(sourceNames.has(name), `No document named "${name}" in packs/_source/`);
    });
  }
});
