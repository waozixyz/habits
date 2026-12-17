import { print } from "ziran";
import { createInitialSync } from "../host/initial-sync";
function check(value: boolean, name: string) { if (!value) throw name; }
const first = createInitialSync();
check(!first.update("", "ok", true), "no account dialog");
check(first.update("alice", "ok", true), "first sync opens");
check(first.update("alice", "failed", false), "failure remains actionable");
check(first.update("alice", "ok", true), "retry stays visible");
check(!first.update("alice", "ok", false), "completion closes");
check(!first.update("alice", "ok", true), "routine sync stays quiet");
check(first.update("bob", "ok", true), "new account has its own first sync");
first.dismiss();
check(!first.update("bob", "ok", true), "dismissal persists during sync");
check(!first.update("", "unavailable", false), "logout closes");
check(first.update("bob", "ok", true), "login resets first sync");
first.reset();
check(!first.update("cached", "ok", false), "ready account needs no modal");
check(!first.update("cached", "ok", true), "ready account edits stay quiet");
print("PASS initial sync lifecycle");
