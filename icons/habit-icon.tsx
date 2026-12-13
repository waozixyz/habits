import { habitIcons, image } from "./catalog";

export function HabitIcon(props: {
  id: () => number;
  name: () => string;
  size?: number;
  color?: () => string;
}) {
  return (
    <div
      className="habit-icon"
      when={props.id() !== 0}
      width={props.size ?? 28}
      height={props.size ?? 28}
    >
      <p
        className="habit-letter"
        when={props.id() === -1}
        width={props.size ?? 28}
        height={props.size ?? 28}
        font-size={Math.floor((props.size ?? 28) * 0.8)}
        color={props.color ? props.color() : undefined}
      >
        {props.name()
          ? props
              .name()
              .slice(
                0,
                props.name().charCodeAt(0) >= 55296 &&
                  props.name().charCodeAt(0) <= 56319
                  ? 2
                  : 1
              )
          : "-"}
      </p>
      {props.id() > 0 && props.id() <= habitIcons.length ? (
        <img
          src={image}
          srcX={habitIcons[props.id() - 1].x}
          srcY={habitIcons[props.id() - 1].y}
          srcWidth={64}
          srcHeight={64}
          width={props.size ?? 28}
          height={props.size ?? 28}
          imageColor={props.color ? props.color() : "currentColor"}
          alt={props.name()}
        />
      ) : undefined}
    </div>
  );
}
