import { nativeZero } from "ziran:contracts";
import * as Records from "habits_records";
import * as Services from "habits_services";

let local: Records.HabitsRecordStore = nativeZero<Records.HabitsRecordStore>();
let client: Services.HabitsServiceClient = nativeZero<Services.HabitsServiceClient>();
function Read(context: NativePtr<void>, output: NativeRef<Records.HabitsRecords>): Records.HabitsStatus {
    void context;
    if (Services.HabitsHostRecordsAvailable()) {
        let store: Records.HabitsRecordStore = Services.HabitsConnectServices(nativeRef(client)).records;
        let status: Records.HabitsStatus = store.read!(store.context, output);
        if (status !== Records.HabitsStatus.Missing) {
            return status;
        }
    }
    return local.read!(local.context, output);
}
function Commit(context: NativePtr<void>, change: Records.HabitsCommit, output: NativeRef<string>): Records.HabitsStatus {
    void context;
    if (Services.HabitsHostRecordsAvailable()) {
        let store: Records.HabitsRecordStore = Services.HabitsConnectServices(nativeRef(client)).records;
        let status: Records.HabitsStatus = store.commit!(store.context, change, output);
        if (status !== Records.HabitsStatus.Missing) {
            return status;
        }
    }
    return local.commit!(local.context, change, output);
}
function Sync(context: NativePtr<void>, operation: s32, output: NativeRef<Records.HabitsSyncState>): Records.HabitsStatus {
    void context;
    let remote: Records.HabitsHost = Services.HabitsConnectServices(nativeRef(client));
    return remote.sync!(remote.context, operation, output);
}
export function HabitsStandaloneHost(host_input: NativeInput<Records.HabitsHost>): Records.HabitsHost {
    let host = nativeInit<Records.HabitsHost>(host_input);
    local = host.records;
    host.records = { context: null, read: Read, commit: Commit };
    host.sync = Sync;
    return host;
}
