import { App as HabitsView } from "./app-view";
import { connect, refresh } from "./host/session";
import { connectServices as services } from "./host/services";
import type { HabitsHost as Host, ProfileHost } from "./host/contracts";
import { handle } from "./host/protocol";
import type { Request, Response } from "ziran/app/protocol";
import { model, readStatus, recordOwner, writeStatus } from "./data/client";
import { linkWriteStatus } from "./links/client";
import { connectInstalledServices } from "./host/installed-client";
import type { InstalledHabitsScope } from "./host/installed-client";
import { setLocale } from "./state";
import { localHabitsScope } from "./legacy-contract";
import type { LegacyHabitsScope } from "./legacy-contract";
import { languageCodes } from "ziran/i18n/languages";
import { filled } from "ziran/text/format";
import { account, accountStatus, hosted, ownsHost } from "./host/client";
import { archive } from "./navigation/overview";
import { drag } from "./list/reorder";
import { inactiveCount } from "./list/presentation";
import { ArchiveIcon } from "./components/archive-icon";
import { t } from "./locale";

export type HabitsHost = Host;
export type { InstalledHabitsScope } from "./host/installed-client";
export const HabitsArchiveIcon = ArchiveIcon;

export interface HabitsArchiveAction {
  /** Available only for this session's current readable record scope. */
  scope: () => LegacyHabitsScope | undefined;
  label: (localeCode: string) => string;
  /** Rechecks availability; the host selects Habits only when this returns true. */
  open: () => boolean;
}

export interface HabitsTabSession {
  /** Keep polling while the host Profile displays the Archive action too. */
  frame: (time: number) => boolean;
  archive: HabitsArchiveAction;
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
  function scope(): LegacyHabitsScope | undefined {
    const owner = recordOwner.value;
    if (!connected || profile === undefined || !ownsHost(installed.host)) {
      return undefined;
    }
    const current = selected(),
      active = account.value;
    const expected = current === undefined || current.localUser === undefined
      ? current
      : localHabitsScope(current.localUser);
    if (
      current === undefined ||
      !hosted.value ||
      !ownsHost(installed.host) ||
      owner !== recordOwner.value ||
      accountStatus.value !== "ok" ||
      readStatus.value !== "ok" ||
      expected === undefined ||
      active.id !== expected.owner ||
      active.node !== expected.node
    ) {
      return undefined;
    }
    return { owner: current.owner, node: current.node, localUser: current.localUser };
  }
  return {
    archive: {
      scope,
      label: (localeCode) => {
        let locale = 0;
        for (let i = 0; i < languageCodes.length; i++) {
          if (languageCodes[i] === localeCode) {
            locale = i;
          }
        }
        return filled(t(locale, "inactive_section"), inactiveCount());
      },
      open: () => {
        const owner = recordOwner.value,
          before = scope();
        if (before === undefined) {
          return false;
        }
        refresh();
        const after = scope();
        if (
          after === undefined ||
          owner !== recordOwner.value ||
          before.owner !== after.owner ||
          before.node !== after.node ||
          before.localUser !== after.localUser
        ) {
          return false;
        }
        drag.cancel();
        archive();
        return true;
      }
    },
    frame: (time) => {
      const changed = installed.frame(time);
      if (!connected) {
        connected = true;
        connect(installed.host);
        return true;
      }
      const revision = model.value.revision,
        records = writeStatus.value,
        links = linkWriteStatus.value;
      if (changed || records === "pending" || links === "pending") {
        refresh();
        return (
          changed ||
          model.value.revision !== revision ||
          writeStatus.value !== records ||
          linkWriteStatus.value !== links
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
