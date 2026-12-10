# Changelog

## [Unreleased]

- Use a compact Habits header with profile, progress and a combined coin balance
  and Shop button. Open Quick add or Detailed add from the floating Add menu.
- Remove the automatic Habits guide and its inline habit expansion.
- Sync the shop's borrowing allowance across account devices, including existing
  saved values, and keep the shop balance panel concise.
- Keep the list position stable when returning from a habit in the browser.
- Open each habit as a full page with its own check-in, history, edit and
  statistics actions; Back restores the list position.
- Reorder habits live while dragging, then save the final order on release.
- Use the current SDK packages and Entity's corrected avatar alignment.
- Open inactive habits from the full Entity profile in standalone Habits, with
  history and restore controls in the dedicated list.
- Show storage, sync and account feedback in the shared dismissible Snackbar.
- Use Entity's account language and the system language when no choice is saved;
  migrate an existing Habits language without replacing an Entity preference.
- Build smaller Android downloads for each processor architecture, with launcher
  icons sized for the device density and separate crash symbols.
- Continue reading signed record snapshots across separate installed app
  requests while the Habits window is closed.
- Claim the daily coins from the shop's coin card and center the borrow and
  price numbers.
