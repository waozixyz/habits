import assert from "node:assert/strict";
import test from "node:test";
import { readFile } from "node:fs/promises";
import { stripTypeScriptTypes } from "node:module";
import { defineCollections } from "../../entity/profile/collections.ts";

const source = stripTypeScriptTypes(await readFile(new URL("../data/sync/collections.ts", import.meta.url), "utf8"))
  .replace(/^import[^;]+;\s*/gm, "").replace(/\bexport /g, "");
const { collections, groups, schemas, collectionIndex, copyKey } = new Function("defineCollections", source + ";return {collections,groups,schemas,collectionIndex,copyKey};")(defineCollections);
test("collection/group/schema wire order matches the pre-registry bytes", async () => {
  const snapshot = await readFile(new URL("./collections.snapshot.json", import.meta.url), "utf8");
  assert.equal(JSON.stringify({ collections, groups, schemas }) + "\n", snapshot);
  collections.forEach((name, i) => assert.equal(collectionIndex(name), i));
  assert.equal(collectionIndex("unknown"), -1);
  assert.equal(copyKey(collections[0], "id"), '$["private.inbe.v1.habits","id"]');
});
