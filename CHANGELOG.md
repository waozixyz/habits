# Changelog

## [Unreleased]
- All-habit statistics group check-ins by habit once to open faster with long histories.
- Edit habit details directly and adjust centered daily targets with larger buttons. Expand settings in place with Material switches and fields.
- Overscrolling waits for the edge animation to finish before preparing extra rows.
- Habits uses date ranges for large histories and avoids a second layout when table widths match. Check-ins show the edited day before encoding large saves and insert new account days faster in long histories.
- Achievement checks reuse weekly totals calculated while opening saved histories and reuse day totals across rapid taps and link refreshes without sessions.
- New rewards suggest an icon as you type and keep any icon you choose.
- Back from a dated Routines check-in returns to the checklist, including in Inner Breeze. Only same-account completion is shared.

- Fast flings prepare rows from the first movement after release and split late reversals into smaller batches. Short swipes keep prepared rows in place. The list wakes to prepare more rows before the next swipe.

- Rapid check-ins save together, and day counters keep taps made while a save is in progress.

- Measure the table before building its first rows and prepare years of history in the background so the first check-in saves sooner.
- Large habit backups read and merge in steps, preserve restored coins, and honour cancellation after a write conflict.
- Large changes sync in fewer requests, with smaller batches when the server refuses one.
- Counts of the same habit on two devices add up, and a habit changed on both keeps both changes. Before, the later one replaced the other.
- Checking a day updates just that cell and the affected totals, without rebuilding the list after a successful save. Scrolling stays responsive during saves and sync keeps the latest check-in. Thanks to Peter Willemsen.
- The habit list no longer shows empty places while you scroll, and glides on wherever you let go.
- Quick taps are saved even when you leave the app immediately.
- A new, empty profile always starts with its first habits.
- After signing in, a turning circle shows that your habits are still on their way.
- A habit ticked today no longer reminds today; unticking it brings the reminder back.
- Choosing a reminder time explains in a dialog which Android permission is missing and leads to its settings page.
- While Android withholds reminders, the reminder row says so and offers the same dialog.
- The habit editor shows the days in seven equal, finger-sized columns, with readable letters on Android, and lines up its other fields.
- A habit reminder says where it leads, so Breeze can open Habits when it is tapped.
- Reminders are set again after an app update.
- An open Habits wakes once a second instead of four times while nothing changes.
- Every dialog has one title and one close button, scrolls long content and keeps its buttons at the bottom, side by side and the same size. The entry dialog no longer has a second Cancel at the top.
- The unsaved-changes dialog stacks its three buttons, Save first, so long labels fit on narrow screens.
- Test that the records of all seven sync collections as Breeze 2.2.0 wrote them keep their envelopes and are read and written back unchanged.
- Import habits and their days from Breeze 1.x, 2.0 and 2.1 before 2.1.43, whose databases have no entries, changes, rewards or coins. Only those releases' exact layouts are accepted; newer columns get the values Breeze 2.1 gave them when it upgraded.
- Confirm archiving from the habit editor with the same toast as dragging a habit to the archive. Keep the back and check-in labels of a habit on one line.
- Pin Entity 27f62ef, the shared toast and the settled SDK cohort, so builds without local links have the toast and a matching device secret store.
- Show every status and failure (saving, sync, linked sessions, editor checks) as a dismissible toast at the top right. Remove the messages from page content; hints that belong to one field stay under it.
- Build the Windows executable only in the GitHub workflow, keeping Windows work off the self-hosted Gitea build machines.
- Declare the seven sync collections through Entity’s validated registry, preserving order, with fixed record envelope compatibility vectors. Pin Entity and the Lua-free Host to the verified dependency cohort.
- Restore keyboard focus to the selected history date after returning from its details.
- Keep selected-account local editing available during initial background sync without an automatic progress dialog.
- Show continuous habit history from the first recorded date through the latest, without year or weekday padding; open the exact date from its dot.
- Keep the full progress label readable in narrow previews by moving Shop, Archive and Statistics below it.
- Remove embedded printing and the dependency on Waozi Printing.
- Keep a screen of habits rendered on each side while dragging the list, so
  rows are already there when they scroll into view.
- Keep accepted editor input local to the native field when validation does not change; preserve Unicode limits, validation errors and save-before-blur behavior.
- Present the app in a concise product-first README and link to developer documentation.
- Use Ziran’s shared app-link protocol for provider registration, wire messages and session edits, preserving installed v1 compatibility.
- Keep Appearance open when you tap it in Profile.
- Open inactive habits from the Archive icon beside the Shop on the main screen.
- Center habit icons and initials inside their circular badges at every size.
- Highlight focused habit cells inside the table and let Breeze hide its bottom navigation while dragging to Archive.
- Add a linked daily habit from the first saved practice in Breeze.
- Return from Archive to the habit list or profile that opened it.
- Mark today's habits done from the Breeze tray menu.
- Track habits offline and sync across devices with your Waozi account.
- Import Breeze history, open linked activities, and see streaks and achievements.
- Check in, reorder, and archive habits faster, even with long histories.
- Create rewards in the Shop and review purchases and spending.
