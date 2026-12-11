import { parseJson } from "ziran";
import { byteLength } from "ziran/text/utf8";
import { isObject } from "ziran/json/json";
import { open as openArchive } from "ziran/zip/zip";
import { openReadOnly } from "ziran/sqlite/sqlite";
import { workspace } from "ziran/files/workspace";
import { readBreezeDatabase } from "./breeze-sqlite";
import type { Records } from "../data/records";

export interface BreezeBackup {
  sourceOwner: string;
  records: Records;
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
