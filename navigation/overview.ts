import { state } from "../state";
import { scrollBy } from "../../../../modules/scroll";

export function overview() {
  state.screen.value = "overview";
  state.dialog.value = "";
  state.openId.value = "";
  state.expandedId.value = "";
  scrollBy(-2147483648);
}
