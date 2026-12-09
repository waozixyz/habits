import { ProfilePicture } from "../../entity/pictures/image";
import { profilePicture } from "../../entity/profile/state";
import { openProfile } from "../screens/profile";
import { state } from "../state";
import { t } from "../locale";
import { hosted, hostPicture } from "../host/client";

export function ProfileButton() {
  return (
    <button
      id="open-profile"
      className="icon-button"
      aria-label={t(state.locale.value, "entity_profile")}
      title={t(state.locale.value, "entity_profile")}
      onClick={openProfile}
    >
      <ProfilePicture
        choice={() => (hosted.value ? hostPicture.value : profilePicture("habits"))}
        size={32}
        label={() => t(state.locale.value, "entity_profile")}
      />
    </button>
  );
}
