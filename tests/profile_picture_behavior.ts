import type { ProgramExport } from "ziran:contracts";
import * as Entity from "standalone_entity";

export let picture_reply: string = "";
export let profile_available: boolean = true;
export function AppSupportsHost(capability: string): boolean {
    return profile_available && capability === "entity.profile";
}
export declare const AppSupportsHostExport: ProgramExport<typeof AppSupportsHost, "AppSupportsHost">;
export function AppServiceHost(name: string, request: string): string {
    if (name === "entity.profile" && request === "picture") {
        return picture_reply;
    }
    return "unavailable";
}
export declare const AppServiceHostExport: ProgramExport<typeof AppServiceHost, "AppServiceHost">;
export function Answer(): s32 {
    picture_reply = "assets/entity/werk-22.png";
    if (Entity.ProfilePicture("Profile").asset_path !== picture_reply) {
        return 1n;
    }
    picture_reply = "0";
    if (Entity.ProfilePicture("Profile").asset_path !== "") {
        return 2n;
    }
    picture_reply = "unavailable";
    if (Entity.ProfilePicture("Profile").asset_path !== "") {
        return 3n;
    }
    picture_reply = "41";
    if (Entity.ProfilePicture("Profile").asset_path !== "assets/entity/pfp.webp") {
        return 4n;
    }
    picture_reply = "127";
    if (Entity.ProfilePicture("Profile").asset_path !== "assets/entity/abstract-jade.webp") {
        return 5n;
    }
    profile_available = false;
    if (Entity.ProfilePicture("Profile").asset_path !== "") {
        return 6n;
    }
    return 42n;
}
export declare const AnswerExport: ProgramExport<typeof Answer, "Answer">;
