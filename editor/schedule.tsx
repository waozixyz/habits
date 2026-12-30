import {
  schedule,
  scheduleAnchor,
  setMonthlyWeekday,
  setSchedule,
  setScheduleEvery,
  setScheduleFormula,
  setScheduleRepeat,
  setYearlyScheduleDate,
  setStartDate,
  validStartDate,
  editor
} from "./state";
import { state } from "../state";
import { t } from "../locale";
import { clockText } from "ziran/time/time";
import { lastDayOfMonth } from "ziran/time/calendar";
import { signedInteger } from "../shop/wallet";
import { askForReminders, remindersBlocked } from "../reminder/reminders";
import { validFormula } from "../habit/schedules";

export function ScheduleEditor() {
  const days = [0, 1, 2, 3, 4, 5, 6],
    names = [
      "day_mon",
      "day_tue",
      "day_wed",
      "day_thu",
      "day_fri",
      "day_sat",
      "day_sun"
    ],
    monthDays = [
      1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20, 21, 22, 23,
      24, 25, 26, 27, 28, 29, 30, 31
    ],
    months = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12],
    weeks = [1, 2, 3, 4, 5, -1],
    weekNames = [
      "week_first",
      "week_second",
      "week_third",
      "week_fourth",
      "week_fifth",
      "week_last"
    ];
  const yearlyMonth = () => Math.floor(scheduleAnchor() / 100) % 100;
  const yearlyDay = () => scheduleAnchor() % 100;
  const yearlyDays = (): number[] => {
    const days: number[] = [];
    const monthLength = lastDayOfMonth(
      Math.floor(scheduleAnchor() / 10000),
      yearlyMonth()
    );
    for (let day = 1; day <= monthLength; day++) {
      days.push(day);
    }
    return days;
  };
  return (
    <section className="guide-card">
      <p when={!editor.before.value}>{t(state.locale.value, "routine_title")}</p>
      <div className="schedule-presets" when={!!editor.before.value}>
        {[127, 31, 96].map((mask) => (
          <button
            key={String(mask)}
            className="nav"
            aria-pressed={
              schedule().repeat === 2 &&
              schedule().every === 1 &&
              schedule().weekdays === mask
            }
            onClick={() => {
              setScheduleRepeat(2);
              setScheduleEvery(1);
              setSchedule("weekdays", mask);
            }}
          >
            {mask === 127
              ? t(state.locale.value, "every_day")
              : t(state.locale.value, mask === 31 ? "day_mon" : "day_sat") +
                "–" +
                t(state.locale.value, mask === 31 ? "day_fri" : "day_sun")}
          </button>
        ))}
      </div>
      <div className="row">
        <select
          id="schedule-repeat"
          className="nav editor-select"
          aria-label={t(state.locale.value, "routine_title")}
          value={schedule().repeat}
          onInput={(value) => setScheduleRepeat(signedInteger(value))}
        >
          {[1, 2, 3, 4, 5, 6].map((repeat) => (
            <option value={repeat}>
              {t(
                state.locale.value,
                repeat === 1
                  ? "every_day"
                  : repeat === 2
                    ? "every_week"
                    : repeat === 3
                      ? "every_month"
                      : repeat === 4
                        ? "every_year"
                        : repeat === 5
                          ? "repeat_formula"
                          : "repeat_none"
              )}
            </option>
          ))}
        </select>
        <input
          id="schedule-every"
          className="field"
          type="number"
          min={1}
          max={999}
          value={schedule().every}
          aria-label={t(state.locale.value, "schedule_custom")}
          when={schedule().repeat < 5}
          onInput={(value) => setScheduleEvery(signedInteger(value))}
        />
      </div>
      <div className="field-group">
        <label htmlFor="schedule-start" className="form-label">
          {t(state.locale.value, "span_start")}
        </label>
        <input
          id="schedule-start"
          className="field"
          type="date"
          value={editor.start.value}
          aria-invalid={!validStartDate()}
          aria-describedby="schedule-start-error"
          onInput={setStartDate}
        />
        <p id="schedule-start-error" role="alert" when={!validStartDate()}>
          {t(state.locale.value, "schedule_start_invalid")}
        </p>
      </div>
      <div className="row" when={schedule().repeat === 3}>
        <select
          id="schedule-month-mode"
          className="nav editor-select"
          aria-label={t(state.locale.value, "every_month")}
          value={schedule().week_of_month === 0 ? 0 : 1}
          onInput={(value) => setMonthlyWeekday(signedInteger(value) === 1)}
        >
          <option value={0}>{t(state.locale.value, "month_by_day")}</option>
          <option value={1}>{t(state.locale.value, "month_by_weekday")}</option>
        </select>
        <select
          id="schedule-month-week"
          className="nav editor-select"
          value={schedule().week_of_month}
          aria-label={t(state.locale.value, "week_of_month_label")}
          when={schedule().week_of_month !== 0}
          onInput={(value) => setSchedule("week_of_month", signedInteger(value))}
        >
          {weeks.map((week, index) => (
            <option value={week}>{t(state.locale.value, weekNames[index])}</option>
          ))}
        </select>
      </div>
      <div
        className="dowrow"
        when={
          schedule().repeat === 2 ||
          (schedule().repeat === 3 && schedule().week_of_month !== 0)
        }
      >
        {days.map((index) => (
          <button
            aria-pressed={(schedule().weekdays & (1 << index)) !== 0}
            className={
              (schedule().weekdays & (1 << index)) !== 0 ? "cell on" : "cell off"
            }
            onClick={() => {
              const mask = schedule().weekdays ^ (1 << index);
              if (mask !== 0) {
                setSchedule("weekdays", mask);
              }
            }}
          >
            {t(state.locale.value, names[index])}
          </button>
        ))}
      </div>
      <div
        className="calendar-grid"
        when={schedule().repeat === 3 && schedule().week_of_month === 0}
      >
        {monthDays.map((day) => (
          <button
            className={
              (schedule().month_days & (1 << (day - 1))) !== 0 ? "cell on" : "cell off"
            }
            onClick={() => {
              const mask = schedule().month_days ^ (1 << (day - 1));
              if (mask !== 0 || schedule().last_day !== 0) {
                setSchedule("month_days", mask);
              }
            }}
          >
            {day}
          </button>
        ))}
        <button
          className={schedule().last_day ? "cell on month-last" : "cell off month-last"}
          onClick={() => {
            const last = schedule().last_day !== 0;
            if (!last || schedule().month_days !== 0) {
              setSchedule("last_day", last ? 0 : 1);
            }
          }}
        >
          {t(state.locale.value, "month_last_day")}
        </button>
      </div>
      <div className="row" when={schedule().repeat === 4}>
        <select
          id="schedule-year-month"
          className="nav editor-select"
          aria-label={t(state.locale.value, "every_year")}
          value={yearlyMonth()}
          onInput={(value) => setYearlyScheduleDate(signedInteger(value), yearlyDay())}
        >
          {months.map((month) => (
            <option value={month}>
              {t(state.locale.value, "month_name_" + String(month))}
            </option>
          ))}
        </select>
        <select
          id="schedule-year-day"
          className="nav editor-select"
          aria-label={t(state.locale.value, "month_by_day")}
          value={yearlyDay()}
          onInput={(value) =>
            setYearlyScheduleDate(yearlyMonth(), signedInteger(value))
          }
        >
          {yearlyDays().map((day) => (
            <option value={day}>{day}</option>
          ))}
        </select>
      </div>
      <input
        id="schedule-formula"
        className="field"
        value={schedule().formula}
        aria-label={t(state.locale.value, "formula_hint")}
        when={schedule().repeat === 5}
        onInput={setScheduleFormula}
      />
      <p className="sub" when={schedule().repeat === 5}>
        {t(state.locale.value, "formula_hint")}
      </p>
      <p
        id="schedule-formula-error"
        className="sub formula-error"
        role="status"
        when={schedule().repeat === 5 && !validFormula(schedule().formula)}
      >
        {t(state.locale.value, "formula_invalid")}
      </p>
      <div when={schedule().repeat !== 6}>
        <div className="editor-control">
          <label htmlFor="edit-reminder">
            {t(state.locale.value, "reminder_label")}
          </label>
          <select
            id="edit-reminder"
            className="nav editor-select"
            value={editor.reminder.value}
            onInput={(value) => {
              editor.reminder.value = value;
              if (value !== "") {
                askForReminders();
              }
            }}
          >
            <option value="">{t(state.locale.value, "reminder_off")}</option>
            {[
              0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20,
              21, 22, 23
            ].map((hour) => (
              <option value={hour}>{clockText(hour * 60)}</option>
            ))}
          </select>
        </div>
        <div when={remindersBlocked.value && editor.reminder.value !== ""}>
          <p id="reminder-blocked" className="sub" role="status">
            {t(state.locale.value, "reminder_allow_text")}
          </p>
          <button
            id="reminder-ask"
            type="button"
            className="mui-outlined"
            onClick={askForReminders}
          >
            {t(state.locale.value, "reminder_allow")}
          </button>
        </div>
      </div>
    </section>
  );
}
