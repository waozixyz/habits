import { habits, complete } from "./habit/selectors";
import { toggleDay } from "./habit/actions";
import { hasDay } from "./list/window";
import { today } from "ziran/time/time";
import { App as HabitsView } from "./app-view";
import { connect, refresh } from "./host/session";
import { connectServices as services } from "./host/services";
import type { HabitsHost as Host, ProfileHost } from "./host/contracts";
import { handle } from "./host/protocol";
import type { Request, Response } from "ziran/app/protocol";
import { model, readStatus, recordOwner, writeStatus } from "./data/client";
import { habitMetrics } from "./habit/achievements";
import { links as linkedDays, linkWriteStatus } from "./links/client";
import { connectInstalledServices } from "./host/installed-client";
import type { InstalledHabitsScope } from "./host/installed-client";
import { createModuleProvider } from "./host/module";
import type {
  HabitsImportReceipt,
  HabitsModuleOptions,
  HabitsModuleScope
} from "./host/module";
import { setLocale, state } from "./state";
import { localHabitsScope } from "./imports/breeze-contract";
import type { LegacyHabitsBatch, LegacyHabitsScope } from "./imports/breeze-contract";
import { languageCodes } from "ziran/i18n/languages";
import { filled } from "ziran/text/format";
import { account, accountStatus, hosted, ownsHost } from "./host/client";
import { archive } from "./navigation/overview";
import { drag } from "./list/reorder";
import { inactiveCount } from "./list/presentation";
import { ArchiveIcon } from "./components/archive-icon";
import { reminderFrame } from "./reminder/reminders";
import { t } from "./locale";
import { activeHabitPrintLists, createHabitPrinting } from "./printing";
import type { PrintSession } from "waozi/printing/embedded";

export { habitArchiveDropVisible } from "./list/reorder";
export { offerPracticeHabit } from "./habit/practice";
export type HabitsHost = Host;
export { back as habitsBack } from "./navigation/actions";
export type { InstalledHabitsScope } from "./host/installed-client";
export type {
  HabitsImportReceipt,
  HabitsModuleOptions,
  HabitsModuleScope
} from "./host/module";
export const HabitsArchiveIcon = ArchiveIcon;

export interface HabitsArchiveAction {
  /** Available only for this session's current readable record scope. */
  scope: () => LegacyHabitsScope | undefined;
  label: (localeCode: string) => string;
  /** Rechecks availability; the host selects Habits only when this returns true. */
  open: () => boolean;
}

export interface HabitsTabSession {
  printing?: PrintSession;
  /** Keep polling while the host Profile displays the Archive action too. */
  frame: (time: number) => boolean;
  archive: HabitsArchiveAction;
}

/** These actions are scoped to the host whose record store is currently readable.
 * Only single-tap habits can be completed without opening their own editor. */
export function todayChoices(session: HabitsTabSession): string[] | undefined {
  if (!session.archive.scope()) {
    return undefined;
  }
  return habits()
    .filter((item) => !item.deactivated && !item.deleted_at && hasDay(item, 0))
    .map((item) => item.name);
}

/** Paper templates use all active habits from this session's readable account. */
export function printableHabits(session: HabitsTabSession) {
  if (
    !session.archive.scope() ||
    readStatus.value !== "ok" ||
    writeStatus.value === "pending"
  )
    return undefined;
  return activeHabitPrintLists();
}

export interface TodayHabit {
  name: string;
  done: boolean;
  /** False when completing it needs the habit's own editor. */
  quick: boolean;
}

/** Today's scheduled habits for host status menus. */
export function todayHabits(session: HabitsTabSession): TodayHabit[] | undefined {
  if (!session.archive.scope()) {
    return undefined;
  }
  const date = today();
  return habits()
    .filter((item) => !item.deactivated && !item.deleted_at && hasDay(item, 0))
    .map((item) => ({
      name: item.name,
      done: complete(item.id, date),
      quick: !(
        item.counter_enabled ||
        item.span ||
        item.questions.length ||
        item.sync_mode ||
        item.linked_targets?.length
      )
    }));
}

export function checkInToday(session: HabitsTabSession, name: string): () => string {
  const owner = recordOwner.value;
  const date = today();
  if (!session.archive.scope() || writeStatus.value === "pending") {
    return () => "unavailable";
  }
  const matches = habits().filter(
    (item) =>
      !item.deactivated &&
      !item.deleted_at &&
      hasDay(item, 0) &&
      item.name.toLowerCase() === name.toLowerCase()
  );
  if (matches.length !== 1) {
    return () => (matches.length ? "ambiguous" : "not_found");
  }
  const item = matches[0];
  if (complete(item.id, date)) {
    return () => "habit_completed";
  }
  if (
    item.counter_enabled ||
    item.span ||
    item.questions.length ||
    item.sync_mode ||
    item.linked_targets?.length
  ) {
    return () => "unavailable";
  }
  toggleDay(item.id, date);
  return () => {
    if (owner !== recordOwner.value || !session.archive.scope()) {
      return "unavailable";
    }
    if (writeStatus.value === "pending") {
      return "";
    }
    return writeStatus.value === "ok" && complete(item.id, date)
      ? "habit_completed"
      : "failed";
  };
}

export interface HabitsModuleSession extends HabitsTabSession {
  importBatch: (
    scope: LegacyHabitsScope,
    batch: LegacyHabitsBatch
  ) => HabitsImportReceipt;
  linksChanged: () => void;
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
  return createTabSession(
    installed,
    () => (profile === undefined ? undefined : selected()),
    false
  );
}

export function createHabitsModule(
  selected: () => HabitsModuleScope | undefined,
  options: HabitsModuleOptions = {}
): HabitsModuleSession {
  const provider = createModuleProvider(selected, options);
  const session = createTabSession(provider, provider.scope, true);
  return {
    printing: session.printing,
    frame: (time) => {
      const changed = session.frame(time);
      if (ownsHost(provider.host)) {
        reminderFrame();
      }
      return changed;
    },
    archive: session.archive,
    importBatch: provider.importBatch,
    linksChanged: provider.linksChanged
  };
}

function createTabSession(
  provider: { host: HabitsHost; frame: (time: number) => boolean },
  selected: () => LegacyHabitsScope | undefined,
  guest: boolean
): HabitsTabSession {
  let connected = false;
  function scope(): LegacyHabitsScope | undefined {
    const owner = recordOwner.value;
    if (!connected || !ownsHost(provider.host)) {
      return undefined;
    }
    const current = selected(),
      active = account.value;
    const expected =
      current === undefined || current.localUser === undefined
        ? current
        : localHabitsScope(current.localUser);
    if (
      current === undefined ||
      !hosted.value ||
      !ownsHost(provider.host) ||
      owner !== recordOwner.value ||
      readStatus.value !== "ok" ||
      expected === undefined
    ) {
      return undefined;
    }
    const identity =
      expected.owner === "" && expected.node === "" && guest
        ? accountStatus.value === "missing"
        : accountStatus.value === "ok" &&
          active.id === expected.owner &&
          active.node === expected.node;
    if (!identity) {
      return undefined;
    }
    return {
      owner: current.owner,
      node: current.node,
      localUser: current.localUser
    };
  }
  const printing = createHabitPrinting(() => {
    const selected = scope();
    return selected === undefined ? undefined : JSON.stringify(selected);
  });
  return {
    printing,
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
      const changed = provider.frame(time);
      if (!connected) {
        connected = true;
        connect(provider.host);
        return true;
      }
      if (!ownsHost(provider.host)) {
        return false;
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
  return (
    <HabitsView
      printing={props.session?.printing}
      frame={(time) => {
        const changed = props.session !== undefined && props.session.frame(time);
        const locale = props.locale === undefined ? undefined : props.locale();
        // A render can replace this callback. Compare with the applied language.
        const applied = state.locale.value;
        if (locale !== undefined && locale !== languageCodes[applied]) {
          setLocale(locale);
          return changed || state.locale.value !== applied;
        }
        return changed;
      }}
    />
  );
}

// Reuse the current readable projections. No separate history, cursor or IO.
export function habitAchievementReader(session: HabitsTabSession) {
  let previous = model.value,
    previousLinks = linkedDays.value,
    generation = 0;
  let snapshot: { revision: string; counts: Record<string, number> } | undefined;
  return () => {
    if (
      session.archive.scope() === undefined ||
      writeStatus.value !== "ok" ||
      linkWriteStatus.value === "pending"
    ) {
      return undefined;
    }
    if (!snapshot || previous !== model.value || previousLinks !== linkedDays.value) {
      previous = model.value;
      previousLinks = linkedDays.value;
      snapshot = {
        revision: String(++generation),
        counts: habitMetrics(previous, previousLinks)
      };
    }
    return snapshot;
  };
}
