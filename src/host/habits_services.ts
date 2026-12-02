import { nativePtrCast, nativeZero } from "ziran:contracts";
import { HabitsRecords, HabitsStatus, HabitsCommit, HabitsLinks, HabitsLinkEdit, HabitsLinkOpen, HabitsAccount, HabitsEntityEvent, HabitsSyncState, HabitsHost } from "habits_records";
import { HabitsWireStorage, HABITS_RECORDS_READ_SERVICE, HabitsDecodeRecordsReply, HABITS_READ_REQUEST, HABITS_RECORDS_COMMIT_SERVICE, HabitsEncodeCommit, HabitsCommitReceipt, HabitsDecodeCommitReceiptReply, HABITS_LINKS_READ_SERVICE, HabitsDecodeLinksReply, HABITS_LINKS_EDIT_SERVICE, HabitsEncodeLinkEdit, HABITS_LINKS_OPEN_SERVICE, HabitsEncodeLinkOpen, HabitsDecodeStatus, HABITS_ACCOUNT_SERVICE, HabitsDecodeAccountReply, HABITS_ENTITY_SERVICE, HabitsEncodeEntityEvents, HABITS_SYNC_SERVICE, HabitsEncodeSyncRequest, HabitsDecodeSyncStateReply } from "habits_endpoints";
import * as App from "kryon/app_context";
import { Vec } from "std/vec";

export interface HabitsServiceClient extends NativeZeroInitialized {
    records: HabitsWireStorage;
    links: HabitsWireStorage;
    account: HabitsWireStorage;
    receipt: HabitsWireStorage;
    sync: HabitsWireStorage;
}
function ReadRecords(context: NativePtr<void>, output: NativeRef<HabitsRecords>): HabitsStatus {
    nativeSet(output, nativeZero<HabitsRecords>());
    if (!App.AppSupports(HABITS_RECORDS_READ_SERVICE)) {
        return HabitsStatus.Unavailable;
    }
    let client: NativePtr<HabitsServiceClient> = nativePtrCast<HabitsServiceClient>(context);
    return HabitsDecodeRecordsReply(App.AppService(HABITS_RECORDS_READ_SERVICE, HABITS_READ_REQUEST), nativeRef(nativePtrDeref(client!).records), output);
}
function CommitRecords(context: NativePtr<void>, change: HabitsCommit, output: NativeRef<string>): HabitsStatus {
    nativeSet(output, "");
    if (!App.AppSupports(HABITS_RECORDS_COMMIT_SERVICE)) {
        return HabitsStatus.Unavailable;
    }
    let request: Vec<u8> = nativeZero<Vec<u8>>();
    if (!HabitsEncodeCommit(change, nativeRef(request))) {
        return HabitsStatus.Invalid;
    }
    let client: NativePtr<HabitsServiceClient> = nativePtrCast<HabitsServiceClient>(context);
    let receipt: HabitsCommitReceipt = { revision: "" };
    let status: HabitsStatus = HabitsDecodeCommitReceiptReply(App.AppService(HABITS_RECORDS_COMMIT_SERVICE, TextView(VecSlice(request, 0n, request.count))), nativeRef(nativePtrDeref(client!).receipt), nativeRef(receipt));
    nativeSet(output, receipt.revision);
    return status;
}
function ReadLinks(context: NativePtr<void>, output: NativeRef<HabitsLinks>): HabitsStatus {
    nativeSet(output, nativeZero<HabitsLinks>());
    if (!App.AppSupports(HABITS_LINKS_READ_SERVICE)) {
        return HabitsStatus.Unavailable;
    }
    let client: NativePtr<HabitsServiceClient> = nativePtrCast<HabitsServiceClient>(context);
    return HabitsDecodeLinksReply(App.AppService(HABITS_LINKS_READ_SERVICE, HABITS_READ_REQUEST), nativeRef(nativePtrDeref(client!).links), output);
}
function EditLinks(context: NativePtr<void>, change: HabitsLinkEdit, output: NativeRef<string>): HabitsStatus {
    nativeSet(output, "");
    if (!App.AppSupports(HABITS_LINKS_EDIT_SERVICE)) {
        return HabitsStatus.Unavailable;
    }
    let request: Vec<u8> = nativeZero<Vec<u8>>();
    if (!HabitsEncodeLinkEdit(change, nativeRef(request))) {
        return HabitsStatus.Invalid;
    }
    let client: NativePtr<HabitsServiceClient> = nativePtrCast<HabitsServiceClient>(context);
    let receipt: HabitsCommitReceipt = { revision: "" };
    let status: HabitsStatus = HabitsDecodeCommitReceiptReply(App.AppService(HABITS_LINKS_EDIT_SERVICE, TextView(VecSlice(request, 0n, request.count))), nativeRef(nativePtrDeref(client!).receipt), nativeRef(receipt));
    nativeSet(output, receipt.revision);
    return status;
}
function OpenLink(context: NativePtr<void>, link: HabitsLinkOpen): HabitsStatus {
    if (!App.AppSupports(HABITS_LINKS_OPEN_SERVICE)) {
        return HabitsStatus.Unavailable;
    }
    void context;
    let request: Vec<u8> = nativeZero<Vec<u8>>();
    if (!HabitsEncodeLinkOpen(link, nativeRef(request))) {
        return HabitsStatus.Invalid;
    }
    return HabitsDecodeStatus(App.AppService(HABITS_LINKS_OPEN_SERVICE, TextView(VecSlice(request, 0n, request.count))));
}
function ReadAccount(context: NativePtr<void>, output: NativeRef<HabitsAccount>): HabitsStatus {
    nativeSet(output, { id: "", name: "" });
    if (!App.AppSupports(HABITS_ACCOUNT_SERVICE)) {
        return HabitsStatus.Unavailable;
    }
    let client: NativePtr<HabitsServiceClient> = nativePtrCast<HabitsServiceClient>(context);
    return HabitsDecodeAccountReply(App.AppService(HABITS_ACCOUNT_SERVICE, HABITS_READ_REQUEST), nativeRef(nativePtrDeref(client!).account), output);
}
function PublishEntity(context: NativePtr<void>, events: NativeSlice<HabitsEntityEvent>): HabitsStatus {
    if (!App.AppSupports(HABITS_ENTITY_SERVICE)) {
        return HabitsStatus.Unavailable;
    }
    void context;
    let request: Vec<u8> = nativeZero<Vec<u8>>();
    if (!HabitsEncodeEntityEvents({ events: events }, nativeRef(request))) {
        return HabitsStatus.Invalid;
    }
    return HabitsDecodeStatus(App.AppService(HABITS_ENTITY_SERVICE, TextView(VecSlice(request, 0n, request.count))));
}
function Sync(context: NativePtr<void>, operation: s32, output: NativeRef<HabitsSyncState>): HabitsStatus {
    nativeSet(output, { pending: false, revision: "" });
    if (!App.AppSupports(HABITS_SYNC_SERVICE)) {
        return HabitsStatus.Unavailable;
    }
    let request: Vec<u8> = nativeZero<Vec<u8>>();
    if (!HabitsEncodeSyncRequest({ operation: operation }, nativeRef(request))) {
        return HabitsStatus.Invalid;
    }
    let client: NativePtr<HabitsServiceClient> = nativePtrCast<HabitsServiceClient>(context);
    return HabitsDecodeSyncStateReply(App.AppService(HABITS_SYNC_SERVICE, TextView(VecSlice(request, 0n, request.count))), nativeRef(nativePtrDeref(client!).sync), output);
}
export function HabitsHostRecordsAvailable(): boolean {
    return App.AppSupports(HABITS_RECORDS_READ_SERVICE) && App.AppSupports(HABITS_RECORDS_COMMIT_SERVICE);
}
export function HabitsConnectServices(client: NativeRef<HabitsServiceClient>): HabitsHost {
    let context: NativePtr<void> = nativePtrCast<void>(client);
    return { records: { context: context, read: ReadRecords, commit: CommitRecords }, links: { context: context, read: ReadLinks, edit: EditLinks, open: OpenLink }, context: context, account: ReadAccount, entity: PublishEntity, sync: Sync };
}
