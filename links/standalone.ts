import { openDiaryDay } from "../../diary/view";
import type { PhotoDownload } from "../../diary/attachments";
import { startDiaryPhoto } from "../../diary/photo";
import type { BoundSession } from "../../../../modules/mesh/login";
import type { LinkDay, LinkEdit, LinkOpen, LinkTarget } from "../data/records";
import type { Status } from "../data/endpoints";
import { refreshLinks } from "./client";
import type { LinkRead, LinkReceipt, LinkStore } from "./contracts";
import { diaryId } from "./diary-account";
import { diarySource } from "./rules";

export function activeLinks(
  practice: { read: () => LinkRead; edit: (change: LinkEdit) => LinkReceipt },
  journal: {
    read: () => LinkRead;
    day: (date: number) => { status: Status; document: string };
    save: (date: number, base: string, text: string) => Status;
    photoDownload?: (
      destination: string,
      preview: boolean
    ) => PhotoDownload | undefined;
  },
  current: () => boolean,
  request: () => void,
  session?: () => BoundSession | undefined
) {
  let practiceFailed = false,
    diaryFailed = false;

  function combine(a: LinkRead, b: LinkRead): LinkRead {
    if (a.data === undefined && b.data === undefined) {
      const failed =
        practiceFailed || diaryFailed || a.status === "failed" || b.status === "failed";
      return { status: failed ? "failed" : "unavailable" };
    }
    const targets: LinkTarget[] = [],
      days: LinkDay[] = [],
      versions: string[] = [];
    const providers = [a, b];
    for (let i = 0; i < providers.length; i++) {
      const value = providers[i].data;
      versions.push(value === undefined ? "" : value.revision);
      if (value !== undefined) {
        for (let j = 0; j < value.targets.length; j++) {
          targets.push(value.targets[j]);
        }
        for (let j = 0; j < value.days.length; j++) {
          days.push(value.days[j]);
        }
      }
    }
    return {
      status: "ok",
      data: { revision: versions[0] + "/" + versions[1], targets, days }
    };
  }

  function read(): LinkRead {
    return current()
      ? combine(practice.read(), journal.read())
      : { status: "unavailable" };
  }

  function edit(change: LinkEdit): LinkReceipt {
    if (!current()) {
      return { status: "unavailable", revision: "" };
    }
    const a = practice.read(),
      b = journal.read();
    const combined = combine(a, b).data;
    if (combined === undefined || a.data === undefined) {
      return { status: a.status, revision: "" };
    }
    if (combined.revision !== change.base) {
      return { status: "conflict", revision: combined.revision };
    }
    const result = practice.edit({
      base: a.data.revision,
      id: change.id,
      session_id: change.session_id,
      rounds: change.rounds,
      deleted: change.deleted
    });
    if (result.status === "ok") {
      request();
    }
    if (result.revision !== "") {
      result.revision += "/" + (b.data === undefined ? "" : b.data.revision);
    }
    return result;
  }

  function open(link: LinkOpen): Status {
    if (!current()) {
      return "unavailable";
    }
    if (link.source !== diarySource || link.id !== diaryId) {
      return "invalid";
    }
    const saved = journal.day(link.local_date);
    if (saved.status !== "ok" && saved.status !== "missing") {
      return saved.status;
    }
    const download = journal.photoDownload;
    const openPhoto =
      download === undefined || session === undefined
        ? undefined
        : (destination: string) => {
            const plan = current() ? download(destination, false) : undefined;
            return plan === undefined
              ? undefined
              : startDiaryPhoto(plan, session, current);
          };
    const opened = openDiaryDay(
      link.local_date,
      saved.document,
      (text) => {
        if (!current()) {
          return "unavailable";
        }
        const result = journal.save(link.local_date, saved.document, text);
        if (result === "ok") {
          refreshLinks();
          request();
        }
        return result;
      },
      openPhoto
    );
    return opened ? "ok" : "failed";
  }

  function practiceChanged(failed: boolean, refreshed: boolean) {
    practiceFailed = failed;
    if (failed || refreshed) {
      refreshLinks();
    }
  }

  function diaryChanged(failed: boolean, refreshed: boolean) {
    diaryFailed = failed;
    if (failed || refreshed) {
      refreshLinks();
    }
  }

  const store: LinkStore = { read, edit, open };
  return { store, practiceChanged, diaryChanged };
}
