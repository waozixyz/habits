import { nativeZero } from "ziran:contracts";
import * as App from "kryon/app";
import * as Context from "kryon/app_context";
import * as Protocol from "kryon/app_protocol";
import * as Theme from "kryon/Theme";
import * as Habits from "draw";
import * as Storage from "document_store";
import * as AccountRecords from "habits_standalone_records";
import * as Entity from "standalone_entity";
import * as Frames from "frames";
import * as Profile from "profile_state";
import { Session } from "kryon/session";
import { Props } from "kryon/image_props";

export const APP_ID = "inbe.habits";
export let store: Storage.HabitsDocumentStore = nativeZero<Storage.HabitsDocumentStore>();
export function Identify(): s32 {
    Context.AppIdentity(APP_ID);
    Context.AppDescribe("Habits", "S1.8rr:M4 5H20V20H4ZM4 9H20M8 13L10 15L15 11");
    return Protocol.APP_PROTOCOL;
}
export function DrawHosted(first: boolean): void {
    let session: Session = Context.AppSession();
    Draw({ slot: session.slot, epoch: session.epoch, viewport: Context.AppBounds(), first: first });
}
export function Draw(frame_input: NativeInput<App.Frame>): void {
    let frame = nativeInit<App.Frame>(frame_input);
    if (frame.first) {
        Habits.SetHost(AccountRecords.HabitsStandaloneHost(Entity.Host(Storage.DocumentRecords(nativeRef(store)))));
        nativeSet(nativeRef<boolean>(Profile.visible), true);
        nativeSet(nativeRef<string>(Profile.open_problem), "");
    }
    Habits.SetLocale(Context.AppLocale("language"));
    nativeSet(nativeRef<Props>(Profile.picture), Entity.ProfilePicture(Frames.Locale("entity_profile")));
    nativeSet(nativeRef<boolean>(Profile.open_requested), false);
    Habits.Draw({ slot: frame.slot, epoch: frame.epoch }, frame.viewport, Theme.CurrentTheme().dark);
    if (Profile.open_requested) {
        if (!Entity.ProfileAvailable()) {
            nativeSet(nativeRef<string>(Profile.open_problem), "entity_unavailable");
        } else if (!Entity.OpenProfile()) {
            nativeSet(nativeRef<string>(Profile.open_problem), "entity_open_failed");
        }
    }
}
export function DrawWindow(frame_input: NativeInput<App.Frame>): void {
    let frame = nativeInit<App.Frame>(frame_input);
    if (frame.first) {
        Context.AppIdentity(APP_ID);
    }
    Draw(frame);
}
