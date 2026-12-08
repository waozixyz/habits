import { statisticsWidth } from "./state";

export function Figure(props: {
  label: () => string;
  value: () => string;
  half?: boolean;
}) {
  return (
    <div
      className="statistics-figure"
      width={props.half ? (statisticsWidth() - 10) / 2 : statisticsWidth()}
    >
      <p className="statistics-value">{props.value()}</p>
      <p className="statistics-caption">{props.label()}</p>
    </div>
  );
}

export function FigurePair(props: {
  firstLabel: () => string;
  first: () => string;
  secondLabel: () => string;
  second: () => string;
}) {
  return (
    <div className="statistics-pair">
      <Figure half={true} label={props.firstLabel} value={props.first} />
      <Figure half={true} label={props.secondLabel} value={props.second} />
    </div>
  );
}
