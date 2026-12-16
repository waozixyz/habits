// Public compatibility entry for existing Habits consumers. New providers use
// ziran/app/links directly and do not depend on Habits.
export {
  installedLinksContract,
  installedLinksEndpoints,
  createLinkRegistry,
  decodeLinkRead,
  decodeLinkReceipt,
  encodeLinkEdit,
  encodeLinkOpen,
  createLinkService
} from "ziran/app/links";
export type {
  LinkDay,
  LinkEdit,
  LinkOpen,
  LinkProvider,
  LinkRead,
  LinkReceipt,
  LinkResult,
  LinkStore,
  LinkTarget,
  Links,
  LinkView,
  LinkServiceSession
} from "ziran/app/links";

// Habits retains its historic mask-based session and round rules.
export { sessionChange, canEditSession } from "./sessions";
export { roundSeconds } from "./rules";
