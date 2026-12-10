import { ProfilePicture } from "waozi-apps/entity/profile";
import { profilePicture } from "waozi-apps/entity/profile";
import { openProfile } from "../screens/profile";
import { state } from "../state";
import { t } from "../locale";
import { hosted, hostPicture } from "../host/client";

export function ProfileButton() {
  return (
    <button
      id="open-profile"
      className="icon-button profile-button"
      aria-label={t(state.locale.value, "entity_profile")}
      title={t(state.locale.value, "entity_profile")}
      onClick={openProfile}
    >
      <ProfilePicture
        choice={() => (hosted.value ? hostPicture.value : profilePicture("habits"))}
        size={40}
        label={() => t(state.locale.value, "entity_profile")}
        avatar={true}
      />
    </button>
  );
}
