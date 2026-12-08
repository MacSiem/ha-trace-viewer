## 5.4.2 (2026-12-08)

- Reset in-memory trace cache when the Home Assistant session or permissions change.

## 5.4.1 (2026-12-08)

- Improve text fit on narrow button, tile and compact cards while preserving readable text sizes; make the full summary available through the hover tooltip and accessible label.

## 5.4.0 (2026-12-07)

- New card sizes: `variant: button`, `tile` or `compact` shows a small card with how many automations ran in the last 24 hours and the latest one, or, with `automation:` set, that automation's last run. A tap opens the full Trace Viewer in a dialog with the same settings; tap, hold and double tap can instead open entity details or another view.
- The small sizes read Home Assistant's automation states only: no trace reads, no polling, the same for administrators and household members. They work right after installation, also when Home Assistant connects after the card appears, and change their text in place without redrawing.
- Without `variant` (or with `variant: full`) the card looks and sizes exactly as before. `compact: true` was never a Trace Viewer option and keeps the full card. Size options are checked only when `variant` is set, so no existing configuration becomes an error.
- Trace steps are named after their alias in the automation, or after the step type (for example "Action light.turn_on · light.hall", "Delay 5 s", "Condition time") instead of the raw path. Steps keep execution order, with nested steps after their parent.
- The visual editor sets the size, style and tap actions on Home Assistant's own form.
- Dates and times reuse one formatter while the Home Assistant profile stays the same, instead of building new ones on every update.
- Card sizes come from the shared HA Tools card layout 1.0.3; CI checks that every embedded shared module matches its reviewed source.
- The card picker shows the name Trace Viewer with a documentation link, and the browser console shows the loaded version.

## 5.3.2 (2026-12-06)

- Limit the saved trace cache in the browser to about 2 MB, with a size cap per saved run, and drop the oldest data first when space runs out.
- Keep the saved trace cache separate for each Home Assistant user, so users who share a browser no longer see each other's cached runs.
- When the browser's storage is full, free space and retry once; if saving still fails, the card keeps working without the cache and no longer writes to the console.
- Remove the old shared cache entries once; saved history is rebuilt from Home Assistant's own traces.

## 5.3.1 (2026-12-05)

- Show the visual editor's opening-view and automation labels in Polish when Home Assistant (or the card) uses Polish.
- Batch run updates in busy homes: the card reads new traces after triggers settle for 1.5 seconds (at most 5 seconds later), with one read at a time and the newest list always shown.
- Keep detail tab labels inside their tabs on phones; the tab strip stays on one line and scrolls sideways.
- Wrap long button and link labels between words instead of splitting words on narrow screens.
- Check the theme brightness only when the Home Assistant theme changes, not on every state update.
- Register the card in the card picker only once, even if the script is loaded twice.

## 5.3.0 (2026-12-01)

- Update new and completed runs in the open card while preserving the selected comparison, focus and position.
- Give narrow comparisons full-width run timelines, a shared elapsed scale and an outlined first difference; collapse unchanged points.
- Group runs by date and show shorter time labels with time-zone offsets when needed.
- Choose an opening tab and automation in the visual editor; leave automation empty to show all.
- Accept native trace details with deeply nested automation configuration while keeping comparison limited to recorded execution data.
- Keep tabs on one scrollable line on narrow screens, with keyboard navigation and a visible focused tab.
- Improve text readability in trace details, saved history, settings and the reviewed export dialog.

## 4.3.1 (2026-10-30)

- Protect CSV exports against formulas hidden behind invisible characters. A value that starts with zero-width, direction or other format controls before `=`, `+`, `-` or `@` now gets the same leading apostrophe as a visible formula; ordinary labels are unchanged.

## 4.3.0 (2026-10-17)

- Show two aligned execution timelines from the shared Analyzer comparison, with actual elapsed offsets, explicit gaps and an outlined first difference above the preserved point list.
- Compare an opened run with the nearest earlier retained run of the same automation in one click, independently of filters; explain when no earlier run is available.
- Display friendly dates in lists, details and timelines using the user's system time zone by default, with explicit Home Assistant server/clock preferences and daylight-saving offsets.
- Keep comparison source and coverage compact, with the complete timing and interpretation limits available on demand. Keep partial traces explicit and page long available timelines.
- Add individual active-filter resets and natural locale-aware name sorting while preserving run chronology and cached data.
- Preserve native touch controls, keyboard navigation and readable Polish/English status labels in narrow cards and wide panels.
- Keep completed comparisons through Home Assistant's responsive reparent while canceling detached requests and retaining role, source and offline invalidation. Clear the visible search draft when its filter is reset.
- Preserve trace history for reserved automation IDs such as constructor, toString and __proto__.

## 4.2.0 (2026-10-15)

- Compare two chosen executions using the shared Analyzer trace contract. Show the first confirmed difference in recorded execution points, outcomes and timing; keep unavailable details explicit.
- Page long comparison results and retain keyboard focus, local history and selected runs across ordinary data updates.
- Review JSON/CSV exports with filename and format controls before saving. Private fields start off; reviewed names, run IDs and timestamps never include raw configuration, variables, tokens or service arguments.
- Use the same latest-request order for global and selected-automation refreshes, ignore older successes/failures, and clear canceled loading.
- Render grouping names such as constructor, __proto__ and toString safely.
- Preserve trace lists for valid automation IDs such as constructor, __proto__ and toString, including global and selected refreshes.
- Keep actions and navigation accessible in narrow cards, with Polish and English result labels and explicit incomplete data.
- Preserve title focus and text selection when the dashboard echoes editor configuration; follow the HA language while retaining explicit card language overrides. Translate saved-history and never-triggered labels in Polish.
- Use the primary card text color for readable flow-diagram labels and durations in both themes; keep status colors on node outlines and icons.

## 4.1.15 (2026-10-06)

- Use Polish translations for regional Polish locales, and translate optional support labels while preserving search focus and existing trace history.
- Offer redacted JSON/CSV exports by default while retaining an explicit raw option. Omit identifying data, variables, service arguments and configuration from sharing exports.
- Quote CSV fields correctly and neutralize formula-like values; retain stored details when the server has expired a run.
- Cancel pending trace and export requests when the user or administrator role changes, and prevent older detail responses replacing the latest selection.
- Clear canceled list/detail loading when changing views or reconnecting, while retaining completed details.
- Render loading and retry states, and provide standalone browser-history settings with persistent page size.
- Keep export options open while changing redaction, restore focus with Escape, and preserve aborted outcomes in redacted exports.

- Refresh administrator controls and the household permission message after ordinary Home Assistant language changes without rereading trace history. Preserve active search text, focus and selection; same-language state updates retain the form DOM.

- Wrap long timeline action paths within narrow Sections cards.
- Refresh selected automation traces while retaining saved history, updating All Traces and the automation last-run time.
- Reset automation filters when changing views and explain unavailable trace details.
- Keep search focus, caret and text selection while typing and refreshing trace data.
- Render selected trace detail tabs and keep their selected state and keyboard focus consistent.
- Preserve the execution clock when refreshing relative trace ages; keep missing timestamps as Never.
- Count only persisted traces in the saved badge, including retention limits and failed browser-storage writes.
- Keep toolbar actions within narrow Home Assistant Sections cards.
- Explain administrator-only trace access to household users instead of showing an empty trace list.
- Replace the prominent support panel with one optional, dismissible link visible only to administrators.

## 4.1.14 (2026-09-01)

- Fixed Trace Viewer content crossing its Home Assistant Sections row boundary and overlapping the following card.
- Sections now use the viewer's natural content height instead of a fixed ten-row allocation.
- Added a regression check that rejects fixed row constraints for this dynamic card.

## 4.1.13 (2026-08-28)

- Isolation: persistence is now card-local, removing `window._haToolsPersistence` load-order coupling while retaining existing localStorage keys.
- Isolation: removed the document-wide sibling-card injector, shared global escape helper, and the remaining dynamic HA Tools Panel loader.
- Isolation: Bento styling is component-local and no longer depends on or mutates `window.HAToolsBentoCSS` loaded by another card.
- UI: the support footer now renders directly inside Trace Viewer's own shadow root and survives normal re-renders without a global loader.
- Security: all runtime values use a local String-before-escape helper.
- Tests: retained trace regressions and added portfolio residual verification.

## 4.1.12 (2026-08-20)

- Security: escape automation friendly names, trace group names (including the
  `data-group` attribute), trace fetch errors, and the configured card title
  before inserting them into the card's HTML.
- Tests: add regression coverage for all three user-controlled HTML paths.

## 4.1.11 (2026-07-18)

- Fix (UI): the small accent dot before section titles no longer detaches from the title text (it was pushed to the opposite edge by the header's flex space-between); it is now pinned next to the title.

# Changelog — Trace Viewer

## [4.1.8] - 2026-06-15

- Theme: dark/light now follows the active Home Assistant theme (luminance of --card-background-color) instead of OS prefers-color-scheme.


## [4.1.7] - 2026-06-15

- Theme: dark/light now follows the active Home Assistant theme (luminance of --card-background-color) instead of OS prefers-color-scheme.


## [4.1.6] - 2026-06-15

- Theme: dark/light now follows the active Home Assistant theme (luminance of --card-background-color) instead of OS prefers-color-scheme.


## [4.1.3] - 2026-05-12

### Fixed
- Removed Google Fonts CDN @import (1 occurrence(s)); now uses system font stack with Inter as the preferred locally-installed face.
- Normalized bare `font-family: "Inter", sans-serif` declarations to a complete cross-platform system stack.
- Privacy section in README: claim now matches behaviour (no CDN dependencies).

All notable changes to **Trace Viewer** are documented here.

## [4.0.0] - 2026-05-10

### Major
- **Split from `MacSiem/ha-tools` monorepo** into a dedicated standalone HACS plugin.
- Bundled Bento Design System CSS inline — no shared dependency required.
- Inlined `_haToolsEsc` XSS sanitizer.
- Persistence keys migrated to per-tool namespace `ha-trace-viewer-…` (clean break — old data under `ha-tools-…` is **not** migrated automatically).
- Donation/support footer added to the panel.
- Cross-tool discovery banner removed; each tool stands on its own.

### Compatibility

- Home Assistant ≥ 2024.1.0
