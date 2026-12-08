import { ProfileScreen } from "../../entity/screens/profile";
import { accountsAvailable, refreshAccount } from "../../entity/account/state";
import { refreshProfile } from "../../entity/profile/state";
import { state } from "../state";

export function openProfile() {
  if (accountsAvailable.value) {
    refreshAccount();
  } else {
    refreshProfile();
  }
  state.screen.value = "profile";
}

export function Profile() {
  return (
    <ProfileScreen
      active={() => state.screen.value === "profile"}
      locale={() => state.locale.value}
      onBack={() => {
        state.screen.value = "overview";
      }}
      unlocked={(app) => app === "habits"}
    />
  );
}
