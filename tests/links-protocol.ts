// Real SDK provider -> legacy Habits endpoint consumer -> SDK registry.
import { print } from "ziran";
import { createLinkService } from "ziran/app/links";
import type { LinkProvider, Links, LinkEdit } from "ziran/app/links";
import { linkEndpoints, validLinkName } from "../links/contracts";
import { createLinkRegistry, linkCapability, linkVersion } from "../links/providers";
import {
  decodeLinkRead,
  encodeLinkEdit,
  encodeLinkOpen,
  validLinks
} from "../links/wire";
import { installedLinksContract, installedLinksEndpoints } from "../links/service";
import { linkStore } from "../links/transport";
import { canEditSession, sessionChange } from "../links/sessions";
import { diary, sunSalutation, roundSeconds } from "../links/rules";

function check(ok: boolean, message: string) {
  if (!ok) {
    throw message;
  }
}
function snapshot(): Links {
  return {
    revision: "r1",
    targets: [
      {
        source: 0,
        id: "focus",
        activity: 7,
        mask: 0,
        name: "Focus",
        name_key: "",
        icon: 0,
        view: "rounds"
      }
    ],
    days: [
      {
        source: 0,
        id: "same-session",
        activity: 7,
        local_date: 20261216,
        started_at: 1797440000,
        updated_at: 1797440000,
        mood: 0,
        rounds: [30, 60],
        details: {
          version: 1,
          duration_seconds: 90,
          repetitions: 0,
          start_seconds: 0,
          end_seconds: 0,
          cycles: 0,
          item: "",
          title: ""
        }
      }
    ]
  };
}
check(
  linkCapability === "xyz.waozi.habits.links" && linkVersion === 1,
  "legacy capability"
);
check(
  installedLinksContract.name === linkCapability &&
    installedLinksContract.version === 1,
  "contract adapter"
);
check(installedLinksEndpoints.openLink === linkEndpoints.openLink, "endpoint adapter");
check(
  linkEndpoints.describeLinks === "habits.v1.links.describe" &&
    linkEndpoints.links === "habits.v1.links.read" &&
    linkEndpoints.editLink === "habits.v1.links.edit" &&
    linkEndpoints.editLinkResult === "habits.v1.links.edit-result" &&
    linkEndpoints.openLink === "habits.v1.links.open",
  "all legacy endpoints"
);
check(
  validLinkName("independent-provider") && !validLinkName("Bad Provider"),
  "name validation"
);

let saved = snapshot(),
  edits = 0,
  opens = 0,
  calls = 0,
  pending = false;
let lastEdit: LinkEdit | undefined;
const scope = { owner: "selected-owner", node: "https://mesh.waozi.xyz" };
let active = true;
const provider: LinkProvider = {
  id: "independent-provider",
  source: 0,
  read: () => ({ status: "ok", data: saved }),
  edit: (change) => {
    edits++;
    lastEdit = change;
    return {
      status: "unavailable",
      revision: "",
      poll: () => (pending ? undefined : { status: "ok", revision: "r2" })
    };
  },
  open: (link) => {
    opens++;
    return link.app === provider.id ? "ok" : "invalid";
  }
};
const service = createLinkService(provider.id, () =>
  active ? { scope, provider } : undefined
);
function call(endpoint: string, request: string): string {
  calls++;
  return service(JSON.stringify({ endpoint, request, scope }));
}
const store = linkStore(call);
check(
  service("api") === JSON.stringify({ id: provider.id, api: 1 }),
  "service identity"
);
const read = store.read!();
check(
  read.status === "ok" && read.data !== undefined && validLinks(read.data),
  "real service read through consumer wrapper"
);
check(decodeLinkRead("{bad").status === "failed", "malformed reply");
const before = calls;
check(
  store.open!({ source: 0, app: provider.id, id: "focus", local_date: 0 }) ===
    "invalid" && calls === before,
  "invalid open does not call provider"
);
check(
  store.open!({ source: 0, app: provider.id, id: "focus", local_date: 20261216 }) ===
    "ok" && opens === 1,
  "source zero open"
);
check(
  encodeLinkOpen({ source: 2, id: "", local_date: 20261216 }) ===
    JSON.stringify({ source: 2, id: "", local_date: 20261216 }),
  "old Diary day bytes"
);
const legacyEdit: LinkEdit = {
  base: "r1",
  id: "edit-1",
  session_id: "same-session",
  deleted: false,
  rounds: [-2147483648, 2147483647]
};
check(
  encodeLinkEdit(legacyEdit) ===
    JSON.stringify({
      base: "r1",
      id: "edit-1",
      session_id: "same-session",
      deleted: false,
      rounds: [-2147483648, 2147483647]
    }),
  "legacy edit bytes and signed bounds"
);
check(
  service(
    JSON.stringify({
      endpoint: linkEndpoints.links,
      request: "{}",
      scope: { owner: "other", node: scope.node }
    })
  ).includes("unavailable"),
  "account scope enforced"
);

// The provider service owns pending receipts and deduplicates edit requests.
const remoteChange = {
  base: "r1",
  id: "remote-edit",
  session_id: "same-session",
  rounds: [45],
  deleted: false
};
pending = true;
const remoteRequest = JSON.stringify(remoteChange);
check(
  call(linkEndpoints.editLink, remoteRequest).includes("pending"),
  "service pending receipt"
);
check(
  call(linkEndpoints.editLink, remoteRequest).includes("pending") &&
    Number(edits) === 1,
  "service idempotent replay"
);
check(
  call(
    linkEndpoints.editLink,
    JSON.stringify({ ...remoteChange, rounds: [46] })
  ).includes("invalid") && Number(edits) === 1,
  "receipt id cannot change payload"
);
pending = false;
check(
  call(linkEndpoints.editLinkResult, JSON.stringify({ id: remoteChange.id })).includes(
    "r2"
  ),
  "service edit result endpoint"
);
check(
  call(linkEndpoints.editLink, remoteRequest).includes("r2") && Number(edits) === 1,
  "settled service replay"
);
edits = 0;

let commits = 0;
const registry = createLinkRegistry(
  () => active,
  () => {
    commits++;
  }
);
const unregister = registry.register(provider);
check(unregister !== undefined, "arbitrary source zero provider accepted");
const other: LinkProvider = {
  id: "another-app",
  source: 0,
  read: () => ({ status: "ok", data: snapshot() })
};
check(
  registry.register(other) !== undefined,
  "multiple source zero providers accepted"
);
check(registry.register(provider) === undefined, "duplicate identity rejected");
const combined = registry.store.read!().data!;
check(
  combined.targets.length === 2 &&
    combined.targets[0].app === provider.id &&
    combined.targets[1].app === other.id,
  "registry qualifies arbitrary identities"
);
check(
  saved.targets[0].app === undefined && saved.days[0].app === undefined,
  "provider snapshot not mutated"
);
const change = sessionChange(
  combined,
  combined.days[0],
  0,
  "save-round",
  "45",
  "edit-2"
)!;
check(
  change !== undefined && change.app === provider.id && change.rounds[0] === 45,
  "consumer edit retains app identity"
);
pending = true;
const receipt = registry.store.edit!(change);
check(receipt.poll !== undefined && receipt.poll!() === undefined, "pending edit");
pending = false;
check(
  receipt.poll!()!.status === "ok" &&
    commits === 1 &&
    Number(edits) === 1 &&
    lastEdit!.base === "r1",
  "provider revision and durable completion"
);
const ambiguous = registry.store.edit!({
  base: combined.revision,
  id: "edit-3",
  session_id: "same-session",
  rounds: [],
  deleted: true
});
check(ambiguous.status === "conflict", "unnamed duplicate session ownership rejected");

// Preserve Habits-only historic view inference without changing provider data.
const historic = snapshot();
historic.targets[0].view = undefined;
historic.targets[0].mask = diary;
check(
  !canEditSession(historic, historic.days[0], false),
  "legacy Diary remains open only"
);
historic.targets[0].mask = sunSalutation;
check(
  canEditSession(historic, historic.days[0], false) &&
    !canEditSession(historic, historic.days[0], true),
  "legacy repetition view"
);
historic.targets[0].mask = 0;
check(
  canEditSession(historic, historic.days[0], true) &&
    historic.targets[0].view === undefined,
  "historic rounds inferred without mutation"
);
historic.targets[0].view = "open";
check(
  !canEditSession(historic, historic.days[0], false),
  "advertised view wins over legacy mask"
);
historic.targets[0].view = "rounds";
historic.targets[0].editable = false;
check(
  !canEditSession(historic, historic.days[0], true),
  "advertised edit restriction retained"
);
check(
  roundSeconds("999") === 999 && roundSeconds("0") !== roundSeconds("0"),
  "round parser compatibility"
);
active = false;
check(registry.store.read!().status === "unavailable", "scope lifetime enforced");
unregister!();
print("PASS Habits neutral link consumer and v1 compatibility");
