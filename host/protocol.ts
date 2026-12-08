import { dispatch, modes } from "../../../../modules/app/protocol";
import type { Application, Request, Response } from "../../../../modules/app/protocol";
import { setLocale } from "../state";
import { save, back } from "../navigation/actions";
import { requestLeave, takeLeaveResult } from "../navigation/leave";
import { command } from "./commands";
import { refresh } from "./session";

const application: Application = {
  identity: {
    id: "inbe.habits",
    name: "Habits",
    icon: "S1.8rr:M4 5H20V20H4ZM4 9H20M8 13L10 15L15 11"
  },
  locale: setLocale,
  save,
  back,
  frame: () => {
    const result = takeLeaveResult();
    return result > 0 ? "leave" : result < 0 ? "stay" : undefined;
  },
  command: (value) =>
    value === "leave" ? (requestLeave() ? "leave" : "pending") : command(value)
};

export function handle(request: Request): Response {
  if (request.mode === modes.frame) {
    refresh();
  }
  return dispatch(application, request);
}
