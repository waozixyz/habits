import type { KeyEvent } from "ziran/ui";
import { Icon } from "../../../../modules/icons/icon";

export function IconButton(props: {
  id?: string;
  className?: string;
  icon: number;
  label: () => string;
  onClick: () => void;
  onKeyDown?: (event: KeyEvent) => boolean;
}) {
  return (
    <button
      id={props.id}
      className={props.className ?? "icon-button"}
      aria-label={props.label()}
      title={props.label()}
      onClick={props.onClick}
      onKeyDown={(event) => (props.onKeyDown ? props.onKeyDown(event) : false)}
    >
      <Icon id={() => props.icon} size={20} label={props.label} />
    </button>
  );
}
