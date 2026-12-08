import { setHost, refreshHost } from "./client";
import { restoreView } from "./view";
import { recordOwner } from "../data/client";
import type { Status } from "../data/endpoints";
import type { HabitsHost } from "./contracts";

export function connect(host: HabitsHost): Status {
  const status: Status = setHost(host);
  restoreView();
  return status;
}

export function refresh(): Status {
  const owner = recordOwner.value,
    status: Status = refreshHost();
  if (owner !== recordOwner.value) {
    restoreView();
  }
  return status;
}
