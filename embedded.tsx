import { App as HabitsView } from "./app-view";
import { connect, refresh } from "./host/session";
import { connectServices as services } from "./host/services";
import type { HabitsHost as Host, ProfileHost } from "./host/contracts";
import { handle } from "./host/protocol";
import type { Request, Response } from "ziran/app/protocol";
import { model, writeStatus } from "./data/client";
import { linkWriteStatus } from "./links/client";
import { connectInstalledServices } from "./host/installed-client";
import type { InstalledHabitsScope } from "./host/installed-client";
import { restorePreferences, setLocale } from "./state";

export type HabitsHost = Host;
export type { InstalledHabitsScope } from "./host/installed-client";

export interface HabitsTabSession {
  frame: (time: number) => boolean;
}

export function connectHost(host: HabitsHost) {
  return connect(host);
}

export function refreshHost() {
  return refresh();
}

export function handleRequest(request: Request): Response {
  return handle(request);
}

export function connectServices(
  call: (endpoint: string, request: string) => string | undefined
): HabitsHost {
  return services(call);
}

export function createHabitsTab(
  selected: () => InstalledHabitsScope | undefined,
  profile?: ProfileHost
): HabitsTabSession {
  const installed = connectInstalledServices(selected, profile);
  let connected = false;
  return {
    frame: (time) => {
      const changed = installed.frame(time);
      if (!connected) {
        connected = true;
        connect(installed.host);
        return true;
      }
      const revision = model.value.revision;
      const records = writeStatus.value,
        links = linkWriteStatus.value;
      if (changed || records === "pending" || links === "pending") {
        refresh();
        if (model.value.revision !== revision) {
          restorePreferences();
        }
        return (
          changed || writeStatus.value !== records || linkWriteStatus.value !== links
        );
      }
      return false;
    }
  };
}

export function App(props: { session?: HabitsTabSession; locale?: () => string } = {}) {
  let previousLocale: string | undefined;
  return (
    <HabitsView
      frame={(time) => {
        const changed = props.session !== undefined && props.session.frame(time);
        const locale = props.locale === undefined ? undefined : props.locale();
        if (locale !== undefined && (locale !== previousLocale || changed)) {
          previousLocale = locale;
          setLocale(locale);
          return true;
        }
        return changed;
      }}
    />
  );
}
