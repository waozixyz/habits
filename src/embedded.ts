import type { ProgramExport } from "ziran:contracts";
import { nativeZero } from "ziran:contracts";
import * as Context from "kryon/app_context";
import * as Protocol from "kryon/app_protocol";
import * as Habits from "draw";
import * as Shell from "shell_commands";
import * as Services from "habits_services";

export let hosted_services: Services.HabitsServiceClient = nativeZero<Services.HabitsServiceClient>();
export let connected: boolean = false;
export function main(): s32 {
    let mode: s32 = Context.AppMode();
    if (mode === Protocol.APP_IDENTIFY) {
        Context.AppIdentity("inbe.habits");
        Context.AppDescribe("Habits", "S1.8rr:M4 5H20V20H4ZM4 9H20M8 13L10 15L15 11");
        return Protocol.APP_PROTOCOL;
    }
    if (!connected) {
        Habits.SetHost(Services.HabitsConnectServices(nativeRef(hosted_services)));
        connected = true;
    }
    Habits.SetLocale(Context.AppLocale("language"));
    if (mode === Protocol.APP_FRAME) {
        Habits.Draw(Context.AppSession(), Context.AppBounds(), Context.AppDark());
        let leave: s32 = Habits.TakeLeaveResult();
        if (leave > 0n) {
            Context.AppReply("leave");
        } else if (leave < 0n) {
            Context.AppReply("stay");
        }
    } else if (mode === Protocol.APP_SAVE) {
        Context.AppReply(Habits.Save() ? "saved" : "failed");
    } else if (mode === Protocol.APP_BACK) {
        Context.AppReply(Habits.Back() ? "handled" : "unhandled");
    } else if (mode === Protocol.APP_COMMAND) {
        let command: string = Context.AppCommand();
        if (command === "leave") {
            Context.AppReply(Habits.RequestLeave() ? "leave" : "pending");
        } else {
            Context.AppReply(Shell.Apply(command));
        }
    }
    return 0n;
}
export declare const mainExport: ProgramExport<typeof main, "HabitsMain">;
