import type { Foreign, ProgramExport } from "ziran:contracts";
import { nativePtrAt, nativePtrCast, nativeZero } from "ziran:contracts";
import * as Assets from "kryon/app_asset_path";
import * as Bundle from "kryon/bundle_app";
import * as BundleNames from "kryon/bundle_names";
import * as Resources from "kryon/bundle_resources";
import * as CairoAssets from "kryon/cairo_assets";
import * as Context from "kryon/app_context_host";
import * as Desktop from "kryon/desktop_runtime";
import * as FrameTheme from "kryon/frame_theme";
import * as Palette from "kryon/system_palette";
import * as SystemTheme from "kryon/SystemTheme";
import * as SystemThemeHost from "kryon/SystemThemeHostLinux";
import * as Widgets from "kryon/widget_host";
import * as WindowIcon from "kryon/window_icon";
import * as Entity from "entity/native_host";
import * as EntityFiles from "entity/native_files";
import * as EntityModel from "entity/model";
import * as EntityRecords from "entity/entity_records";
import * as AccountSync from "habits_account_sync";
import * as Guest from "std/guest_host";
import * as Catalog from "catalog";
import * as Nav from "nav";
import * as Plot from "plot/band_chart_host";
import { SetRasterBackgroundColor } from "kryon/Cairo";
import { BeginFrame, EndFrame, CloseSession } from "kryon/Frame";
import { FrameInputEnd } from "kryon/frame_snapshot";
import { Rectangle } from "kryon/geometry";
import { HostScalarValid, HostScalar } from "kryon/hosted_values";
import { TextFieldInputFor, TypedTextTake } from "kryon/key_input";
import { BeginScrollFrame } from "kryon/ScrollDevice";
import { Session, SessionOpen, SessionValid } from "kryon/session";
import { FrameStatus, TreeCancel } from "kryon/tree";
import { PointerFrame, TreePointerUpdate, TreeSecondaryPointerUpdate, PointerWheelSend } from "kryon/tree_input";
import { HostValue, HostValueKind, HostBinding, BundleCapabilities, BundleCapabilityModuleName, BundleCapabilityFunctionName, OpenBundle, CloseBundle } from "std/bundle_host";
import { TextFromCString } from "std/byte_text_linux";
import { CopyCString } from "std/c_string";
import { FileHandle, OpenRead, FileSize, CloseFile, ReadAt } from "std/file";
import { MonotonicMilliseconds } from "std/timer_linux";
import { Vec } from "std/vec";
import { TextUntilNul } from "std/text_buffer";
import { Input } from "kryon/text_field";

export declare const SetProcessEnvironmentValue: Foreign<(name: NativePtr<u8>, value: NativePtr<u8>, overwrite: s32) => s32, "libc", "setenv">;
declare const ReadExecutableLink: Foreign<(path: NativePtr<u8>, output: NativePtr<u8>, capacity: u64) => s64, "libc", "readlink">;
const DesktopAppId = "xyz.waozi.habits";
let profile_visible: boolean = false;
let account_sync: AccountSync.HabitsAccountSync = nativeZero<AccountSync.HabitsAccountSync>();
let system_palette: Palette.SystemPalette = nativeZero<Palette.SystemPalette>();
let next_theme_read: s64 = 0n;
let habits_bundle: NativePtr<void> = null;
let profile_asset_paths: Vec<string> = nativeZero<Vec<string>>();
function SetEnvironmentText(name: string, value: string): void {
    let key: NativeArray<u8, 64n> = nativeZero<NativeArray<u8, 64n>>();
    let data: NativeArray<u8, 128n> = nativeZero<NativeArray<u8, 128n>>();
    if (!CopyCString(name, nativeSlice(key)) || !CopyCString(value, nativeSlice(data))) {
        return;
    }
    SetProcessEnvironmentValue(nativePtrCast<u8>(nativeRef(nativeAt(key, 0n))), nativePtrCast<u8>(nativeRef(nativeAt(data, 0n))), 1n);
}
function ApplyDesktopIdentity(id: string): void {
    SetEnvironmentText("SDL_APP_NAME", "Habits");
    SetEnvironmentText("SDL_VIDEO_X11_WMCLASS", id);
    SetEnvironmentText("SDL_VIDEO_WAYLAND_WMCLASS", id);
}
function ReadHabitsAsset(path: string): string {
    return Resources.BundleReadAsset(habits_bundle, path);
}
function ProfileAssetAllowed(path: string): boolean {
    return Entity.EntityHostPictureAsset(path) || Bundle.BundleAppAssetAllowed(path);
}
function ResolveProfileAsset(path: string): string {
    if (!Entity.EntityHostPictureAsset(path)) {
        return Bundle.BundleAppAssetResolve(path);
    }
    let file: string = Entity.EntityHostPicturePath(path);
    if (!VecPush(profile_asset_paths, file)) {
        EntityModel.EntityFree(file);
        return "";
    }
    return file;
}
function ProfileWidgets(context: NativePtr<void>, module: NativeRef<u8>, function_: NativeRef<u8>, arguments_: NativeRef<HostValue>, count: s32, result: NativeRef<HostValue>): s32 {
    if (BundleNames.ModuleName(TextFromCString(module), "button") && TextFromCString(function_) === "ButtonHostedHost") {
        let host: NativePtr<Bundle.BundleApp> = nativePtrCast<Bundle.BundleApp>(context);
        let scope: Widgets.WidgetHostFrame = Widgets.WidgetHostEnter(nativePtrDeref(host!).app.session, ProfileAssetAllowed, ResolveProfileAsset);
        let cleanup_return_0: s32 = Bundle.BundleAppWidgets(context, module, function_, arguments_, count, result);
        {
            Widgets.WidgetHostLeave(scope);
        }
        return cleanup_return_0;
    }
    return Bundle.BundleAppWidgets(context, module, function_, arguments_, count, result);
}
function RefreshSystemTheme(now: s64): void {
    if (now < next_theme_read) {
        return;
    }
    next_theme_read = now + 500n;
    system_palette = SystemThemeHost.SystemPaletteRead();
    SystemTheme.SystemPaletteUpdate(system_palette);
}
function HabitsDataRoot(output: NativeSlice<u8>): string {
    let root: string = EntityFiles.NativeEnvironment("KRYON_APP_DATA");
    if (root !== "") {
        if (!CopyCString(root, output)) {
            return "";
        }
        return TextUntilNul(output);
    }
    let data: string = EntityFiles.NativeEnvironment("XDG_DATA_HOME");
    if (data !== "") {
        return EntityFiles.NativeJoin(output, data, "kryon/apps");
    }
    let home: string = EntityFiles.NativeEnvironment("HOME");
    if (home === "") {
        return "";
    }
    return EntityFiles.NativeJoin(output, home, ".local/share/kryon/apps");
}
function PackagedAsset(path: string, output: NativeSlice<u8>): string {
    let link: NativeArray<u8, 16n> = nativeZero<NativeArray<u8, 16n>>();
    let executable: NativeArray<u8, 4096n> = nativeZero<NativeArray<u8, 4096n>>();
    if (!CopyCString("/proc/self/exe", nativeSlice(link))) {
        return "";
    }
    let count: s64 = ReadExecutableLink(nativePtrCast<u8>(nativeRef(nativeAt(link, 0n))), nativePtrCast<u8>(nativeRef(nativeAt(executable, 0n))), 4096n);
    if (count <= 0n || count >= 4096n || !CopyCString(".assets", nativeSlice(executable, count, 4096n))) {
        return "";
    }
    return Assets.AppAssetInRoot(TextUntilNul(nativeSlice(executable)), path, output);
}
function GuestCall(context: NativePtr<void>, module: NativeRef<u8>, function_: NativeRef<u8>, arguments_: NativeRef<HostValue>, count: s32, result: NativeRef<HostValue>): s32 {
    return Guest.Call(nativeRef(nativePtrDeref(nativePtrCast<Guest.State>(context)!)), TextFromCString(module), TextFromCString(function_), arguments_, count, result);
}
function BandChartCall(context: NativePtr<void>, module: NativeRef<u8>, function_: NativeRef<u8>, arguments_: NativeRef<HostValue>, count: s32, result: NativeRef<HostValue>): s32 {
    let host: NativePtr<Bundle.BundleApp> = nativePtrCast<Bundle.BundleApp>(context);
    return Plot.BandChartHostCall(nativePtrDeref(host!).app.session, module, function_, arguments_, count, result);
}
function SystemThemeCall(context: NativePtr<void>, module: NativeRef<u8>, function_: NativeRef<u8>, arguments_: NativeRef<HostValue>, count: s32, result: NativeRef<HostValue>): s32 {
    void context;
    void module;
    void function_;
    if (count !== 1n || !HostScalarValid(nativePtrAt(nativePtrCast<HostValue>(arguments_)!, 0n), "s32", s32(HostValueKind.HostInteger))) {
        return 0n;
    }
    let role: s64 = nativePtrAt(nativePtrCast<HostValue>(arguments_)!, 0n).integer;
    if (role < 0n || role > 9n) {
        return 0n;
    }
    let color: u32 = Palette.SystemPaletteHostColor(system_palette, s32(role));
    nativeSet(result, HostScalar("u32", s64(color)));
    return 1n;
}
function BindGuest(bundle: NativePtr<void>, guest: NativeRef<Guest.State>, host: NativeRef<Bundle.BundleApp>, bindings: NativeRef<Vec<HostBinding>>): boolean {
    let index_last: s64 = s64(BundleCapabilities(bundle)) - 1n;
    for (let index: s64 = 0n; index <= index_last; index += 1n) {
        let module: NativePtr<u8> = nativePtrCast<u8>(BundleCapabilityModuleName(bundle, u64(index)));
        let function_: NativePtr<u8> = nativePtrCast<u8>(BundleCapabilityFunctionName(bundle, u64(index)));
        let owner: string = TextFromCString(module === null ? null : nativeRef(nativePtrDeref(module)));
        let name: string = TextFromCString(function_ === null ? null : nativeRef(nativePtrDeref(function_)));
        let binding: HostBinding = { module: module, function: function_, call: null, context: null };
        if (Guest.Provides(owner, name)) {
            binding.call = GuestCall;
            binding.context = nativePtrCast<void>(guest);
        } else if (BundleNames.ModuleName(owner, "system_palette_host") && name === "SystemThemeColorHost") {
            binding.call = SystemThemeCall;
        } else if (Plot.BandChartHostSupports(owner, name)) {
            binding.call = BandChartCall;
            binding.context = nativePtrCast<void>(host);
        }
        if (binding.call !== null && !VecPush(nativeDeref(bindings), binding)) {
            return false;
        }
    }
    return true;
}
function Allows(context: NativePtr<void>, name: string): boolean {
    return ((name === "entity.profile" || name === "entity.records") || AccountSync.HabitsAccountService(name)) || Bundle.BundleAppAllows(context, name);
}
function ProfileAnswer(request: string): string {
    if (request === "open") {
        if (!Entity.EntityHostProfileRequest("open")) {
            return "failed";
        }
        profile_visible = true;
        return "queued";
    }
    if (request !== "picture") {
        return "";
    }
    let identity: Entity.EntityHostIdentity = Entity.EntityHostPublicIdentity();
    if (nativeAt(identity.owner, 0n) === 0n) {
        return "";
    }
    return Entity.EntityHostPictureAnswer();
}
function Services(context: NativePtr<void>, module: NativeRef<u8>, function_: NativeRef<u8>, arguments_: NativeRef<HostValue>, count: s32, result: NativeRef<HostValue>): s32 {
    if (TextFromCString(function_) === "AppServiceHost" && count === 2n) {
        let service: string = Context.AppArgumentText(nativePtrAt(nativePtrCast<HostValue>(arguments_)!, 0n));
        let request: string = Context.AppArgumentText(nativePtrAt(nativePtrCast<HostValue>(arguments_)!, 1n));
        if (service === "entity.profile") {
            nativeSet(result, Entity.EntityHostText(ProfileAnswer(request)));
            return 1n;
        }
        if (service === "entity.records") {
            nativeSet(result, Entity.EntityHostText(EntityRecords.EntityRecordsAnswer(request)));
            return 1n;
        }
        if (AccountSync.HabitsAccountService(service)) {
            nativeSet(result, Entity.EntityHostText(AccountSync.HabitsAccountAnswer(nativeRef(account_sync), service, request)));
            return 1n;
        }
    }
    return Bundle.BundleAppServices(context, module, function_, arguments_, count, result);
}
function ReadBundle(path: string): string {
    let file: FileHandle = OpenRead(path);
    if (!file.valid) {
        return "";
    }
    let count: s64 = FileSize(file);
    if (count < 1n || count > 16777216n) {
        let cleanup_return_0: string = "";
        {
            CloseFile(file);
        }
        return cleanup_return_0;
    }
    let bytes: Vec<u8> = nativeZero<Vec<u8>>();
    if (!VecResize(bytes, count)) {
        let cleanup_return_1: string = "";
        {
            CloseFile(file);
        }
        return cleanup_return_1;
    }
    if (ReadAt(file, VecSlice(bytes, 0n, count), 0n) !== count) {
        VecFree(bytes);
        let cleanup_return_2: string = "";
        {
            CloseFile(file);
        }
        return cleanup_return_2;
    }
    let cleanup_return_3: string = BuilderFinish(bytes);
    {
        CloseFile(file);
    }
    return cleanup_return_3;
}
function DrawProfile(session: Session, label: string, dark: boolean): boolean {
    let area: Rectangle = Desktop.DesktopViewport();
    let pointer: PointerFrame = Desktop.PollPointer();
    let wheel: float32 = Desktop.DesktopWheelMove();
    let [key, modifiers] = Desktop.DesktopInputTake(session);
    let typed: NativeArray<u8, 1024n> = nativeZero<NativeArray<u8, 1024n>>();
    let input: Input = TextFieldInputFor(key, modifiers, TypedTextTake(session, nativeSlice(typed)));
    TreePointerUpdate(session, pointer);
    TreeSecondaryPointerUpdate(session, Desktop.PollSecondaryPointer());
    PointerWheelSend(session, pointer.x, pointer.y, wheel);
    BeginScrollFrame(session, { x: pointer.x, y: pointer.y }, pointer.pressed, pointer.down, pointer.released, wheel, float64(MonotonicMilliseconds()) / 1000.0);
    if (BeginFrame(session, u64(1n), area) !== FrameStatus.FrameOk) {
        return false;
    }
    let back: boolean = Nav.BackToHabits(session, area, label);
    if (back || input.escape) {
        if (!Entity.EntityHostBack() && Entity.EntityHostSave()) {
            profile_visible = false;
        }
        key = 0n;
        input.escape = false;
    }
    let body: Rectangle = area;
    body.y += 52.0;
    body.height -= 52.0;
    if (body.height > 0.0 && !Entity.EntityHostFrame(session, body, key, modifiers, input, dark)) {
        TreeCancel(session);
        return false;
    }
    return EndFrame(session) === FrameStatus.FrameOk;
}
function DrawWindow(host: NativeRef<Bundle.BundleApp>, profile: Session, label: string, data_root: string): boolean {
    let now: s64 = MonotonicMilliseconds();
    RefreshSystemTheme(now);
    host.app.dark = system_palette.dark;
    let session: Session = profile_visible ? profile : host.app.session;
    Desktop.BeginDesktopFrame();
    SetRasterBackgroundColor(FrameTheme.FrameThemeBackground());
    Desktop.DesktopFrameInputBegin(session);
    if (profile_visible) {
        if (!DrawProfile(profile, label, host.app.dark)) {
            let cleanup_return_0: boolean = false;
            {
                FrameInputEnd(session);
            }
            {
                for (let it_index: s64 = 0n; it_index < profile_asset_paths.count; it_index += 1n) {
                    let path: string = nativeAt(profile_asset_paths, it_index);
                    EntityModel.EntityFree(path);
                }
                VecResize(profile_asset_paths, 0n);
            }
            return cleanup_return_0;
        }
    } else {
        let [key, modifiers] = Desktop.DesktopInputTake(session);
        let typed: NativeArray<u8, 1024n> = nativeZero<NativeArray<u8, 1024n>>();
        if (!Bundle.BundleAppFrame(host, Desktop.DesktopViewport(), Desktop.PollPointer(), Desktop.PollSecondaryPointer(), key, modifiers, Desktop.DesktopWheelMove(), TypedTextTake(session, nativeSlice(typed)), float64(now) / 1000.0)) {
            let cleanup_return_1: boolean = false;
            {
                FrameInputEnd(session);
            }
            {
                for (let it_index: s64 = 0n; it_index < profile_asset_paths.count; it_index += 1n) {
                    let path: string = nativeAt(profile_asset_paths, it_index);
                    EntityModel.EntityFree(path);
                }
                VecResize(profile_asset_paths, 0n);
            }
            return cleanup_return_1;
        }
    }
    Desktop.DesktopCursor(session);
    let had_account: boolean = nativeAt(account_sync.owner, 0n) !== 0n;
    Entity.EntityHostPump();
    AccountSync.HabitsAccountPump(nativeRef(account_sync), data_root, now);
    if (profile_visible && !had_account && nativeAt(account_sync.owner, 0n) !== 0n && Entity.EntityHostSave()) {
        profile_visible = false;
    }
    let cleanup_return_2: boolean = Desktop.EndDesktopFrame();
    {
        FrameInputEnd(session);
    }
    {
        for (let it_index: s64 = 0n; it_index < profile_asset_paths.count; it_index += 1n) {
            let path: string = nativeAt(profile_asset_paths, it_index);
            EntityModel.EntityFree(path);
        }
        VecResize(profile_asset_paths, 0n);
    }
    return cleanup_return_2;
}
export function main(): s32 {
    let language: string = EntityFiles.NativeEnvironment("LANG");
    let locale: string = language.count >= 2n ? nativeSlice(language, 0n, 2n) : "en";
    let language_index: s32 = Catalog.Language(locale);
    let entity_asset: NativeArray<u8, 4096n> = nativeZero<NativeArray<u8, 4096n>>();
    let entity_bytes: string = ReadBundle(PackagedAsset("entity.zx", nativeSlice(entity_asset)));
    if (entity_bytes.count === 0n) {
        nativePrint("% (entity.zx)\n", Catalog.Text(language_index, "entity_unavailable"));
        let cleanup_return_0: s32 = 1n;
        {
            EntityModel.EntityFree(entity_bytes);
        }
        return cleanup_return_0;
    }
    let entity_root: NativeArray<u8, 4096n> = nativeZero<NativeArray<u8, 4096n>>();
    if (!Entity.EntityHostOpen(entity_bytes, EntityFiles.NativeRoot(nativeSlice(entity_root)), "habits", true)) {
        nativePrint("% %\n", Catalog.Text(language_index, "entity_open_failed"), Entity.EntityHostProblem());
        Entity.EntityHostDispose();
        let cleanup_return_1: s32 = 1n;
        {
            EntityModel.EntityFree(entity_bytes);
        }
        return cleanup_return_1;
    }
    let habits_asset: NativeArray<u8, 4096n> = nativeZero<NativeArray<u8, 4096n>>();
    let path: string = PackagedAsset("habits.zx", nativeSlice(habits_asset));
    let path_storage: NativeArray<u8, 4096n> = nativeZero<NativeArray<u8, 4096n>>();
    if (!CopyCString(path, nativeSlice(path_storage))) {
        let cleanup_return_2: s32 = 1n;
        {
            AccountSync.HabitsAccountClose(nativeRef(account_sync));
        }
        {
            Entity.EntityHostDispose();
        }
        {
            EntityModel.EntityFree(entity_bytes);
        }
        return cleanup_return_2;
    }
    let bundle: NativePtr<void> = OpenBundle(nativeRef(nativeAt(path_storage, 0n)));
    if (bundle === null) {
        nativePrint("% (habits.zx)\n", Catalog.Text(language_index, "start_failed"));
        let cleanup_return_3: s32 = 1n;
        {
            AccountSync.HabitsAccountClose(nativeRef(account_sync));
        }
        {
            Entity.EntityHostDispose();
        }
        {
            EntityModel.EntityFree(entity_bytes);
        }
        return cleanup_return_3;
    }
    let argv: NativeArray<NativePtr<u8>, 1n> = nativeZero<NativeArray<NativePtr<u8>, 1n>>();
    nativeSet(argv, 0n, nativePtrCast<u8>(nativeRef(nativeAt(path_storage, 0n))));
    let guest: Guest.State = { bundle: bundle, argc: 1n, argv: nativePtrCast<NativePtr<u8>>(nativeRef(nativeAt(argv, 0n))), answer: nativeZero<Vec<u8>>() };
    let host: Bundle.BundleApp = nativeZero<Bundle.BundleApp>();
    let bindings: Vec<HostBinding> = nativeZero<Vec<HostBinding>>();
    if (!BindGuest(bundle, nativeRef(guest), nativeRef(host), nativeRef(bindings))) {
        CloseBundle(bundle);
        let cleanup_return_4: s32 = 1n;
        {
            VecFree(guest.answer);
            VecFree(bindings);
        }
        {
            AccountSync.HabitsAccountClose(nativeRef(account_sync));
        }
        {
            Entity.EntityHostDispose();
        }
        {
            EntityModel.EntityFree(entity_bytes);
        }
        return cleanup_return_4;
    }
    let data_root: NativeArray<u8, 4096n> = nativeZero<NativeArray<u8, 4096n>>();
    let data: string = HabitsDataRoot(nativeSlice(data_root));
    if (!Bundle.BundleAppOpenBundle(nativeRef(host), bundle, data, null, locale, VecSlice(bindings, 0n, bindings.count))) {
        nativePrint("% %\n", Catalog.Text(language_index, "start_failed"), host.error);
        let cleanup_return_5: s32 = 1n;
        {
            VecFree(guest.answer);
            VecFree(bindings);
        }
        {
            AccountSync.HabitsAccountClose(nativeRef(account_sync));
        }
        {
            Entity.EntityHostDispose();
        }
        {
            EntityModel.EntityFree(entity_bytes);
        }
        return cleanup_return_5;
    }
    host.app.allows = Allows;
    host.app.services = Services;
    host.app.widgets = ProfileWidgets;
    ApplyDesktopIdentity(DesktopAppId);
    if (!Desktop.OpenDesktopTitled(1000n, 760n, "Habits")) {
        let cleanup_return_6: s32 = 1n;
        {
            Bundle.BundleAppClose(nativeRef(host));
            Desktop.CloseDesktop();
        }
        {
            VecFree(guest.answer);
            VecFree(bindings);
        }
        {
            AccountSync.HabitsAccountClose(nativeRef(account_sync));
        }
        {
            Entity.EntityHostDispose();
        }
        {
            EntityModel.EntityFree(entity_bytes);
        }
        return cleanup_return_6;
    }
    let icon_asset: NativeArray<u8, 4096n> = nativeZero<NativeArray<u8, 4096n>>();
    let icon_bytes: string = ReadBundle(PackagedAsset("icons/app-icon.png", nativeSlice(icon_asset)));
    if (icon_bytes.count === 0n || !WindowIcon.SetWindowIcon(icon_bytes, ".png")) {
        nativePrint("% (icons/app-icon.png)\n", Catalog.Text(language_index, "start_failed"));
        let cleanup_return_7: s32 = 1n;
        {
            EntityModel.EntityFree(icon_bytes);
        }
        {
            Bundle.BundleAppClose(nativeRef(host));
            Desktop.CloseDesktop();
        }
        {
            VecFree(guest.answer);
            VecFree(bindings);
        }
        {
            AccountSync.HabitsAccountClose(nativeRef(account_sync));
        }
        {
            Entity.EntityHostDispose();
        }
        {
            EntityModel.EntityFree(entity_bytes);
        }
        return cleanup_return_7;
    }
    habits_bundle = bundle;
    CairoAssets.RasterUseAssets(ReadHabitsAsset);
    if (!Desktop.WindowInterceptCloseHost(true)) {
        let cleanup_return_8: s32 = 1n;
        {
            CairoAssets.RasterAssetsClose();
            VecFree(profile_asset_paths);
        }
        {
            EntityModel.EntityFree(icon_bytes);
        }
        {
            Bundle.BundleAppClose(nativeRef(host));
            Desktop.CloseDesktop();
        }
        {
            VecFree(guest.answer);
            VecFree(bindings);
        }
        {
            AccountSync.HabitsAccountClose(nativeRef(account_sync));
        }
        {
            Entity.EntityHostDispose();
        }
        {
            EntityModel.EntityFree(entity_bytes);
        }
        return cleanup_return_8;
    }
    let profile: Session = SessionOpen();
    if (!SessionValid(profile)) {
        let cleanup_return_9: s32 = 1n;
        {
            CairoAssets.RasterAssetsClose();
            VecFree(profile_asset_paths);
        }
        {
            EntityModel.EntityFree(icon_bytes);
        }
        {
            Bundle.BundleAppClose(nativeRef(host));
            Desktop.CloseDesktop();
        }
        {
            VecFree(guest.answer);
            VecFree(bindings);
        }
        {
            AccountSync.HabitsAccountClose(nativeRef(account_sync));
        }
        {
            Entity.EntityHostDispose();
        }
        {
            EntityModel.EntityFree(entity_bytes);
        }
        return cleanup_return_9;
    }
    let label: string = Catalog.Text(language_index, "back_button");
    AccountSync.HabitsAccountPump(nativeRef(account_sync), data, MonotonicMilliseconds());
    let good: boolean = true;
    while (good && Desktop.PollDesktop()) {
        good = DrawWindow(nativeRef(host), profile, label, data);
        if (Desktop.WindowTakeCloseRequestHost()) {
            break;
        }
        if (good) {
            Desktop.PauseDesktop();
        }
    }
    let saved_habits: boolean = Bundle.BundleAppSave(nativeRef(host)) && host.app.reply === "saved";
    let saved_entity: boolean = Entity.EntityHostSave();
    let cleanup_return_10: s32 = good && saved_habits && saved_entity ? 0n : 1n;
    {
        CloseSession(profile);
    }
    {
        CairoAssets.RasterAssetsClose();
        VecFree(profile_asset_paths);
    }
    {
        EntityModel.EntityFree(icon_bytes);
    }
    {
        Bundle.BundleAppClose(nativeRef(host));
        Desktop.CloseDesktop();
    }
    {
        VecFree(guest.answer);
        VecFree(bindings);
    }
    {
        AccountSync.HabitsAccountClose(nativeRef(account_sync));
    }
    {
        Entity.EntityHostDispose();
    }
    {
        EntityModel.EntityFree(entity_bytes);
    }
    return cleanup_return_10;
}
export declare const mainExport: ProgramExport<typeof main, "main">;
