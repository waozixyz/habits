// One progress dialog per account selection. Routine edits never reopen it.
export function createInitialSync() {
  let scope = "";
  let settled = false;
  let shown = false;
  function reset() {
    scope = "";
    settled = false;
    shown = false;
  }
  return {
    reset,
    dismiss() {
      settled = true;
      shown = false;
    },
    update(identity: string, status: string, pending: boolean): boolean {
      if (identity !== scope) {
        reset();
        scope = identity;
      }
      if (!scope || settled) return false;
      if (status === "ok") {
        if (pending) shown = true;
        else {
          settled = true;
          shown = false;
        }
      }
      return shown;
    }
  };
}
