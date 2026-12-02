import type { ProgramExport } from "ziran:contracts";
import * as Context from "kryon/app_context";
import * as Protocol from "kryon/app_protocol";
import * as Entity from "entity/canvas_profile_host";
import * as Standalone from "standalone";

export let started: boolean = false;
export function CanvasAppMain(): s64 {
    let mode: s32 = Context.AppMode();
    if (mode === Protocol.APP_IDENTIFY) {
        return s64(Standalone.Identify());
    }
    if (mode === Protocol.APP_FRAME) {
        Standalone.DrawHosted(!started);
        started = true;
    }
    return 0n;
}
export declare const CanvasAppMainExport: ProgramExport<typeof CanvasAppMain, "CanvasAppMain">;
export function main(): s32 {
    return Entity.EntityCanvasMain("habits");
}
export declare const mainExport: ProgramExport<typeof main, "main">;
