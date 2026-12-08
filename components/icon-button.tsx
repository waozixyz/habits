import { Icon } from "../../../../modules/icons/icon";

export function IconButton(props: {
  id?: string;
  icon: number;
  label: () => string;
  onClick: () => void;
}) {
  return (
    <button
      id={props.id}
      className="icon-button"
      aria-label={props.label()}
      title={props.label()}
      onClick={props.onClick}
    >
      <Icon
        id={() => props.icon}
        size={20}
        color={() => "#0b0b0b"}
        label={props.label}
      />
    </button>
  );
}
