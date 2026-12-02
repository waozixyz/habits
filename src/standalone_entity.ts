import { nativeZero } from "ziran:contracts";
import * as Records from "habits_records";
import * as Wire from "habits_endpoints";
import * as Context from "kryon/app_context";
import * as Image from "kryon/image";
import * as EntityModel from "entity/model";
import * as EntityPicture from "entity/picture_image";
import * as EntityPictures from "entity/picture_sets";
import * as Hash from "crypto/sha256";
import * as Json from "std/json_scan";
import * as Number from "std/number_text";
import { Vec } from "std/vec";
import { Rectangle, Vector2 } from "kryon/geometry";
import { Append } from "std/format";

const PROFILE_SERVICE = "entity.profile";
const RECORDS_SERVICE = "entity.records";
const RECORD_KIND = "habit-events";
const RECORD_SCHEMA = "habits.entity-event.v1";
let account_id: NativeArray<u8, 65n> = nativeZero<NativeArray<u8, 65n>>();
function ReplyIs(reply: string, field: string, expected: string): boolean {
    if ((reply.count < 2n || reply.count > 4096n) || s64(Json.ValueEnd(reply, 0n, 0n)) !== reply.count) {
        return false;
    }
    let decoded: NativeArray<u8, 65n> = nativeZero<NativeArray<u8, 65n>>();
    let length: s32 = Json.ReadStringText(reply, Json.FieldAt(reply, 0n, field), nativeSlice(decoded));
    return length >= 0n && TextView(nativeSlice(decoded, 0n, length)) === expected;
}
function ReadAccount(context: NativePtr<void>, output: NativeRef<Records.HabitsAccount>): Records.HabitsStatus {
    void context;
    nativeSet(output, { id: "", name: "" });
    if (!Context.AppSupports(RECORDS_SERVICE)) {
        return Records.HabitsStatus.Unavailable;
    }
    let reply: string = Context.AppService(RECORDS_SERVICE, "{\"operation\":\"status\"}");
    if (ReplyIs(reply, "status", "unavailable")) {
        return Records.HabitsStatus.Unavailable;
    }
    if (!ReplyIs(reply, "status", "done")) {
        return Records.HabitsStatus.Failed;
    }
    let length: s32 = Json.ReadStringText(reply, Json.FieldAt(reply, 0n, "account"), nativeSlice(account_id));
    if (length < 0n) {
        return Records.HabitsStatus.Failed;
    }
    if (length === 0n) {
        return Records.HabitsStatus.Missing;
    }
    output.id = TextView(nativeSlice(account_id, 0n, length));
    return Records.HabitsStatus.Ok;
}
function PutEvent(event: Records.HabitsEntityEvent): Records.HabitsStatus {
    let identity: Vec<u8> = nativeZero<Vec<u8>>();
    Append(nativeRef(identity), s64(event.kind));
    Append(nativeRef(identity), ":");
    Append(nativeRef(identity), event.id);
    let hash: NativeArray<u8, 32n> = Hash.Sha256Of(TextView(VecSlice(identity, 0n, identity.count)));
    let id: NativeArray<u8, 32n> = nativeZero<NativeArray<u8, 32n>>();
    for (let index: s64 = 0n; index <= 15n; index += 1n) {
        nativeSet(id, index * 2n, Hash.HexCharacter(nativeAt(hash, index) >> u8(4n)));
        nativeSet(id, index * 2n + 1n, Hash.HexCharacter(nativeAt(hash, index) & u8(15n)));
    }
    let record_id: string = TextView(nativeSlice(id));
    let events: NativeArray<Records.HabitsEntityEvent, 1n> = [event];
    let encoded: Vec<u8> = nativeZero<Vec<u8>>();
    let request: Vec<u8> = nativeZero<Vec<u8>>();
    if (!Wire.HabitsEncodeEntityEvents({ events: nativeSlice(events) }, nativeRef(encoded))) {
        let cleanup_return_0: Records.HabitsStatus = Records.HabitsStatus.Invalid;
        {
            VecFree(encoded);
            VecFree(request);
        }
        {
            VecFree(identity);
        }
        return cleanup_return_0;
    }
    Append(nativeRef(request), "{\"operation\":\"put\",\"kind\":\"");
    Append(nativeRef(request), RECORD_KIND);
    Append(nativeRef(request), "\",\"schema\":\"");
    Append(nativeRef(request), RECORD_SCHEMA);
    Append(nativeRef(request), "\",\"id\":\"");
    Append(nativeRef(request), record_id);
    Append(nativeRef(request), "\",\"document\":");
    Append(nativeRef(request), TextView(VecSlice(encoded, 0n, encoded.count)));
    Append(nativeRef(request), "}");
    let reply: string = Context.AppService(RECORDS_SERVICE, TextView(VecSlice(request, 0n, request.count)));
    if (ReplyIs(reply, "status", "done") && ReplyIs(reply, "id", record_id)) {
        let cleanup_return_1: Records.HabitsStatus = Records.HabitsStatus.Ok;
        {
            VecFree(encoded);
            VecFree(request);
        }
        {
            VecFree(identity);
        }
        return cleanup_return_1;
    }
    if (ReplyIs(reply, "status", "unavailable")) {
        let cleanup_return_2: Records.HabitsStatus = Records.HabitsStatus.Unavailable;
        {
            VecFree(encoded);
            VecFree(request);
        }
        {
            VecFree(identity);
        }
        return cleanup_return_2;
    }
    let cleanup_return_3: Records.HabitsStatus = Records.HabitsStatus.Failed;
    {
        VecFree(encoded);
        VecFree(request);
    }
    {
        VecFree(identity);
    }
    return cleanup_return_3;
}
function Publish(context: NativePtr<void>, events: NativeSlice<Records.HabitsEntityEvent>): Records.HabitsStatus {
    void context;
    if (!Context.AppSupports(RECORDS_SERVICE)) {
        return Records.HabitsStatus.Unavailable;
    }
    for (let it_index: s64 = 0n; it_index < events.count; it_index += 1n) {
        let event: Records.HabitsEntityEvent = nativeAt(events, it_index);
        if ((event.id === "" || event.halves < 0n) || event.kind !== Records.HABITS_ENTITY_COINS && event.kind !== Records.HABITS_ENTITY_REWARD) {
            return Records.HabitsStatus.Invalid;
        }
    }
    for (let it_index: s64 = 0n; it_index < events.count; it_index += 1n) {
        let event: Records.HabitsEntityEvent = nativeAt(events, it_index);
        let result: Records.HabitsStatus = PutEvent(event);
        if (result !== Records.HabitsStatus.Ok) {
            return result;
        }
    }
    return Records.HabitsStatus.Ok;
}
export function Host(records_input: NativeInput<Records.HabitsRecordStore>): Records.HabitsHost {
    let records = nativeInit<Records.HabitsRecordStore>(records_input);
    return { records: records, links: nativeZero<Records.HabitsLinkStore>(), context: null, account: ReadAccount, entity: Publish, sync: null };
}
export function ProfileAvailable(): boolean {
    return Context.AppSupports(PROFILE_SERVICE);
}
export function OpenProfile(): boolean {
    return ProfileAvailable() && Context.AppService(PROFILE_SERVICE, "open") === "queued";
}
export function ProfilePicture(label: string): Image.Props {
    if (!ProfileAvailable()) {
        return nativeZero<Image.Props>();
    }
    let bounds: Rectangle = { x: 0.0, y: 0.0, width: 24.0, height: 24.0 };
    let picture: string = Context.AppService(PROFILE_SERVICE, "picture");
    let [icon, length] = Number.IntegerPrefix(picture);
    if (length > 0n && length === picture.count && icon > 0n && icon <= 129n && (EntityModel.EntityPictureFromPublicIcon(s32(icon)) >= 0n || EntityModel.EntityAbstractFromPublicIcon(s32(icon)) >= 0n)) {
        return EntityPicture.EntityIconImage(s32(icon), bounds, label);
    }
    let index: s32 = 0n;
    let set: s32 = EntityPictures.PfpSetImageFind(picture, nativeRef(index));
    if (set >= 0n) {
        return { asset_path: EntityPictures.PfpSetImage(set, index), alt_text: label, bounds: bounds, source: { x: 0.0, y: 0.0, width: 0.0, height: 0.0 }, origin: { x: 0.0, y: 0.0 }, rotation: 0.0, fit: Image.ImageFit.ImageFitContain, class_name: 0n, id: 0n, radius: 12.0, texture: { id: 0n, width: 0n, height: 0n, mipmaps: 0n, format: 0n }, tint: 0n, key: 0n, smooth: false, mesh: nativeZero<Image.ImageMesh>(), clip_polygon: nativeZero<NativeSlice<Vector2>>(), preview_path: "", full_size: { x: 0.0, y: 0.0 } };
    }
    return nativeZero<Image.Props>();
}
