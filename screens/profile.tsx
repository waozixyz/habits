import { ProfileScreen } from "../../entity/screens/profile";
import { refreshAccount } from "../../entity/account/state";
import { state } from "../state";

export function openProfile() {
  refreshAccount();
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
