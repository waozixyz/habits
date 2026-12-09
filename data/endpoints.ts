export const endpoints = {
  read: "habits.v1.records.read",
  commit: "habits.v1.records.commit",
  account: "habits.v1.account.read",
  events: "habits.v1.entity.events",
  describeLinks: "habits.v1.links.describe",
  links: "habits.v1.links.read",
  editLink: "habits.v1.links.edit",
  editLinkResult: "habits.v1.links.edit-result",
  openLink: "habits.v1.links.open",
  sync: "habits.v1.sync"
};
import type { Status as ReplyStatus } from "../../../../modules/rpc/reply";

export type Status = ReplyStatus;
