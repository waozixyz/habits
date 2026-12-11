import { parseJson } from "ziran";
import { byteLength } from "ziran/text/utf8";
import { isObject } from "ziran/json/json";
import { open as openArchive } from "ziran/zip/zip";
import { openReadOnly } from "ziran/sqlite/sqlite";
import { workspace } from "ziran/files/workspace";
import { readBreezeDatabase } from "./breeze-sqlite";
import { indexRows, recordGroups, rowId } from "../data/merge";
import type { Records } from "../data/records";
import { emptyRecords } from "../data/wire";

export interface BreezeBackup {
  sourceOwner: string;
  records: Records;
}

/** Rows of a backup that are missing here. An existing row always wins, so
    importing the same backup again changes nothing and adds no copies. */
export function breezeImportRows(
  current: Records,
  imported: Records
): Records | undefined {
  const result = emptyRecords(""),
    target = result as unknown as Record<string, unknown[]>,
    before = current as unknown as Record<string, unknown[]>,
    after = imported as unknown as Record<string, unknown[]>;
  result.initialized = true;
  let count = 0;
  for (let i = 0; i < recordGroups.length; i++) {
    const group = recordGroups[i],
      rows = after[group];
    if (rows.length === 0) {
      continue;
    }
    const present = indexRows(before[group], group);
    for (let j = 0; j < rows.length; j++) {
      if (
        present["$" + rowId(rows[j] as Record<string, unknown>, group)] === undefined
      ) {
        target[group].push(rows[j]);
        count++;
      }
    }
  }
  return count === 0 ? undefined : result;
}

/** Reads an original Breeze export without opening or changing a Habits store. */
export function readBreezeBackup(root: string, name: string): BreezeBackup {
  const archive = openArchive(root, name);
  try {
    if (!archive.ready()) {
      throw "breeze.archive";
    }
    const metadata = parseJson(archive.readText("inbe-data/metadata.json", 16384));
    if (
      !metadata.ok ||
      !isObject(metadata.value) ||
      metadata.value.format !== "inbe-data-sqlite" ||
      metadata.value.format_version !== 1 ||
      typeof metadata.value.user_id !== "string" ||
      metadata.value.user_id === "" ||
      byteLength(metadata.value.user_id) > 64
    ) {
      throw "breeze.metadata";
    }
    const scratch = workspace("habits-breeze-import");
    try {
      archive.extract("inbe-data/inbe.db", scratch.root(), "snapshot.db");
      const database = openReadOnly(scratch.root(), "snapshot.db");
      try {
        if (!database.ready()) {
          throw "breeze.database";
        }
        return {
          sourceOwner: metadata.value.user_id,
          records: readBreezeDatabase(database, metadata.value.user_id)
        };
      } finally {
        database.close();
      }
    } finally {
      scratch.close();
    }
  } finally {
    archive.close();
  }
}
