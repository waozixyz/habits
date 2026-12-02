import { nativeZero } from "ziran:contracts";
import * as Image from "kryon/image";

export let visible: boolean = false;
export let picture: Image.Props = nativeZero<Image.Props>();
export let open_requested: boolean = false;
export let open_problem: string = "";
export function RequestOpen(): void {
    open_requested = true;
}
