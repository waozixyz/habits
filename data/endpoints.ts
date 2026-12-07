export const endpoints = {
  read: "habits.v1.records.read", commit: "habits.v1.records.commit",
  account: "habits.v1.account.read", events: "habits.v1.entity.events",
  links: "habits.v1.links.read", editLink: "habits.v1.links.edit",
  openLink: "habits.v1.links.open", sync: "habits.v1.sync",
};
export type Status = "failed" | "ok" | "missing" | "unavailable" | "conflict" | "invalid";
