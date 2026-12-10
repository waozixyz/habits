import { ProfileScreen } from "waozi/entity/profile";
import { refreshAccount } from "waozi/entity/profile";
import { state } from "../state";
import { hosted, openHostProfile } from "../host/client";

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
