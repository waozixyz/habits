import type { ProgramExport } from "ziran:contracts";
import * as Context from "kryon/app_context";
import * as Protocol from "kryon/app_protocol";
import * as Palette from "kryon/system_palette";
import * as System from "kryon/system_palette_host";
import * as Standalone from "standalone";
import * as Habits from "draw";

export let started: boolean = false;
export function main(): s32 {
    let mode: s32 = Context.AppMode();
    if (mode === Protocol.APP_IDENTIFY) {
        return Standalone.Identify();
    }
    if (mode === Protocol.APP_FRAME) {
        Palette.SystemPaletteUpdateDefault(System.SystemPaletteRead());
        Standalone.DrawHosted(!started);
        started = true;
    } else if (mode === Protocol.APP_SAVE) {
        if (!started || Habits.Save()) {
            Context.AppReply("saved");
        } else {
            Context.AppReply("failed");
        }
    } else if (mode === Protocol.APP_BACK) {
        Context.AppReply(started && Habits.Back() ? "handled" : "unhandled");
    }
    return 0n;
}
export declare const mainExport: ProgramExport<typeof main, "HabitsMain">;
