import { Snackbar } from "ziran/mui/snackbar";
import { ProfileScreen, refreshAccount } from "waozi/entity/profile";
import { state } from "../state";
import { hosted, openHostProfile, syncStatus } from "../host/client";
import { t } from "../locale";
import { BreezeImportAction } from "../imports/action";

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
          <Snackbar
            id="habits-sync"
            open={() => syncStatus.value === "failed"}
            message={() => t(state.locale.value, "sync_unavailable")}
            closeLabel={() => t(state.locale.value, "close_button")}
          />
          <BreezeImportAction />
        </div>
      }
      onBack={() => {
        state.screen.value = "overview";
      }}
    />
  );
}
