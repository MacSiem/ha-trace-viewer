# HA Trace Viewer

![Trace Viewer — automation and script traces](banner.png)

Browse, inspect and export Home Assistant automation traces from a Lovelace
card — with success/error stats, a step-by-step timeline and JSON/CSV export.
Zero configuration: add the card and it discovers every `automation.*` entity.
Trace access requires a Home Assistant administrator account; household users
see a permission message without trace data or export controls.

[![Version](https://img.shields.io/github/v/release/MacSiem/ha-trace-viewer)](https://github.com/MacSiem/ha-trace-viewer/releases) [![License](https://img.shields.io/badge/License-MIT-green.svg)](LICENSE)

## How it works

**Short version: it works automatically.** The card needs no configuration and
no extra integration:

1. **Automations from HA state.** On load, the card lists every `automation.*`
   entity with its status and last-triggered time — searchable, sortable and
   filterable.
2. **Traces via the native trace API.** Selecting an automation fetches its
   execution traces (`trace/list`), shows total / success rate / average
   duration / error stats, and each run can be opened for a step-by-step
   detail view (`trace/get`) with Timeline, JSON, Changes, Config and Related
   tabs.
3. **Browser history.** Home Assistant keeps the last 5 traces per automation
   by default. The card automatically retains fetched summaries in this browser
   (up to 2000 traces) and details you open (up to 200 details). Older opened
   details remain available when Home Assistant expires the run. Runs whose
   details were never opened may have only a saved summary. The card collects
   history while in use; it does not add a background server job.

The **Settings** button explains retention and sets traces per page. You can
also raise `trace.stored_traces` in your automation configuration; YAML
automations need an `id` for traces. See the
[Home Assistant trace configuration](https://www.home-assistant.io/docs/automation/troubleshooting/#trace-configuration).

### What is automatic vs. manual

| Automatic | Manual (optional) |
|---|---|
| Discovering all automations | Nothing required to start |
| Trace stats and fetched summaries saved locally | Opening details to retain them locally |
| Trace detail timeline + flow view | Exporting traces to JSON / CSV |
| View preferences remembered | Raising `stored_traces` for more history |

## Card sizes

The full card stays the default. Since 5.4.0 a small size fits Sections
dashboards and phones:

```yaml
type: custom:ha-trace-viewer
variant: tile          # button | tile | compact | full (default)
```

- **button** and **tile** (6 columns × 1 row) and **compact** (12 columns,
  automatic height) show how many automations ran in the last 24 hours and the
  latest one. With `automation: automation.example` they show that
  automation's last run instead.
- A tap opens the full Trace Viewer in a dialog with the same settings. Use
  `tap_target: more-info` with `tap_entity`, or `tap_target: navigate` with
  `navigation_path`, to open entity details or another view instead. Buttons
  also take `hold_action` and `double_tap_action`.
- `appearance` (`card`, `flat`, `pill`), `accent` (`state`, `theme`), `icon`,
  `name`, `show_icon`, `show_name` and `show_state` style the small card.
- Small sizes read Home Assistant's automation states only. They make no trace
  requests and never poll, so household members see the same numbers; trace
  details in the dialog remain available only to administrators.
- Without `variant` (or with `variant: full`) the card looks and sizes exactly
  as before. `compact: true` was never a Trace Viewer option and keeps the full
  card. Size options are checked only when `variant` is set.

The visual editor offers the same choices.

![Small Trace Viewer sizes: button, tile and compact, light theme at 1280 px](docs/screenshots/card-sizes-5.4-light-1280.png)

![Small Trace Viewer sizes in the dark theme at 390 px](docs/screenshots/card-sizes-5.4-dark-390.png)

*Synthetic automations on a separate test Home Assistant; no household data.*

## Comparing retained runs

Open a run and choose **Compare with previous retained run** to compare it with
this automation's nearest earlier retained run. This searches the available
history independently of the active filters. It does not imply that Home
Assistant retained every execution. You can also select two runs manually.

New and completed runs update the open card while preserving the selected
comparison, focus and position. When many automations run at once, the card
waits until triggers settle for 1.5 seconds (never more than 5 seconds) and then
reads the trace list once. On narrow screens each run has a full-width
timeline. The two timelines show recorded execution points on a shared elapsed-time axis.
Matching paths and repeated-point ordinals line up across both runs. The first
confirmed difference is outlined, with the conclusion above the point list.
**Not recorded** is a gap, not a zero. The spacing between points does not prove
how long an action took, and variable values and configuration are not compared.
Expand **Comparison scope and limits** for the source, coverage and timing rules.
Unavailable or incomplete traces stay explicit and cannot produce a complete
comparison export. Long comparisons are paged; **Jump to first difference** also
opens the relevant page.

Dates and times in lists, details and timelines follow your browser/system time
zone by default. An explicit Home Assistant profile choice for server time or
12/24-hour display takes precedence. Date display can follow the system locale;
Polish and English labels remain in the selected Home Assistant language. Time
zone offsets distinguish repeated times at daylight-saving changes. Elapsed
milliseconds and exported source timestamps keep their original meaning.

Active filter buttons show the current scope. Clear one to reset only that
criterion and return focus to its control.

## Screenshots

| Light | Dark |
|---|---|
| ![Trace steps named from the automation, light theme](docs/screenshots/card-steps-5.4-light-1280.png) | ![Trace steps named from the automation, dark theme](docs/screenshots/card-steps-5.4-dark-1280.png) |

*Harmless synthetic automations in a test Home Assistant instance. Steps use the
automation's aliases and readable descriptions instead of raw paths such as
`action/2/if`. Dark mode follows your Home Assistant theme. No household trace
is shown.*

![Comparison of two synthetic runs at 390 px](docs/screenshots/card-comparison-synthetic-5.3.png)

The 5.3 screenshot was captured in headless Chrome from the actual card at a 390 px viewport, using two archived synthetic Home Assistant trace details. No production traces were used.

*Two elapsed timelines keep recorded points aligned. The outlined first difference
and the point list use the same Analyzer comparison. Missing points remain gaps;
the expandable source and limits explain what can be concluded.*

## Installation

1. In HACS, search **Trace Viewer** in the **Dashboard** category.
2. Download it and reload Home Assistant in your browser.
3. Edit your dashboard and add the **Trace Viewer** card.

The repository `MacSiem/ha-trace-viewer` is listed in the HACS default
plugin catalogue. The visual card editor can select the opening tab, an
automation and the card size; leave automation empty to show all automations.

## Quick start

```yaml
type: custom:ha-trace-viewer
```

That's it — no options are required.

## Features

- **By Automation / All Traces views** with time-range, status and text filters.
- **Trace detail** — timeline of triggers / conditions / actions, raw JSON,
  config and related entities. Steps are named after their alias in the
  automation, or after the step type (for example "Action light.turn_on ·
  light.hall", "Delay 5 s"), in execution order.
- **Card sizes** — button, tile and compact cards that open the full viewer.
- **Multi-select + export** — review selected traces or automations as JSON or CSV,
  with explicit source limits and a preview of the exact file.
- **Local saving** — keep important traces in browser storage beyond HA's
  5-trace limit and across restarts.

## Exporting and sharing

Select traces or automations, open **Export**, then choose JSON or CSV.
Private fields are off by default. Files contain anonymous run/automation aliases,
confirmed outcomes, durations and a bounded summary of details already loaded in
this card. Export does not fetch `trace/get`; missing details remain explicit.
The report distinguishes partial results and describes its source limits.

**Include reviewed private fields** adds reviewed automation names, run IDs and
confirmed timestamps for this export only. Tokens, users, addresses, variables,
service arguments, raw configuration, error messages, entity identifiers and
source paths remain excluded in both modes. Review the exact preview before
saving. CSV quotes separators, quotes and line breaks and neutralizes formula-like
text. Browser-retained raw details remain available in the administrator detail
view; they are not copied into the reviewed export.

## FAQ

**Do I have to configure anything?**
No. Add the card and it discovers your automations by itself.

**Why do I only see a few traces per automation?**
Home Assistant stores the last 5 traces per automation by default. Raise
`trace.stored_traces` to keep more on the server. This card's browser history
is separate and includes only runs fetched while the card is in use.

**Where are saved traces kept?**
In your browser's localStorage — per browser, per device. Clearing browser
data removes them; use Export (JSON/CSV) for permanent copies.

**Does this send data anywhere?**
No. Everything runs locally in your browser against your Home Assistant
instance — no telemetry, no CDN assets.

## Changelog

See [CHANGELOG.md](CHANGELOG.md).

## Support

- [Buy Me a Coffee](https://buymeacoffee.com/macsiem)
- [PayPal](https://www.paypal.com/donate/?hosted_button_id=Y967H4PLRBN8W)

The optional in-card support link is shown only to administrators. Dismiss it in the card or set `show_support: false` in the card configuration.

## License

MIT, see [LICENSE](LICENSE).

## Privacy and data

Automation traces can include entity identifiers, service arguments and household activity. Saved browser data belongs to the current Home Assistant origin and is not a shared backup. Review exported files before sharing; keep raw traces private.

See [SECURITY.md](SECURITY.md) for safe vulnerability reporting and [NOTICE](NOTICE) for licensing notices.

Polish regional locales such as `pl-PL` use the Polish dictionary consistently. Ordinary language updates translate optional support labels while preserving the search draft, focus and text selection, without reloading trace history. Dismissed support stays hidden.
