import coffee from "../assets/rewards/coffee.png";
import tea from "../assets/rewards/bubble-tea.png";
import chocolate from "../assets/rewards/chocolate.png";
import candle from "../assets/rewards/candle.png";
import soda from "../assets/rewards/soda.png";
import energy from "../assets/rewards/energy-drink.png";
import { HabitIcon } from "../icons/habit-icon";
import { state } from "../state";
import { t } from "../locale";
import type { Resource } from "ziran";
import { rewardIcon } from "./validation";

export function iconLabel(id: number): string {
  const key =
    id === 76
      ? "reward_icon_soda"
      : id === 85
        ? "reward_icon_coffee"
        : id === 86
          ? "reward_icon_bubble_tea"
          : id === 87
            ? "reward_icon_chocolate"
            : id === 88
              ? "reward_icon_candle"
              : id === 89
                ? "reward_icon_energy_drink"
                : "icon_label";
  return t(state.locale.value, key) + (key === "icon_label" ? " " + id : "");
}

function asset(id: number): Resource {
  return id === 76
    ? soda
    : id === 85
      ? coffee
      : id === 86
        ? tea
        : id === 87
          ? chocolate
          : id === 88
            ? candle
            : energy;
}

export function RewardIcon(props: {
  id: () => number;
  size?: number;
  color?: () => string;
}) {
  return (
    <div className="reward-icon" width={props.size ?? 28} height={props.size ?? 28}>
      <HabitIcon
        id={() =>
          rewardIcon(props.id()) === 76 || rewardIcon(props.id()) > 84
            ? 0
            : rewardIcon(props.id())
        }
        name={() => iconLabel(rewardIcon(props.id()))}
        size={props.size ?? 28}
        color={props.color || (() => "#0b0b0b")}
      />
      <img
        when={rewardIcon(props.id()) === 76 || rewardIcon(props.id()) > 84}
        src={asset(rewardIcon(props.id()))}
        width={props.size ?? 28}
        height={props.size ?? 28}
        imageColor={
          rewardIcon(props.id()) === 89
            ? props.color
              ? props.color()
              : "#0b0b0b"
            : undefined
        }
        alt={iconLabel(rewardIcon(props.id()))}
      />
    </div>
  );
}
