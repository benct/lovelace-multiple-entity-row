# Changelog
All notable changes to this project will be documented in this file.

## Unreleased

**Fixed:**
- `hold_action: none` makes a long press on an entity do nothing again. 4.13.1 ran the tap action instead, so a long press toggled a switch (#471)
- Rows that are too wide for a narrow/mobile card wrap the unit below the value again. Home Assistant 2026.11 changed the space before the unit to a no-break space, so those rows went past the card edge (#403)

## 4.13.1

**Fixed:**
- Right-to-left languages (Hebrew, Arabic, Persian): the gaps between entities landed on the wrong side, so the last two entities touched, and `name: false` pushed the entities against the icon instead of the far edge
- `hide_if: true` / `hide_if: false` match a boolean attribute again. Since 4.10.0 a literal boolean was read as a template result, so `true` always hid and `false` never did
- A row `icon` template that is pending or renders empty shows the entity's own icon; it left the icon blank and logged an error on every update
- `0` and `false` count as values: `hide_if` with `below: 0`, `above: 0` or `value: 0`, `default: 0`, and a `display_precision` of 0 under a `unit` override (which showed the state's own decimals)
- `hold_action` / `double_tap_action` of `action: none` count as unset, as in Home Assistant's own rows: a tap no longer waits out the double-tap window, and a long press is a tap
- A missing entity with `name: false` showed "false" as its header
- An empty attribute with a `unit` override showed `0`
- A right-click or middle-click on an entity ran its tap action (on Windows), and so did a press that started elsewhere and was released over an entity. A press dragged off an entity now cancels, as a touch scroll does
- On Home Assistant before 2026.8, Enter or Space on an additional entity's toggle also ran the row's tap action
- A `secondary_info` whose `entity` doesn't exist showed the main entity's state under its name. It now shows the missing-entity marker, as additional entities do, or hides with `hide_unavailable`
- A timestamp `format` (`relative`, `datetime`, ...) on a state that isn't a time, such as `unknown` at startup, showed the raw value instead of Home Assistant's localized state
- A row whose config changed on a live element (cards that reuse rows) kept showing the old entities until one of them changed state
- Visual editor: the Custom CSS box deleted a line as soon as its value was cleared, and stripped comments and quotes, while you typed
- Visual editor: "Copy main as template" left out `color`, the hold and double-tap actions, `hide_if` and `default`
- Visual editor: a Custom format choice or a half-typed state-icon row stayed at its tab position when entities were deleted or moved, attaching to another entity
- A combined format with `invert` (e.g. `invert, precision1`) showed `-0.0` for a zero value
- A single numeric format with stray spaces (`format: " kilo "`) was ignored; it now applies like the trimmed one, as it already did inside a combined format

## 4.13.0

**Added:**
- `reserve_header: false` - header-less values (`name: false`, a main state without `state_header`) center vertically instead of keeping an empty header line to stay level with headered siblings (#459)

**Fixed:**
- Templates in the row's own `tap_action` / `hold_action` / `double_tap_action` (e.g. a templated `navigation_path`) were passed raw to Home Assistant when tapping the row's icon or name, so navigation went to the literal Jinja. Only the main state value and additional entities resolved them (#460)
- `hide_unavailable` with an `attribute` now also hides when the attribute is `null`, the way integrations report "not set" - it showed as Unknown (or blank with a timestamp `format`) instead of hiding (#452)

## 4.12.0

**Added:**
- Entity names resolve through Home Assistant's own naming on HA 2026.4+, matching the built-in rows as HA moves to names composed from registry context (entity, device, area, floor) - a rename of any of those now updates rows live. `name` also accepts the composed form as a list of parts (see README "Structured names"); plain strings and `name: false` are unchanged. Contributed by @bramkragten (#453)
- `color` and `state_color` maps color the value text of additional entities that show text rather than an icon - previously a silent no-op. Only an entity's own color applies, not `state`/`none` or the row's; the main state is unchanged and `styles` still wins (#431, #455, thanks @vkostakos)

**Fixed:**
- A hidden `secondary_info` (object form with `hide_unavailable` or `hide_if`) showed the main entity's state on HA 2026.8+ instead of hiding: HA's row now renders any `secondary_info` it's given against the main entity whenever the card supplies no secondary text. The card no longer passes its own `secondary_info` forms through to HA's row - only the generic keywords HA renders natively (#452). This also stops lovelace-canary from taking over templated secondary lines, so `disable_canary` is no longer needed alongside this card (#450)
- `secondary_info: last-changed` / `last-updated` showed "Invalid display format" on rows saved through HA's visual editor, which renames the row's `format` to `time_format` - a key HA's row also reads for that line. Only HA's timestamp values (`relative`, `datetime`, ...) reach it now, and HA's object form of `time_format` no longer breaks the row (#454)

**Changed:**
- The style rules the card injects into HA's row element (`name_gap`, the main icon paint) are placed above lit's render marker, so they survive the row's template swaps instead of being removed and re-injected - one less style recalc per entity blip. Thanks @dcapslock

## 4.11.1

**Fixed:**
- A templated string `secondary_info` is now handed to HA's row element as a plain string instead of a rendered template fragment. When anything else mutates the row's DOM (another plugin, a browser extension, a page translator), the old form made HA's renderer crash on every template update - each crash triggering HA's error reporter and burning CPU. The reported case was a conflict with lovelace-canary, which templates the same line; there, also add `disable_canary: true` to the row (#450)
- `name_gap` and the main icon paint survive an entity temporarily disappearing: HA's row element sweeps its shadow DOM when it swaps to the "entity not found" warning and back, which silently removed the card's injected style rules until a full reload

## 4.11.0

**Added:**
- `name_gap` - the spacing between the main icon and the row name, a CSS length or a number (px). HA hardcodes it at 16px inside its row element's shadow DOM, so it previously took card-mod's shadow-piercing `$`; unset rows are untouched. Contributed by @BlackZork (#401, #443)
- `state_color` accepts a map of state value → color, overriding `color` for matching states the way `state_icon` overrides `icon`. A match is painted like `icon_color`, active or not, so an entry for `off` works. Static, so it costs no template subscription; the boolean form keeps working as the deprecated alias (#444)
- `styles` values accept templates, on the row, additional entities and `secondary_info` - the way to color the displayed text by state. A pending declaration is dropped until its result lands; the rest apply (#439)

**Changed:**
- The main row's `icon_color` (and `state_color` map) no longer bleeds into additional entities' icons - it paints the main icon only, as documented. Sub-entity icons that relied on inheriting it need their own `icon_color` (#445)
- An additional entity without its own `color`/`state_color` now follows the row's, so `color: none` on the row restores the pre-4.9 look for the whole row. An explicit per-entity `color`, `state_color` or `icon_color` still wins (#441)

**Fixed:**
- `styles` on a `secondary_info` object had been silently ignored since 4.0.0 moved the secondary line into HA's row element; it applies again, as documented

## 4.10.2

**Fixed:**
- 4.10.1 made the inter-entity gap padding, which stacked with margins users set via `styles` and widened tuned rows into overflowing on narrow screens. Spacing is margin again (layout identical to 4.10.0); the gap stays clickable through a layout-neutral hit-area extension (#432)
- Toggles are now centered within their entity slot; HA's toggle host left-aligns in any slot wider than the switch (#436)

## 4.10.1

**Fixed:**
- The gap between entities showed the row's pointer cursor but ignored clicks - it is now part of the neighboring entity's tap target (#432)
- Rows no longer intermittently show "Configuration error: Custom element doesn't exist" on cold or slow loads under HA 2026.8. HA's new custom-element registry polyfill can replace `window.customElements` after this resource has registered; the card now detects the swap and re-registers, logging which detector caught it ([frontend#52960](https://github.com/home-assistant/frontend/issues/52960))
- Loading the resource twice (e.g. a HACS entry plus a leftover manual one) no longer throws mid-load - the first copy wins with a console warning, and the card picker lists the card once

## 4.10.0

**Added:**
- `vars` - named values usable in any template in the same scope, on the row and on additional entities, which inherit the row's and may shadow them. Values may themselves be templates, and a variable can build on one declared before it. Inlined into each template that uses them, so a field is still a single subscription (#422)
- Templates inside `tap_action`/`hold_action`/`double_tap_action`, at any depth - service data, `target`, `navigation_path`, `confirmation.text`. Results keep their native type, and are resolved when the action fires so a service call carries current values (#422)
- An additional entity no longer needs `entity`, `attribute` or `icon` - an entry with none of them (even `- {}`) shows the main entity's state, which is the only way to repeat it when the id isn't known in advance, as under `custom:auto-entities` (#340)
- `align` option - vertical alignment of the entity slots (`top`, `center` or `bottom`). The `styles` option can't do this: it reaches one entity's own div, which is a flex item, where `vertical-align` has no effect (#261)
- Timer entities show their remaining time instead of the raw `active`/`idle`/`paused` state - the localized state while idle, a counting `mm:ss` while running, and `mm:ss (Paused)` when paused, matching HA's own timer row. An explicit `attribute:` or `template:` still wins (#65, #299, #350)

**Changed:**
- `name: false` now removes the name entirely rather than blanking it, so the entities get its space. Rows that also set `secondary_info` keep the name area, since HA renders secondary info inside it (#341, #365)
- An entity id that doesn't resolve is now marked with a warning icon instead of silently disappearing from the row. `hide_unavailable: true` hides it as before, and `default:` still takes precedence (#364)

**Fixed:**
- Icons and toggles no longer reserve a header line when their name is hidden. The reserved line aligns text values with their headered siblings; a control has no baseline, so on rows mixing named values with icon-only entities it only added height (#425)

## 4.9.0

**Breaking:**
- Entity icons are now colored by state by default, matching Home Assistant's entities card since 2026.8. Set `color: none` on the row or entity to restore the previous look. Rows already using `state_color` or `icon_color` are unaffected (#416)

**Added:**
- `color` option on the row and on additional entities, following HA's icon color API: `state`, `none`, a theme color name (`red`, `deep-purple`, ...) or any CSS color. Templatable like `icon_color`. Works back to HA 2024.4; theme colors and `state` need 2026.8+ for the main row icon (#416)

**Fixed:**
- `name: ' '` now behaves exactly like `name: false`. 4.8.0 gave it a reserved header line, which kept blank-named entities level with each other but pushed an all-blank row's values below the row name (#421)

**Deprecated:**
- `state_color` - still accepted and mapped to `color` (`true` → `state`, `false` → `none`), and no longer offered in the visual editor

## 4.8.0

**Added:**
- Jinja templating, rendered server-side by Home Assistant and updated live as referenced entities change. Supported in `name`, `icon`, `icon_color`, `secondary_info` text, `hide_if` (string form or `hide_if.template`), and a new `template:` option that replaces the displayed value; each template gets an `entity` variable holding the owning entity id (#409, #35, #249, #278, #247, #254, #269, #270)
- Templated configs open directly in the code editor - the visual editor can't round-trip Jinja safely

**Fixed:**
- `unit:` overrides (including `unit: false`) ignored on state values of entities whose integration ships translated units, e.g. Analytics Insights - the card now formats overridden values itself, keeping locale formatting and the display-precision setting (#413)
- Custom `width`/`justify-content` styling of `.entities-row` had no effect since 4.7.0: HA wrapped the row in shrink-to-fit boxes because the #338 fix set `catchInteraction`, which pinned the row to its content width (#411)
- Clicking the name or header of a `toggle: true` entity did nothing since 4.7.0 - toggle entities were skipped when wiring gesture handling, leaving everything but the switch dead (#415)
- Entities using `name: ' '` sat a line higher than their siblings since 4.7.1: the blank header collapsed to zero height while the main state reserved its line, misaligning toggles and values (#418)

**Added:**
- `wrap` option - reflow entities onto multiple lines instead of overflowing the card on narrow screens (#411)

## 4.7.1

**Fixed:**
- Row could stay permanently blank when the first `hass` update arrived in a later render batch than the config - the likely cause of long-standing intermittent blank rows (#389, #400 diagnosis)
- Rows with `%` entities clipping on narrow/mobile screens instead of wrapping - regression from the 4.6.0 switch to HA-native formatting (#403)
- `unit:` overrides (including `unit: false`) were ignored when displaying an attribute - same regression family (#408)
- `format:` timestamp options (`time`, `datetime`, ...) were silently ignored on the `last-changed`/`last-updated` attributes (#221, #305)
- `default:` on a hidden/missing entity now resolves its header like a visible entity (friendly-name fallback) instead of requiring an explicit `name:` (#302)
- `confirmation:` on `tap_action` now gates `toggle: true` toggles instead of being bypassed (#265)
- A `name: false` entity (and the header-less main state) now aligns its value with headered siblings instead of floating centered (#281)

## 4.7.0

**Breaking:**
- Minimum Home Assistant version is now **2024.4** (declared in `hacs.json`). The pre-2023.9 state/attribute formatting fallback chain was removed - the row now always delegates to `hass.formatEntityState`/`hass.formatEntityAttributeValue`, matching HA's own display formatting.

**Added:**
- Visual config editor - tabbed main/additional entities with add/reorder/copy/paste/delete, secondary info modes, state-based icons, per-entity custom CSS, and action selectors (#395)
- `hold_action` and `double_tap_action` on additional entities; all actions resolve against the entity actually tapped (#338, #202, #188, #251)
- Combinable numeric formats: comma-separated pipelines like `format: invert, precision3`, with a Custom… entry in the editor (#385)
- `hide_if.entity` / `hide_if.attribute` - evaluate hide criteria against another entity's state or attribute (#280, thanks @akomelj)
- `icon_color` - any CSS color for entity icons (#325)
- `state_icon` - map of state value to icon override (#197)
- `show_state_first` - render the main state before the additional entities (#384)
- `percent` format (#323) and `upper`/`lower`/`capitalize`/`title` string formats (#367)
- `--multiple-entity-row-header-color` theme variable (#317, thanks @ildar170975)

**Changed:**
- Actions dispatch through HA core via the `hass-action` event: native confirmation dialogs and lock/cover security restrictions now apply; the unmaintained `custom-card-helpers` dependency is removed
- A long-press without a `hold_action` acts as a plain tap, matching HA's native rows (previously opened more-info)
- Sub-entity taps no longer also fire the main row's action
- Top-level `hide_if` / `hide_unavailable` now hide the main state value (previously silently ignored) (#227)
- Internal: incremental TypeScript migration begun; new code is TypeScript

**Fixed:**
- Uncaught `RangeError` when typing an incomplete `precision`/`kilo`/`mega`/`milli` format in the config editor (#387)

Several features adapted from the [duczz/ha-multiple-entity-row](https://github.com/duczz/ha-multiple-entity-row) fork - thanks @duczz.

## 4.6.1

**Fixed:**
- HA 2026.7+'s entities-card row editor silently renames a row's `format` key to `time_format` on save, breaking `format:` for the main entity - `multiple-entity-row` now falls back to `time_format` when `format` isn't set (#386)

**Changed:**
- Internal: console banner now includes a build timestamp and short git commit SHA, to make it easier to tell a stale cached bundle apart from a fresh one when debugging

## 4.6.0

**Added:**
- `mega<0-9>` and `milli<0-9>` number formats, and `kilo<0-9>` for an explicit decimal precision override (`kilo` alone is unchanged) (#304)

**Fixed:**
- `name` override not applying on the main row on HA 2026.2+ until an unrelated entity update forced a re-render (#370, #371)
- `format: duration`/`duration-m`/`duration-h` showing the literal string "null" for a zero-second value (#240)
- Numeric formats (brightness, precision, kilo, invert, position, celsius/fahrenheit conversion) showing the literal string "undefined" for a missing attribute (#225)
- `invert`/`position` formats losing decimal precision compared to the unformatted value (#304)
- Decimal/currency/precision formatting now delegates to Home Assistant's own official formatting functions when available (HA 2023.9+), fixing a cluster of long-standing formatting bugs (#333, #308, #286, #220, #375, #363, #357, #320)
- Console spammed with errors for monetary sensors using a non-currency unit like "c/kWh" (#324)
- Missing-attribute display showing "undefined" on older HA versions without the official formatting functions

**Changed:**
- Internal: added a real test suite (100+ tests), CI, and automated release tooling - the built JS file is no longer manually committed per release
- Internal: bumped `lit` (2->3) and `custom-card-helpers` (1.8->2.0), bundled into the built file, no action needed
- Internal: fixed 57 known vulnerabilities (4 critical) in the dev/build toolchain

## 4.5.1

**Fixed:**
- Incorrect state icons for HA 2024.2+ (#330, #331)

## 4.5.0

**Added:**
- Support default value for missing/hidden entity (#241)
- Fahrenheit to celsius and celsius to fahrenheit formatter (#243)
- Formatting option for duration as hours `duration-h` (#263)
- Support state object attributes as formatting values (#267)

**Changed:**
- Support new translation_key for entity states (#289, #290, #293)

**Fixed:**
- Rendering of secondary info with last-changed/updated attributes (#222)

## 4.4.1

**Fixed:**
- Incorrect usage of timestamp formats array (#219)
- Missing number formatting on `position` and `invert` options (#220)

## 4.4.0

**Added:**
- Support `last-changed` and `last-updated` states on additional entities (#101)
- Support hiding entities based on specific value(s) or criteria (#218)
- Formatting options `position`, `invert`, `kilo` and `duration-m` (#135, #151, #174)

**Changed:**
- Replace outdated functionality from `custom-cards` with updated equivalents

**Fixed:**
- Date/time inputs not respecting selected time format (#189)

## 4.3.2

**Fixed:**
- Incorrect triggering of `more-info` dialog on mobile devices (#217)

## 4.3.1

**Fixed:**
- Use correct locale field on entity value formatting (#212)

## 4.3.0

**Added:**
- Support hiding main entity name with `name: false` (#131, #134, #179)
- Locale-aware number formatting of all entity values (#149, #162, #208, #212)

**Changed:**
- Bundle `Lit` in card rather than importing from HA (#192)
- Simplify and improve handling of entity state display

**Fixed:**
- Incorrect triggering of `more-info` dialog when clicking additional entities (#216, #217)

## 4.2.0

**Added:**
- Support `fire-dom-event` custom action (#173)
- Support haptic feedback configuration on actions (#164)
- Support custom entity on `more-info` action (#161)

**Changed:**
- Use localization on `attribute` values (#178)
- Render disabled toggles on unavailable state (#160)
- Improve state display of `input_dateime` entities (#140)

**Fixed:**
- Incorrect rendering of `unit` when `false` (#145)

## 4.1.1

**Fixed:**
- Incorrect handling of datetime string values (#142)

## 4.1.0

**Added:**
- Handle non-numeric values when using `format` option (#127)
- Support `brightness` as a formatting option (#128)
- Support `hide_unavailable` option on secondary info objects (#136)

## 4.0.0

This release includes a major refactoring of the codebase, but should not contain any (significant) breaking changes.
Please report any bugs or issues [here](https://github.com/benct/lovelace-multiple-entity-row/issues).

**Added:**
- Support showing `attribute` instead of state on main entity (#124)
- Support all standard HA `secondary_info` options (#113, #123)
- Support standard `image` option for entity row (#114)
- Support `hold_action` and `double_tap_action` (on entity row only) (#50)
- Prevent unnecessary re-rendering with `shouldUpdate` function (#125)
- Option `hide_unavailable` now also supports attributes (#119)
- Several external packages and tools to improve developer experience

**Changed:**
- Major refactoring and improvements of entire codebase
- Use `hui-generic-entity-row` to handle generic parts of row
- Move CSS and utility functions to separate files
- Replace some utility methods with equivalents from `custom-card-helpers`
- Simplify most configuration handling

**Removed:**
- Custom styles option on secondary info

## 3.5.1

**Fixed:**
- Unit not being rendered when `format` option is set (#117)

## 3.5.0

**Added:**
- Support custom styling on state and entity objects (#111, #112)
- Format option `precision<0-9>` for value decimal precision (#110)
- Option `hide_unavailable` to hide entity if unavailable (#77)

**Fixed:**
- Secondary info name not being rendered when `format` option is set (#60)
- Call correct service when toggling `lock` or `cover` entity (#32)

## 3.4.0

**Added:**
- Format option `duration` for displaying value in seconds as `hh:mm:ss` (#89)
- Display `hui-warning` element when main entity is not available

**Changed:**
- Row tap action now affects entire row, not only state value (#107)
- Simplify and improve tap action handling
- Remove deprecated handling of zwave state values

## 3.3.0

**Added:**
- Support `navigate`action with `navigate_path` on tap actions (#66, #82)
- Support for showing entities in a `column` instead of the default row (#98)
- Print version information to browser console window (#78)

**Changed:**
- Improved alignment on state element by removing min-width (#64)
- Tap action mode `url` now behaves similarly as other HA cards (#66)

## 3.2.1

**Fixed:**
- Compatibility issues with HA `0.116` (#103, #104)

## 3.2.0

**Fixed:**
- State display for entities with `device_class` (#74)
- Default HA icon when state attribute icon is undefined (#71)

## 3.1.1

**Fixed:**
- Remove unsupported optional chaining operator (#54, #56, #57)

## 3.1.0

**Changed:**
- Display name/header above additional entity icons (#41)

**Added:**
- Support `state_color` config on additional entity icons (#45)
- Haptic feedback on `call-service` and `toggle` actions (#44)
- Support entity override on `more-info` action (#46)
- Support `confirmation` dialog config on `tap_action` (#42)
- Support `url` action config on `tap_action` (#49)
- Support `none` action config on `tap_action` (#53)
- Support any string value as `secondary_info` (#51)
- Support `format` config for date/time values (#43, #47)

## 3.0.0

Several main configuration options have been changed to better match the default Lovelace cards, as listed below.
See [README](README.md) for more info and examples on all possible breaking configuration changes.

**Changed:**
- Convert additional entity config to `entities` list instead of named objects (#28)
- Merge `info` into `secondary_info` for simpler configuration
- Rename `hide_state` to `show_state` with default `true`
- Rename `name_state` to `state_header`
- Move service call configuration to `tap_action` (#31)

**Added:**
- Support custom `tap_action` for main entity (#31)
- Support for `more_info`, `toggle` and `call_service` actions under `tap_action` (#32)
- Additional entity icons change color based on entity state (#25)

## 2.3.0

**Added:**
- Support `state_color` config introduced in HA v0.105 (#36)

**Fixed:**
- Minor incorrect code syntax

## 2.2.1

**Fixed:**
- Info name showing as `null` when disabled (#27)

## 2.2.0

**Changed:**
- More refactoring and cleanup of code
- Make `entity` optional on additional entity objects (#23)

## 2.1.0

**Added:**
- Support for calling services on entity click (#6)

**Fixed:**
- Issue where LitElement has already been declared (#21)

## 2.0.0

**Changed:**
- Major refactoring and cleanup of code
- Use LitElement instead of Polymer.Element

**Added:**
- Support for HA Cast [https://cast.home-assistant.io](https://cast.home-assistant.io) (#20)
- Support for displaying icons for additional entities (#19)

**Fixed:**
- Incorrect toggle state on climate entities (#18)

## 1.4.1

**Added:**
- Default row click-handler, after it was [removed](https://github.com/home-assistant/home-assistant-polymer/pull/4023) in HA v0.101 (#16)

## 1.4.0

**Changed:**
- Refactor and improve code

**Added:**
- Toggle-support for additional entities (#15)

## 1.3.0

**Added:**
- Support for an optional tertiary object (#15)
- Optional name/header above the main entity state (#15)

**Fixed:**
- Attribute showing as unavailable when falsy (#13)

## 1.2.4

**Fixed:**
- Incorrect toggle state when unavailable (#8)

## 1.2.3

**Fixed:**
- Not possible to hide entity unit value (#7)

## 1.2.2

**Fixed:**
- Entity state values not updating correctly (#4)

## 1.2.1

**Fixed:**
- Missing entity state values (#3)

## 1.2.0

**Changed:**
- Refactor and improve code

**Added:**
- Support for custom entity/attribute as secondary_info
- Card as default plugin in [HACS](https://github.com/custom-components/hacs)

## 1.1.0

**Added:**
- More-info dialog on click on additional entities
- Support for custom_updater component

**Fixed:**
- Badge link in README

## 1.0.0

- **Initial release**
