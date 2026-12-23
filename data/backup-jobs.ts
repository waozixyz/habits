import type { Database } from "ziran/sqlite/sqlite";
import type { HabitsBackupSource } from "../host/module";
import { readBreezeDatabase } from "../imports/breeze-sqlite";
import { countHabits, readHabitsBackup, writeHabitsBackup } from "./backup";
import type { HabitsPlan } from "./backup";
import type { Records } from "./records";
import { emptyRecords } from "./wire";

export type { HabitsPlan } from "./backup";

/** The habits of a backup as they are read from it. */
export type HabitsBackup = Records;

/** What this needs of a Writer and an Archive of ziran/zip. */
export interface BackupWriter {
  writestr: (entry: string, data: string) => void;
}
export interface BackupArchive {
  entries: () => { name: string; size: number }[];
  readText: (entry: string, maxBytes: number) => string;
}

export type BackupState = "working" | "done" | "failed";

export interface BackupJob {
  /** Works on; call it once per frame until it says something else than "working". */
  step: () => BackupState;
  /** Gives up, and nothing of an import stays. One that is being saved already goes on
      to its end. */
  stop: () => void;
}

export interface HabitsImport extends BackupJob {
  added: HabitsPlan;
}

export interface HabitsBackupAccess {
  current: () => boolean;
  count: () => { habits: number; days: number };
  /** Adds Habits' file under FOLDER, a name that ends in "/". */
  write: (zip: BackupWriter, folder: string) => BackupJob;
  /** Undefined for a damaged file. */
  read: (archive: BackupArchive, folder: string) => HabitsBackup | undefined;
  /** What an import would do here. */
  plan: (backup: HabitsBackup, restore: boolean) => HabitsPlan | undefined;
  /** All or nothing. RESTORE also brings back what was deleted here since. */
  add: (backup: HabitsBackup, restore: boolean) => HabitsImport;
}

/** What is in a file. */
export function habitsInBackup(backup: HabitsBackup): { habits: number; days: number } {
  return countHabits(backup);
}

const fileName = "habits.json";
const textLimit = 64 * 1024 * 1024;

export function createHabitsBackup(source: HabitsBackupSource): HabitsBackupAccess {
  function write(zip: BackupWriter, folder: string): BackupJob {
    let state: BackupState = "working";
    return {
      step: () => {
        if (state === "working") {
          const records = source.current() ? source.read() : undefined;
          if (records === undefined) {
            state = "failed";
          } else {
            zip.writestr(folder + fileName, writeHabitsBackup(records));
            state = "done";
          }
        }
        return state;
      },
      stop: () => {
        if (state === "working") {
          state = "failed";
        }
      }
    };
  }

  function read(archive: BackupArchive, folder: string): HabitsBackup | undefined {
    const entry = archive.entries().find((item) => item.name === folder + fileName);
    if (entry === undefined || entry.size > textLimit) {
      return undefined;
    }
    try {
      return readHabitsBackup(archive.readText(entry.name, entry.size));
    } catch {
      return undefined;
    }
  }

  function add(backup: HabitsBackup, restore: boolean): HabitsImport {
    const job = source.add(backup, restore);
    let state: BackupState = "working";
    return {
      added: job.added,
      stop: job.stop,
      step: () => {
        if (state === "working") {
          if (!source.current()) {
            // Nothing goes to another profile. What is being saved belongs to the one
            // that was open and is whole.
            job.stop();
          }
          state = source.current() ? job.step() : "failed";
        }
        return state;
      }
    };
  }

  return {
    current: source.current,
    count: () => countHabits(source.read() ?? emptyRecords("")),
    write,
    read,
    plan: (backup, restore) =>
      source.current() ? source.plan(backup, restore) : undefined,
    add
  };
}

/** The same from the database of an older Breeze. */
export function olderHabitsBackup(
  database: Database,
  user: string
): HabitsBackup | undefined {
  try {
    return readBreezeDatabase(database, user);
  } catch {
    return undefined;
  }
}
