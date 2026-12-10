import { integer } from "ziran/text/ascii";
import { validScheduleDate } from "../habit/schedules";

function padded(value: number, length: number): string {
  let text = String(value);
  while (text.length < length) {
    text = "0" + text;
  }
  return text;
}

export function startDateText(date: number): string {
  return validScheduleDate(date)
    ? padded(Math.floor(date / 10000), 4) +
        "-" +
        padded(Math.floor(date / 100) % 100, 2) +
        "-" +
        padded(date % 100, 2)
    : "";
}

export function startDateValue(text: string): number | undefined {
  if (text === "") {
    return 0;
  }
  if (text.length !== 10 || text.charAt(4) !== "-" || text.charAt(7) !== "-") {
    return undefined;
  }
  const year = integer(text.slice(0, 4)),
    month = integer(text.slice(5, 7)),
    day = integer(text.slice(8, 10));
  const date = year * 10000 + month * 100 + day;
  return validScheduleDate(date) && startDateText(date) === text ? date : undefined;
}
