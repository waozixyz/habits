# Changelog

## [Unreleased]

- Reuse the last measured table width when returning to the Habits overview.
- Let an embedding app route Back through Habits when no control has focus.
- Stop redrawing the embedded Habits tab when the host language is unchanged.
- Open the Shop without a selected reward. Use the plus and pencil buttons
  to add and edit rewards in a dialog. Align prices and Buy on the right.
- Read and edit the account’s local records before its first download. Keep
  sync retries in the background and show connection issues in Profile.

- Share achievement totals with the host profile. Count linked activity on the
  matching habit day, including sessions without a manual check-in.

- Build the Android launcher icon from the shared SDK density pipeline.

- Open linked activities directly from a habit. Android users can also add app
  shortcuts, which leave check-ins and streaks under manual control.

- Place the daily Claim button to the left of the bank icon in the Shop.

- Reuse unchanged portions of long day histories when saving a check-in and
  look up the checkmark artwork once for the whole habit table. Keep the
  original document format and compare each update against durable storage.

- Center the profile menu labels and size picture previews to fit the window.
  Escape closes the top dialog and keeps the profile open.

- Reduce the Android device APK size. Find single check-ins by binary search
  in ordered account histories and reuse duplicate checks during day-only sync.

- Reuse rows already drawn beyond the viewport during touch scrolling. Skip
  hidden day controls and share repeated lookups within a cell.
- Trim unused ZX code and resources. The embedded build lets a host
  supply its own package implementations.

- Index days by habit and date and reuse unchanged rows while scrolling or
  editing a long history.

- Speed up checking off habits and scrolling long lists. Reuse unchanged days,
  balances and list rows when saving and syncing a check-in.

- Use your Waozi account in standalone Habits at https://habits.waozi.xyz and keep your profile and habit history in sync.

- Group Breeze snapshot migration and its batch contract under `imports/`,
  preserving the public `waozi/habits/legacy` package entry.

- Embed Habits with its normal records, screens and account sync inside the
  host app, including direct import of Breeze Android upgrade history.
- Import original Habits history from Breeze Android upgrade snapshots through
  scoped, retryable writes that preserve existing destination rows.

- Import a user-selected legacy Breeze export ZIP in the profile, read-only
  and idempotently, keeping every existing habit, day, entry, change, reward,
  coin balance and setting.
- Browse Daily completions one calendar year at a time with previous and next arrows.
- Show each linked practice in habit details and request opening it through the Practice provider.
- Show habit statistics in Activity, and browse the Week tab one calendar week at a time.
- Show only habit icons when the name column is narrow.
- Render rewards in single-line cards, chart daily purchases and spending, and show five Shop activity entries per page.
- Put the borrowing allowance in a bank dialog beside the current balance.
- Fill the main screen height and scroll overflowing habits beneath fixed weekday headings.
- Remove the Measurements last 30 days section from Statistics.
- Reuse unchanged habit rows while touch gestures pan the list.
- Repair the Start date field, keep invalid dates in the editor for correction,
  and save Archive changes with the rest of the habit draft.
- Choose difficulty with the Material slider and center letter habit icons.
- Keep editor action labels readable and use Material button appearances.
- Count directly with a tap to add one or a long press to remove one, without
  opening the question dialog. Cancel counting when a press becomes a scroll.
- Use a compact Habits header with profile, progress and a combined coin balance
  and Shop button. The plus beside today’s progress opens Quick add and Detailed add.
- Show completions, streaks and activity together in Statistics, with answers
  and linked practice details below.
- Archive a habit by dragging it to the bottom target. Remove the reorder and
  deactivate buttons from habit details and hide the overview’s Today heading.
- Give daily entries individual edit and delete controls and a separate Add entry
  button.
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
