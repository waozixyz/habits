import { goalKinds, goalLabel } from "../habit/questions";
import type { Goal } from "../data/records";
import { state } from "../state";
import { t } from "../locale";
import { fieldsFor, setGoalKind, setGoalValue } from "./state";
import { integer } from "../../../../modules/text/ascii";
import { validGoal } from "./goals";

export function GoalFields(props: {
  id: string;
  answerType: number;
  goal: () => Goal;
}) {
  return (
    <div className="goal-fields" when={props.answerType !== 1}>
      <div className="editor-control">
        <label htmlFor={`${props.id}-kind`}>
          {t(state.locale.value, "goal_label")}
        </label>
        <select
          id={`${props.id}-kind`}
          className="nav editor-select"
          value={props.goal().kind}
          onInput={(value) =>
            setGoalKind(props.id, props.answerType, props.goal(), integer(value))
          }
        >
          {goalKinds(props.answerType).map((kind) => (
            <option value={kind}>
              {t(state.locale.value, goalLabel(props.answerType, kind))}
            </option>
          ))}
        </select>
      </div>
      <div
        className="goal-bound"
        when={props.goal().kind === 1 || props.goal().kind === 3}
      >
        <label htmlFor={`${props.id}-low`}>
          {t(state.locale.value, goalLabel(props.answerType, 1))}
        </label>
        <input
          id={`${props.id}-low`}
          className="field"
          inputMode={props.answerType === 2 ? "numeric" : "text"}
          maxLength={props.answerType === 3 ? 5 : props.answerType === 5 ? 6 : 9}
          aria-label={t(state.locale.value, goalLabel(props.answerType, 1))}
          value={fieldsFor(props.id).low}
          onInput={(value) =>
            setGoalValue(props.id, props.answerType, props.goal(), false, value)
          }
        />
      </div>
      <div
        className="goal-bound"
        when={props.goal().kind === 2 || props.goal().kind === 3}
      >
        <label htmlFor={`${props.id}-high`}>
          {t(state.locale.value, goalLabel(props.answerType, 2))}
        </label>
        <input
          id={`${props.id}-high`}
          className="field"
          inputMode={props.answerType === 2 ? "numeric" : "text"}
          maxLength={props.answerType === 3 ? 5 : props.answerType === 5 ? 6 : 9}
          aria-label={t(state.locale.value, goalLabel(props.answerType, 2))}
          value={fieldsFor(props.id).high}
          onInput={(value) =>
            setGoalValue(props.id, props.answerType, props.goal(), true, value)
          }
        />
      </div>
      <p
        className="editor-hint"
        when={
          (props.answerType === 3 || props.answerType === 5) &&
          props.goal().kind >= 1 &&
          props.goal().kind <= 3
        }
      >
        {t(state.locale.value, "unit_hours")}:{t(state.locale.value, "unit_minutes")}
      </p>
      <p
        role="alert"
        when={!validGoal(props.answerType, props.goal(), fieldsFor(props.id))}
      >
        {t(state.locale.value, "goal_invalid")}
      </p>
    </div>
  );
}
