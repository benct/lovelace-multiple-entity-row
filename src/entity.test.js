import { describe, expect, it, vi } from 'vitest';
import {
    checkEntity,
    computeEntity,
    entityName,
    entityStateDisplay,
    entityStyles,
    iconColorCss,
    stateIcon,
    nameGapCss,
} from './entity';
import { NumberFormat } from './lib/constants';

// The official formatters are always present on HA 2024.4+ (the declared minimum).
const hass = {
    localize: vi.fn((key) => `localized:${key}`),
    locale: { number_format: NumberFormat.comma_decimal, language: 'en-US' },
    entities: {},
    formatEntityState: vi.fn((stateObj) => `official-state:${stateObj.state}`),
    formatEntityAttributeValue: vi.fn((stateObj, attribute) => `official-attr:${attribute}`),
};

describe('checkEntity', () => {
    it('accepts a non-blank entity id string', () => {
        expect(() => checkEntity('sensor.foo')).not.toThrow();
    });

    it('accepts an object with entity, attribute or icon set', () => {
        expect(() => checkEntity({ entity: 'sensor.foo' })).not.toThrow();
        expect(() => checkEntity({ attribute: 'battery_level' })).not.toThrow();
        expect(() => checkEntity({ icon: 'mdi:battery' })).not.toThrow();
    });

    it('throws for a blank entity id string', () => {
        expect(() => checkEntity('')).toThrow(/must not be blank/);
    });

    // See https://github.com/benct/lovelace-multiple-entity-row/issues/340 - an entry without
    // `entity` falls back to the row's main entity, so an empty or name-only object is a valid
    // way to repeat the main state rather than a config error.
    it('accepts an object with no entity, attribute or icon', () => {
        expect(() => checkEntity({})).not.toThrow();
        expect(() => checkEntity({ name: 'Foo' })).not.toThrow();
    });

    it('throws for any other config shape', () => {
        expect(() => checkEntity(42)).toThrow(/valid entity ID string or entity object/);
    });
});

describe('computeEntity', () => {
    it('strips the domain from an entity id', () => {
        expect(computeEntity('sensor.living_room_temperature')).toBe('living_room_temperature');
    });
});

describe('entityName', () => {
    // A hass without formatEntityName, i.e. anything before HA 2026.4.
    const legacyHass = {};

    it('returns null when name is explicitly false', () => {
        expect(entityName(legacyHass, {}, { name: false })).toBeNull();
    });

    it('prefers the configured name', () => {
        expect(entityName(legacyHass, {}, { name: 'Custom Name' })).toBe('Custom Name');
    });

    it('falls back to friendly_name, then the computed entity id', () => {
        const stateObj = { entity_id: 'sensor.temp', attributes: { friendly_name: 'Temperature' } };
        expect(entityName(legacyHass, stateObj, { entity: 'sensor.temp' })).toBe('Temperature');

        const stateObjNoFriendly = { entity_id: 'sensor.temp', attributes: {} };
        expect(entityName(legacyHass, stateObjNoFriendly, { entity: 'sensor.temp' })).toBe('temp');
    });

    it('returns null when there is no entity and no name', () => {
        expect(entityName(legacyHass, {}, {})).toBeNull();
    });

    describe('on Home Assistant 2026.4 and later', () => {
        const modernHass = {
            config: { version: '2026.4.0' },
            formatEntityName: (stateObj, name) =>
                name === undefined ? 'Composed name' : `[${name.map((n) => n.type).join('+')}]`,
        };

        it('uses the name composed from the registry context', () => {
            const stateObj = { entity_id: 'sensor.temp', attributes: { friendly_name: 'Temperature' } };
            expect(entityName(modernHass, stateObj, { entity: 'sensor.temp' })).toBe('Composed name');
        });

        it('resolves a structured name', () => {
            const stateObj = { entity_id: 'sensor.temp', attributes: { friendly_name: 'Temperature' } };
            const config = { entity: 'sensor.temp', name: [{ type: 'area' }, { type: 'entity' }] };
            expect(entityName(modernHass, stateObj, config)).toBe('[area+entity]');
        });

        // formatEntityName returns any string verbatim, so an empty name has to
        // reach it as undefined or the row renders blank (see #453).
        it("treats name: '' as no name configured", () => {
            const stateObj = { entity_id: 'sensor.temp', attributes: { friendly_name: 'Temperature' } };
            expect(entityName(modernHass, stateObj, { entity: 'sensor.temp', name: '' })).toBe('Composed name');
        });

        it('falls back to friendly_name when the version is reported but the helper is missing', () => {
            const stateObj = { entity_id: 'sensor.temp', attributes: { friendly_name: 'Temperature' } };
            expect(entityName({ config: { version: '2026.4.0' } }, stateObj, { entity: 'sensor.temp' })).toBe(
                'Temperature'
            );
        });
    });
});

const stateObjHpa = { state: '1013.2', attributes: { unit_of_measurement: 'hPa' } };

describe('entityStateDisplay', () => {
    // See https://github.com/benct/lovelace-multiple-entity-row/issues/335 -
    // brightness format converts 0-255 to a 0-100 percentage.
    it('applies the brightness format', () => {
        const stateObj = { state: 'on', attributes: { brightness: 127.5 } };
        expect(entityStateDisplay(hass, stateObj, { attribute: 'brightness', format: 'brightness' })).toBe('50 %');
    });

    it('applies the duration format', () => {
        const stateObj = { state: '90', attributes: {} };
        expect(entityStateDisplay(hass, stateObj, { format: 'duration' })).toBe('1:30');
    });

    // See https://github.com/benct/lovelace-multiple-entity-row/issues/323
    it('applies the percent format', () => {
        const stateObj = { state: '0.253', attributes: {} };
        expect(entityStateDisplay(hass, stateObj, { format: 'percent' })).toBe('25.3 %');
    });

    // See https://github.com/benct/lovelace-multiple-entity-row/issues/367
    it('applies the string-transform formats', () => {
        const stateObj = { state: 'partly cloudy', attributes: {} };
        expect(entityStateDisplay(hass, stateObj, { format: 'upper' })).toBe('PARTLY CLOUDY');
        expect(entityStateDisplay(hass, stateObj, { format: 'lower' })).toBe('partly cloudy');
        expect(entityStateDisplay(hass, stateObj, { format: 'capitalize' })).toBe('Partly cloudy');
        expect(entityStateDisplay(hass, stateObj, { format: 'title' })).toBe('Partly Cloudy');
    });

    it('title-cases words starting with non-ASCII letters', () => {
        const stateObj = { state: 'über den berg', attributes: {} };
        expect(entityStateDisplay(hass, stateObj, { format: 'title' })).toBe('Über Den Berg');
    });

    it('renders a missing attribute as empty for a string transform, not "undefined"', () => {
        const stateObj = { state: 'on', attributes: {} };
        expect(entityStateDisplay(hass, stateObj, { attribute: 'missing', format: 'upper' })).toBe('');
    });

    // See https://github.com/benct/lovelace-multiple-entity-row/issues/240 -
    // a zero duration must render as '0', not the literal string "null"
    // (secondsToDuration returns null for zero seconds by design).
    it('renders a zero duration as 0, not "null"', () => {
        const stateObj = { state: '0', attributes: {} };
        expect(entityStateDisplay(hass, stateObj, { format: 'duration' })).toBe('0');
        expect(entityStateDisplay(hass, stateObj, { format: 'duration-m' })).toBe('0');
        expect(entityStateDisplay(hass, stateObj, { format: 'duration-h' })).toBe('0');
    });

    it('applies the precision format with the requested digit count', () => {
        const stateObj = { state: '3.14159', attributes: {} };
        expect(entityStateDisplay(hass, stateObj, { format: 'precision2' })).toBe('3.14');
    });

    // A bare "precision" with no trailing digit (e.g. typed incrementally in a config editor
    // before the digit is added) must not crash with an uncaught RangeError, regardless of
    // whether the official formatter is available (see the officialHass block below for the
    // precise fallback-value assertion).
    it('does not throw for a bare "precision" format with no digit', () => {
        const stateObj = { entity_id: 'sensor.temp', state: '3.14159', attributes: {} };
        expect(() => entityStateDisplay(hass, stateObj, { format: 'precision' })).not.toThrow();
    });

    it('applies the invert format', () => {
        const stateObj = { state: '5', attributes: {} };
        expect(entityStateDisplay(hass, stateObj, { format: 'invert' })).toBe('-5');
    });

    it('applies the position format', () => {
        const stateObj = { state: '30', attributes: {} };
        expect(entityStateDisplay(hass, stateObj, { format: 'position' })).toBe('70');
    });

    // See https://github.com/benct/lovelace-multiple-entity-row/issues/304 -
    // invert/position do arithmetic on the value before formatting, which coerces a string state
    // to a number and loses formatNumber's "preserve the source string's decimal digits" handling.
    // The formatted result must keep the same precision as the unformatted source value.
    it('preserves source precision for the invert format', () => {
        const stateObj = { state: '1.2345', attributes: {} };
        expect(entityStateDisplay(hass, stateObj, { format: 'invert' })).toBe('-1.2345');
    });

    it('preserves source precision for the position format', () => {
        const stateObj = { state: '30.5', attributes: {} };
        expect(entityStateDisplay(hass, stateObj, { format: 'position' })).toBe('69.5');
    });

    it('applies the kilo format with the default 2-decimal cap', () => {
        const stateObj = { state: '1500.256', attributes: {} };
        expect(entityStateDisplay(hass, stateObj, { format: 'kilo' })).toBe('1.5');
    });

    it('applies the mega format with the default 2-decimal cap', () => {
        const stateObj = { state: '2500000', attributes: {} };
        expect(entityStateDisplay(hass, stateObj, { format: 'mega' })).toBe('2.5');
    });

    it('applies the milli format with the default 2-decimal cap', () => {
        const stateObj = { state: '0.2', attributes: {} };
        expect(entityStateDisplay(hass, stateObj, { format: 'milli' })).toBe('200');
    });

    // See https://github.com/benct/lovelace-multiple-entity-row/issues/304 -
    // kilo<0-9>/mega<0-9>/milli<0-9> let the user request an explicit precision instead of the
    // default 2-decimal cap. Also covers a regression in an earlier draft of this feature, which
    // parsed the trailing digit with radix 5 instead of 10 - silently breaking digits 5-9.
    it('applies kilo/mega/milli with an explicit requested precision, including digits 5-9', () => {
        const stateObj = { state: '1500.256789', attributes: {} };
        expect(entityStateDisplay(hass, stateObj, { format: 'kilo3' })).toBe('1.500');
        expect(entityStateDisplay(hass, stateObj, { format: 'kilo7' })).toBe('1.5002568');
        expect(entityStateDisplay(hass, stateObj, { format: 'mega9' })).toBe('0.001500257');
        expect(entityStateDisplay(hass, stateObj, { format: 'milli0' })).toBe('1,500,257');
    });

    // Same class of crash as the bare "precision" case above - an invalid or missing digit
    // suffix (e.g. mid-typed in a config editor) must fall back to the default, not crash.
    it('does not throw for kilo/mega/milli with an invalid digit suffix', () => {
        const stateObj = { entity_id: 'sensor.temp', state: '1500.256789', attributes: {} };
        expect(() => entityStateDisplay(hass, stateObj, { format: 'kiloX' })).not.toThrow();
        expect(() => entityStateDisplay(hass, stateObj, { format: 'megaX' })).not.toThrow();
        expect(() => entityStateDisplay(hass, stateObj, { format: 'milliX' })).not.toThrow();
    });

    it('leaves non-numeric values untouched when a format is configured', () => {
        const stateObj = { state: 'not-a-number', attributes: {} };
        expect(entityStateDisplay(hass, stateObj, { format: 'precision2' })).toBe('not-a-number');
    });

    // See https://github.com/benct/lovelace-multiple-entity-row/issues/385 - numeric formats
    // compose comma-separated, threading the raw number and formatting once at the end.
    describe('format pipelines', () => {
        // -value turns 0 into -0, which Intl formats with its sign.
        it('inverts 0 to 0, not -0', () => {
            const stateObj = { state: '0', attributes: {} };
            expect(entityStateDisplay(hass, stateObj, { format: 'invert, precision1' })).toBe('0.0');
            expect(entityStateDisplay(hass, stateObj, { format: 'invert' })).toBe('0');
        });

        it('combines invert with an explicit precision', () => {
            const stateObj = { state: '18.123456', attributes: {} };
            expect(entityStateDisplay(hass, stateObj, { format: 'invert, precision3' })).toBe('-18.123');
        });

        it('combines kilo with an explicit precision', () => {
            const stateObj = { state: '1234.5', attributes: {} };
            expect(entityStateDisplay(hass, stateObj, { format: 'kilo, precision1' })).toBe('1.2');
        });

        it('applies an explicit precision regardless of segment order', () => {
            const stateObj = { state: '1234.5', attributes: {} };
            expect(entityStateDisplay(hass, stateObj, { format: 'precision1, kilo' })).toBe('1.2');
        });

        it('uses the digit-suffix form inside a pipeline', () => {
            const stateObj = { state: '1500', attributes: {} };
            expect(entityStateDisplay(hass, stateObj, { format: 'invert, kilo3' })).toBe('-1.500');
        });

        it('applies the last bare segment default without an explicit precision', () => {
            const stateObj = { state: '1234.5678', attributes: {} };
            // bare kilo's 2-decimal cap applies, as if kilo were used alone
            expect(entityStateDisplay(hass, stateObj, { format: 'invert, kilo' })).toBe('-1.23');
        });

        it('preserves source decimals for sign-only pipelines', () => {
            const stateObj = { state: '5.60', attributes: {} };
            expect(entityStateDisplay(hass, stateObj, { format: 'invert, position' })).toBe('105.60');
        });

        it('falls through when a segment is not a numeric transform', () => {
            const stateObj = { state: '90', attributes: {} };
            // duration cannot compose - the whole string is passed through untouched
            expect(entityStateDisplay(hass, stateObj, { format: 'duration, precision1' })).toBe('90');
        });

        it('does not crash on a mid-typed pipeline segment', () => {
            const stateObj = { state: '18.5', attributes: {} };
            expect(() => entityStateDisplay(hass, stateObj, { format: 'invert, precision' })).not.toThrow();
        });

        it('leaves non-numeric values untouched in a pipeline', () => {
            const stateObj = { state: 'on', attributes: {} };
            expect(entityStateDisplay(hass, stateObj, { format: 'invert, precision2' })).toBe('on');
        });
    });

    // See https://github.com/benct/lovelace-multiple-entity-row/issues/225 -
    // a missing attribute (e.g. brightness/color_temp on a light that's off) must render as a
    // sensible zero value, not the literal string "undefined".
    it('treats a missing attribute as 0 for a numeric format, instead of "undefined"', () => {
        const stateObj = { state: 'off', attributes: {} };
        expect(entityStateDisplay(hass, stateObj, { attribute: 'brightness', format: 'brightness' })).toBe('0 %');
        expect(entityStateDisplay(hass, stateObj, { attribute: 'color_temp', format: 'precision0' })).toBe('0');
    });

    // See https://developers.home-assistant.io/docs/frontend/data#entity-state-formatting -
    // HA 2023.9+ exposes hass.formatEntityState/formatEntityAttributeValue, which apply the user's
    // own locale/precision preferences. Prefer these over our own reimplementation when present.
    // See https://github.com/benct/lovelace-multiple-entity-row/issues/403 - HA formats percent
    // as one unbreakable token ('87.0%'), which clips dense rows on narrow screens instead of
    // wrapping. A zero-width space before the % restores the break point invisibly.
    it('inserts a zero-width break before a formatter-attached percent sign', () => {
        const pctHass = { ...hass, formatEntityState: vi.fn(() => '87.0%') };
        const stateObj = { state: '87.0', attributes: { unit_of_measurement: '%' } };
        expect(entityStateDisplay(pctHass, stateObj, {})).toBe('87.0\u200b%');
    });

    // HA 2026.11 changed the value/unit separator to a no-break space, which made every
    // value unbreakable again (#403).
    it('replaces the no-break space before a unit with a breakable space', () => {
        const format = (text) => entityStateDisplay({ ...hass, formatEntityState: vi.fn(() => text) }, stateObjHpa, {});
        expect(format('1013.2\u00a0hPa')).toBe('1013.2 hPa');
        expect(format('-4,5\u00a0°C')).toBe('-4,5 °C');
        // Locales that put a space before % (de, fr, ...).
        expect(format('87,0\u00a0%')).toBe('87,0 %');
    });

    it('keeps a no-break thousands separator inside the number', () => {
        const format = (text) => entityStateDisplay({ ...hass, formatEntityState: vi.fn(() => text) }, stateObjHpa, {});
        expect(format('1\u00a0013,25\u00a0hPa')).toBe('1\u00a0013,25 hPa');
        expect(format('1\u202f013,25\u00a0hPa')).toBe('1\u202f013,25 hPa');
        expect(format('1\u00a0013')).toBe('1\u00a0013');
    });

    it('replaces the no-break space in a formatted attribute value', () => {
        const attrHass = { ...hass, formatEntityAttributeValue: vi.fn(() => '22.5\u00a0°C') };
        const stateObj = { state: 'heat', attributes: { current_temperature: 22.5 } };
        expect(entityStateDisplay(attrHass, stateObj, { attribute: 'current_temperature' })).toBe('22.5 °C');
    });

    it('leaves spaced units without a zero-width space', () => {
        const unitHass = { ...hass, formatEntityState: vi.fn(() => '1013.2 hPa') };
        const stateObj = { state: '1013.2', attributes: { unit_of_measurement: 'hPa' } };
        expect(entityStateDisplay(unitHass, stateObj, {})).toBe('1013.2 hPa');
    });

    // See https://github.com/benct/lovelace-multiple-entity-row/issues/408 - the attribute
    // formatter ignores entity-level unit_of_measurement, so explicit unit overrides must be
    // formatted by the card itself.
    describe('attribute unit overrides', () => {
        const stateObj = { state: 'heat', attributes: { current_temperature: 22.5 } };

        it('suppresses the unit with unit: false', () => {
            expect(entityStateDisplay(hass, stateObj, { attribute: 'current_temperature', unit: false })).toBe('22.5');
        });

        it('applies a custom unit string', () => {
            expect(entityStateDisplay(hass, stateObj, { attribute: 'current_temperature', unit: 'K' })).toBe('22.5 K');
        });

        it('renders an empty attribute as empty, not 0', () => {
            const emptyObj = { state: 'on', attributes: { label: '' } };
            expect(entityStateDisplay(hass, emptyObj, { attribute: 'label', unit: 'K' }).trim()).toBe('K');
        });

        it('still delegates to the attribute formatter without a unit override', () => {
            expect(entityStateDisplay(hass, stateObj, { attribute: 'current_temperature' })).toBe(
                'official-attr:current_temperature'
            );
        });
    });

    // See https://github.com/benct/lovelace-multiple-entity-row/issues/413 - formatEntityState
    // prefers an integration's translated unit (entity registry translation_key) over the
    // unit_of_measurement injected into the cloned state object, so explicit unit overrides on
    // the state value must be formatted by the card itself too. The mock reproduces the
    // translated-unit behavior: it appends the integration unit regardless of the passed
    // attributes.
    describe('state unit overrides', () => {
        const translatedHass = {
            ...hass,
            entities: {},
            formatEntityState: vi.fn((stateObj) => `${stateObj.state} active installations`),
        };
        const stateObj = {
            entity_id: 'sensor.analytics',
            state: '4',
            attributes: { unit_of_measurement: 'active installations', state_class: 'total' },
        };

        it('applies a custom unit string despite a translated unit', () => {
            expect(entityStateDisplay(translatedHass, stateObj, { unit: 'installs' })).toBe('4 installs');
        });

        it('suppresses a translated unit with unit: false', () => {
            expect(entityStateDisplay(translatedHass, stateObj, { unit: false })).toBe('4');
        });

        it('honors the registry display_precision setting', () => {
            const precisionHass = {
                ...translatedHass,
                entities: { 'sensor.analytics': { display_precision: 2 } },
            };
            expect(entityStateDisplay(precisionHass, stateObj, { unit: 'installs' })).toBe('4.00 installs');
        });

        it('honors a display_precision of 0', () => {
            const precisionHass = { ...translatedHass, entities: { 'sensor.analytics': { display_precision: 0 } } };
            const decimalStateObj = { ...stateObj, state: '21.56' };
            expect(entityStateDisplay(precisionHass, decimalStateObj, { unit: 'installs' })).toBe('22 installs');
        });

        it('preserves source decimals when no display_precision is set', () => {
            const decimalStateObj = { ...stateObj, state: '4.567' };
            expect(entityStateDisplay(translatedHass, decimalStateObj, { unit: 'installs' })).toBe('4.567 installs');
        });

        it('delegates non-numeric values for state translation, then appends the unit', () => {
            const textStateObj = { entity_id: 'sensor.mode', state: 'active', attributes: {} };
            const textHass = { ...hass, formatEntityState: vi.fn(() => 'localized-active') };
            expect(entityStateDisplay(textHass, textStateObj, { unit: 'mode' })).toBe('localized-active mode');
        });

        it('still delegates to formatEntityState without a unit override', () => {
            expect(entityStateDisplay(translatedHass, stateObj, {})).toBe('4 active installations');
        });
    });

    describe('official formatter delegation', () => {
        const officialHass = hass;

        it('delegates unavailable-state localization to formatEntityState', () => {
            const stateObj = { state: 'unavailable', attributes: {} };
            expect(entityStateDisplay(officialHass, stateObj, {})).toBe('official-state:unavailable');
        });

        it('delegates attribute display to formatEntityAttributeValue', () => {
            const stateObj = { state: 'on', attributes: { battery_level: 42 } };
            expect(entityStateDisplay(officialHass, stateObj, { attribute: 'battery_level' })).toBe(
                'official-attr:battery_level'
            );
        });

        it('delegates main state display to formatEntityState', () => {
            const stateObj = { entity_id: 'sensor.temp', state: '21', attributes: {} };
            expect(entityStateDisplay(officialHass, stateObj, {})).toBe('official-state:21');
        });

        // See #387 - a bare "precision" (no default of its own) or an invalid digit suffix
        // (e.g. mid-typed in a config editor) is treated as no format configured for this
        // render, falling through to the official per-entity formatter rather than crashing or
        // guessing at a fallback precision of our own.
        it('falls through to the official formatter for an incomplete digit-suffix format', () => {
            const stateObj = { entity_id: 'sensor.temp', state: '21', attributes: {} };
            expect(entityStateDisplay(officialHass, stateObj, { format: 'precision' })).toBe('official-state:21');
            expect(entityStateDisplay(officialHass, stateObj, { format: 'kiloX' })).toBe('official-state:21');
        });

        it('still applies a custom format instead of the official formatters', () => {
            const stateObj = { state: '90', attributes: {} };
            expect(entityStateDisplay(officialHass, stateObj, { format: 'duration' })).toBe('1:30');
        });
    });
});

describe('entityStyles', () => {
    it('joins style entries into a css declaration string', () => {
        expect(entityStyles({ styles: { color: 'red', 'font-weight': 'bold' } })).toBe('color: red;font-weight: bold;');
    });

    it('returns an empty string when there are no styles', () => {
        expect(entityStyles({})).toBe('');
        expect(entityStyles(undefined)).toBe('');
    });

    // A pending styles template resolves to '' - the declaration is dropped, not emitted empty.
    it('skips declarations with an empty value', () => {
        expect(entityStyles({ styles: { color: '', 'font-weight': 'bold', width: null } })).toBe('font-weight: bold;');
    });
});

// The editor's name_gap field is a text selector, so numeric strings must behave like numbers,
// and anything that is not a usable CSS length must be treated as unset - a defined-but-invalid
// variable suppresses the injected rule's 16px fallback and collapses the gap to 0.
describe('nameGapCss', () => {
    it('adds px to numbers and numeric strings', () => {
        expect(nameGapCss(8)).toBe('--multiple-entity-row-name-gap: 8px;');
        expect(nameGapCss('8')).toBe('--multiple-entity-row-name-gap: 8px;');
        expect(nameGapCss(' 8.5 ')).toBe('--multiple-entity-row-name-gap: 8.5px;');
        expect(nameGapCss(0)).toBe('--multiple-entity-row-name-gap: 0px;');
    });

    it('passes CSS lengths through', () => {
        expect(nameGapCss('0.5em')).toBe('--multiple-entity-row-name-gap: 0.5em;');
        expect(nameGapCss('var(--x)')).toBe('--multiple-entity-row-name-gap: var(--x);');
    });

    it('treats unusable values as unset', () => {
        expect(nameGapCss(undefined)).toBe('');
        expect(nameGapCss(null)).toBe('');
        expect(nameGapCss('')).toBe('');
        expect(nameGapCss(false)).toBe('');
        expect(nameGapCss(true)).toBe('');
        expect(nameGapCss(NaN)).toBe('');
        expect(nameGapCss("{{ '8px' }}")).toBe('');
    });
});

// See https://github.com/benct/lovelace-multiple-entity-row/issues/325
describe('iconColorCss', () => {
    it('sets all icon-color variables for a configured color', () => {
        expect(iconColorCss('red')).toBe(
            '--paper-item-icon-color: red; --mdc-icon-color: red; --state-icon-color: red;'
        );
    });

    it('returns an empty string when no color is configured', () => {
        expect(iconColorCss(undefined)).toBe('');
    });
});

// See https://github.com/benct/lovelace-multiple-entity-row/issues/197
describe('stateIcon', () => {
    const config = { state_icon: { on: 'mdi:door-open', off: 'mdi:door-closed' } };

    it('returns the mapped icon for the current state', () => {
        expect(stateIcon({ state: 'on' }, config)).toBe('mdi:door-open');
        expect(stateIcon({ state: 'off' }, config)).toBe('mdi:door-closed');
    });

    it('returns undefined for an unmapped state or no state_icon config', () => {
        expect(stateIcon({ state: 'unknown' }, config)).toBeUndefined();
        expect(stateIcon({ state: 'on' }, {})).toBeUndefined();
    });
});
