export function Field(props: {
  id: string;
  label: () => string;
  value: () => string | number;
  change: (value: string) => void;
  type?:
    | "text"
    | "password"
    | "email"
    | "url"
    | "tel"
    | "search"
    | "number"
    | "date"
    | "time"
    | "datetime-local"
    | "month"
    | "week";
  multiline?: boolean;
  min?: number;
  max?: number;
}) {
  return (
    <div className="field-group">
      <label
        htmlFor={props.multiline ? `${props.id}-multiline` : props.id}
        className="form-label"
      >
        {props.label()}
      </label>
      <input
        id={props.id}
        className="field"
        type={props.type || "text"}
        min={props.min}
        max={props.max}
        aria-label={props.label()}
        value={props.value()}
        onInput={props.change}
        when={!props.multiline}
      />
      <textarea
        id={`${props.id}-multiline`}
        className="field"
        aria-label={props.label()}
        value={props.value()}
        onInput={props.change}
        when={!!props.multiline}
      />
    </div>
  );
}
