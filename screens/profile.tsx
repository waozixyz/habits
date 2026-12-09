import { ProfileScreen } from "../../entity/screens/profile";
import { refreshAccount } from "../../entity/account/state";
import { state } from "../state";
import { hosted, openHostProfile, profileProblem } from "../host/client";
import { viewport } from "ziran/ui";
import { Dialog } from "../../../../modules/ui/dialog";
import { t } from "../locale";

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
      onBack={() => {
        state.screen.value = "overview";
      }}
      unlocked={(app) => app === "habits"}
    />
  );
}

export function ProfileNotice() {
  return (
    <Dialog
      id="profile-open-error"
      open={() => profileProblem.value !== ""}
      label={() => t(state.locale.value, "entity_profile")}
      width={() => Math.min(360, Math.max(0, viewport().width - 32))}
      onCancel={() => {
        profileProblem.value = "";
      }}
    >
      <p role="alert">{t(state.locale.value, profileProblem.value)}</p>
      <button
        id="profile-error-done"
        className="mui-filled"
        onClick={() => {
          profileProblem.value = "";
        }}
      >
        {t(state.locale.value, "done_button")}
      </button>
    </Dialog>
  );
}
