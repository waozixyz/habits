import { linkEndpoints } from "../links/contracts";

export const endpoints = {
  read: "habits.v1.records.read",
  commit: "habits.v1.records.commit",
  account: "habits.v1.account.read",
  events: "habits.v1.entity.events",
  describeLinks: linkEndpoints.describeLinks,
  links: linkEndpoints.links,
  editLink: linkEndpoints.editLink,
  editLinkResult: linkEndpoints.editLinkResult,
  openLink: linkEndpoints.openLink,
  sync: "habits.v1.sync"
};
import type { Status as ReplyStatus } from "../../../../modules/rpc/reply";

export type Status = ReplyStatus;
