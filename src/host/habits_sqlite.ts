import type { Foreign } from "ziran:contracts";
import { nativePtrCast, nativeZero, nativePtrFromInteger } from "ziran:contracts";
import { TextDescriptor, TextFromBytes, BytesFromPointer } from "std/byte_text_linux";
import { CopyCString } from "std/c_string";
import { Vec } from "std/vec";

declare const OpenRaw: Foreign<(path: NativePtr<u8>, database: NativePtr<NativePtr<void>>, flags: s32, vfs: NativePtr<u8>) => s32, "c", "sqlite3_open_v2">;
declare const PrepareRaw: Foreign<(db: NativePtr<void>, sql: NativePtr<u8>, count: s32, statement: NativePtr<NativePtr<void>>, tail: NativePtr<NativePtr<u8>>) => s32, "c", "sqlite3_prepare_v2">;
declare const BindTextRaw: Foreign<(statement: NativePtr<void>, index: s32, data: NativePtr<u8>, count: s32, destructor: NativePtr<void>) => s32, "c", "sqlite3_bind_text">;
declare const ColumnTextRaw: Foreign<(statement: NativePtr<void>, index: s32) => NativePtr<u8>, "c", "sqlite3_column_text">;
declare const ColumnBytesRaw: Foreign<(statement: NativePtr<void>, index: s32) => s32, "c", "sqlite3_column_bytes">;
declare const ExecRaw: Foreign<(database: NativePtr<void>, sql: NativePtr<u8>, callback: NativePtr<void>, argument: NativePtr<void>, error: NativePtr<NativePtr<u8>>) => s32, "c", "sqlite3_exec">;
export declare const Close: Foreign<(database: NativePtr<void>) => s32, "c", "sqlite3_close">;
export declare const BusyTimeout: Foreign<(database: NativePtr<void>, ms: s32) => s32, "c", "sqlite3_busy_timeout">;
export declare const Finalize: Foreign<(statement: NativePtr<void>) => s32, "c", "sqlite3_finalize">;
export declare const Step: Foreign<(statement: NativePtr<void>) => s32, "c", "sqlite3_step">;
export declare const Int: Foreign<(statement: NativePtr<void>, index: s32) => s64, "c", "sqlite3_column_int64">;
export declare const BindInt: Foreign<(statement: NativePtr<void>, index: s32, value: s64) => s32, "c", "sqlite3_bind_int64">;
export declare const Changes: Foreign<(database: NativePtr<void>) => s64, "c", "sqlite3_changes64">;
export declare const ParameterCount: Foreign<(statement: NativePtr<void>) => s32, "c", "sqlite3_bind_parameter_count">;
export const OK = 0n;
export const ROW = 100n;
export const DONE = 101n;
export function Open(path: string, database: NativeRef<NativePtr<void>>): boolean {
    let buffer: NativeArray<u8, 4096n> = nativeZero<NativeArray<u8, 4096n>>();
    return CopyCString(path, nativeSlice(buffer)) && OpenRaw(nativePtrCast<u8>(nativeRef(nativeAt(buffer, 0n))), nativePtrCast<NativePtr<void>>(database), 6n, null) === OK;
}
export function Prepare(db: NativePtr<void>, query: string, statement: NativeRef<NativePtr<void>>): boolean {
    let descriptor: NativePtr<TextDescriptor> = nativePtrCast<TextDescriptor>(nativeRef(query));
    return PrepareRaw(db, nativePtrDeref(descriptor!).data, s32(query.count), nativePtrCast<NativePtr<void>>(statement), null) === OK;
}
export function BindText(statement: NativePtr<void>, index: s32, text: string): boolean {
    let descriptor: NativePtr<TextDescriptor> = nativePtrCast<TextDescriptor>(nativeRef(text));
    let empty: u8 = 0n;
    let data: NativePtr<u8> = text.count > 0n ? nativePtrDeref(descriptor!).data : nativePtrCast<u8>(nativeRef(empty));
    return BindTextRaw(statement, index, data, s32(text.count), nativePtrFromInteger<void>(-1n)) === OK;
}
export function Column(statement: NativePtr<void>, index: s32): string {
    let data: NativePtr<u8> = ColumnTextRaw(statement, index);
    let count: s32 = ColumnBytesRaw(statement, index);
    return data === null ? "" : TextFromBytes(BytesFromPointer(data === null ? null : nativeRef(nativePtrDeref(data)), u64(count)));
}
export function Exec(db: NativePtr<void>, sql: string): boolean {
    let bytes: Vec<u8> = nativeZero<Vec<u8>>();
    let cleanup_return_0: boolean = VecResize(bytes, sql.count + 1n) && CopyCString(sql, VecSlice(bytes, 0n, bytes.count)) && ExecRaw(db, nativePtrCast<u8>(nativeRef(nativeAt(bytes, 0n))), null, null, null) === OK;
    {
        VecFree(bytes);
    }
    return cleanup_return_0;
}
