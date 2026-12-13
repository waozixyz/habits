import {
  ProfileAction,
  ProfileScreen,
  accountStatus,
  refreshAccount
} from "waozi/entity/profile";
import { state } from "../state";
import { hosted, openHostProfile, syncStatus } from "../host/client";
import { readStatus } from "../data/client";
import { archive } from "../navigation/overview";
import { drag } from "../list/reorder";
import { ArchiveIcon } from "../components/archive-icon";
import { inactiveCount } from "../list/presentation";
import { filled } from "ziran/text/format";
import { t } from "../locale";
import { BreezeImportAction } from "../imports/action";

export function archiveAvailable(): boolean {
  return (
    !hosted.value &&
    state.screen.value === "profile" &&
    accountStatus.value === "ok" &&
    readStatus.value === "ok"
  );
}

export function openArchivedHabits() {
  refreshAccount();
  if (archiveAvailable()) {
    drag.cancel();
    archive();
  }
}

export function openProfile() {
  if (hosted.value) {
    openHostProfile();
    return;
  }
  refreshAccount();
  state.screen.value = "profile";
}

export function Profile() {
  return (
    <ProfileScreen
      active={() => !hosted.value && state.screen.value === "profile"}
      locale={() => state.locale.value}
      pictureApp="habits"
      actions={
        <div className="habits-profile-actions">
          <ProfileAction
            id="habits-archive"
            label={() =>
              filled(t(state.locale.value, "inactive_section"), inactiveCount())
            }
            icon={<ArchiveIcon size={22} />}
            onActivate={openArchivedHabits}
            when={archiveAvailable}
          />
          <p role="status" when={syncStatus.value === "failed"}>
            {t(state.locale.value, "sync_unavailable")}
          </p>
          <BreezeImportAction />
        </div>
      }
      onBack={() => {
        state.screen.value = "overview";
      }}
    />
  );
}
