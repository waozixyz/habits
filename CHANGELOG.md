# Changelog

## [Unreleased]

- Load standalone bundles and the window icon from the executable's packaged assets when launched from any directory.
- Use the runtime fix that prevents repeated account replies from exhausting native host storage.

- Align the profile and chart packages with the public AVIF static bridge.

- Keep the web app running when Escape dismisses its tutorial or navigates back.
- Check desktop, embedded and web TypeScript with their own native declarations, and keep component results typed in the editor.
- Align Kryon, Entity and Plot with the compiler fixes for native pointer lifetimes.
- Build with Ziran 0.10.7, and run the behaviour tests with the pinned toolchain.
- Write the embedded and Entity entry points, link rules, habit types, coins, dates, icons, questions and reward icons in TypeScript.
- Write habit models, calendars, schedules, day storage, session rules and interface translations in TypeScript.
- Write records, SQL, statistics, screen state, document storage, account sync, entry points and eight existing behavior tests in TypeScript.
- Build without Python, and skip build steps whose inputs have not changed.
- List a habit's linked practices by name in their own editor section.
- Show the practice and diary icons on linked habits in standalone Habits.
- Sync standalone Habits with the account and show pending work in the overview progress bar.
- Restore the summary actions row, header padding and avatar ink.
- Align Habits controls, improve counter contrast, and show the correct standalone profile picture.
- Restore the original icon order for habits linked to multiple activities.
- Match the host theme when Habits is embedded.
- Repin Kryon, Entity and Plot for Ziran 0.10.5.
- Import Habits screens without file extensions so host apps can build them.

## [1.3.20] - 2026-11-30

- Give standalone Habits its own desktop and web icon.
- Fix clock access in the Ziran Run Wasm target.
- Keep Habits translations in one locale file per language.
- Publish standalone Habits as a Gitea release bundle.
- Show hourly activity from recorded local times.
- Use the available width in All Habits statistics, show or hide each chart line with its checkbox, and plot zero counts on the baseline.
- Start All Habits with the most active series, remember checkbox selections, and omit archived habits. Show earlier checkmarks at one alongside later recorded counts.

- Earn the configured coin amount on every count, including counts below or above the daily target.

- Right-click a counter habit’s day in the overview to subtract one. Filled count circles have a smooth edge.

- Keep answer statistics charts working with the shared chart components.

- Keep the Habits overview compatible with native TypeScript editor checking and stop editing keys repeating after release.

- Award habit creation for habits you create; starter habits earn milestones through actual use.

- Organize the Habits sources by feature, with TSX screens beside their state and layouts.

- Fix a GPU rendering seam through the **+ New Habit** button.

- Compare recorded answers, span lengths and practice measurements on shared dates, with a separate scale per line and exact values on selection. Session cards graph their rounds. Entry fields focus on open, and Enter saves.

- Compare daily completions on one shared graph. Each line uses its habit’s color, and selecting a habit in the legend brings its line forward.

- Diary links are exclusive. Activity shows completed habit icons, and Habits has daily line graphs and an overview beside Shop.

- Tap a diary-linked habit's day to open that date in Diary and keep its completion.
- Coins follow the selected theme color.
- Statistics and Shop have matching icons and separate tap targets.
- Claim the daily reward beside the coin balance: one coin a day, three on the seventh day in a row.
- Choose soda, coffee, bubble tea, chocolate and candle pictures for custom rewards.

## [1.3.19] - 2026-11-30

- Run Habits independently with local records and an Entity profile button.

## [1.3.17] - 2026-11-05

- Show color purchase totals, recent purchase frequency and the last purchase date for rewards.

## [1.3.6] - 2026-10-27

- Open Link to reliably with the expanded icon picker.
- Choose eight more diary and writing symbols for habits and rewards.
- Link habits to Diary entries.

## [1.3.0] - 2026-10-24

- The habit list, each habit's week and calendar, its day with its entries, its editor and its statistics now come with Habits, so they can change without an app update.

## [1.2.3] - 2026-10-21

- Track zero-occurrence goals and choose custom coins, including 0 and negative coins per occurrence.
- Give each achievement its own meaningful icon.

## [1.2.2] - 2026-10-21

- The shop scrolls to the final activity row at phone and desktop sizes.
- Rewards can use a soda can symbol.

## [1.2.0] - 2026-10-19

- The shop now comes with Habits, so it can improve with a Habits update.

## [1.1.2] - 2026-10-18

- Save, discard and delete confirmations use consistent controls and can
  improve with Habits updates while preserving existing habit data.

## [1.1.1] - 2026-10-18

- Leaving a habit with unsaved changes asks whether to save, discard, or
  keep editing. Unchanged habits close without a prompt.

## [1.1.0] - 2026-10-17

- Update the counting habit dialog with Habits releases.

## [1.0.3] - 2026-10-07

- Keep app labels and content visible after updating an embedding app.

## [1.0.2] - 2026-10-06

- Use Apps consistently in the app and its independently delivered package.

## [1.0.1] - 2026-10-06

- Load independently in the updated app host while retaining saved tracking.

## [1.0.0] - 2026-10-06

- First independently versioned Habits module.
