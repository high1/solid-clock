import { describe, expect, test } from 'vitest';

import {
  filterTimeZones,
  getTimezoneGroups,
  normalize,
  zoneLabel,
  zoneRegion,
} from '#src/timezone-options';

const zonesFor = (zones: readonly string[], query: string) =>
  getTimezoneGroups(zones, query).flatMap(group =>
    group.items.map(item => item.zone));

describe('normalize', () => {
  test('lowercases and replaces underscores with spaces', () => {
    expect(normalize('America/New_York')).toBe('america/new york');
  });
});

describe('zoneRegion', () => {
  test('returns the text before the first slash', () => {
    expect(zoneRegion('Europe/Berlin')).toBe('Europe');
  });

  test('returns Other for zones without a slash', () => {
    expect(zoneRegion('UTC')).toBe('Other');
  });
});

describe('zoneLabel', () => {
  test('returns the last segment with underscores as spaces', () => {
    expect(zoneLabel('America/New_York')).toBe('New York');
  });

  test('returns the whole zone when there is no slash', () => {
    expect(zoneLabel('UTC')).toBe('UTC');
  });
});

describe('getTimezoneGroups', () => {
  const zones = ['Africa/Abidjan', 'America/New_York', 'Europe/Berlin', 'UTC'];

  test('returns every zone when the query is empty', () => {
    expect(zonesFor(zones, '')).toEqual(zones);
  });

  test('filters case-insensitively and matches underscores as spaces', () => {
    expect(zonesFor(zones, 'new york')).toEqual(['America/New_York']);
  });

  test('groups by region and assigns contiguous indices', () => {
    const groups = getTimezoneGroups(zones, '');
    expect(groups.map(group => group.region)).toEqual([
      'Africa',
      'America',
      'Europe',
      'Other',
    ]);
    expect(
      groups.flatMap(group => group.items.map(item => item.index)),
    ).toEqual([0, 1, 2, 3]);
  });

  test('returns no groups when nothing matches', () => {
    expect(getTimezoneGroups(zones, 'zzzzz')).toEqual([]);
  });

  test('does not mutate the input', () => {
    const input = [...zones];
    getTimezoneGroups(input, 'europe');
    expect(input).toEqual(zones);
  });
});

describe('getTimezoneGroups region-aware search', () => {
  const zones = [
    'Africa/Abidjan',
    'America/New_York',
    'Asia/Kolkata',
    'Asia/Tokyo',
    'Australia/Sydney',
    'Europe/Berlin',
    'UTC',
  ];

  test('a single character does not trigger region interpretation', () => {
    const zoneMatches = zonesFor(zones, 'a');
    expect(zoneMatches).toContain('Asia/Tokyo');
    expect(zoneMatches).toContain('America/New_York');
    expect(zoneMatches.length).toBeGreaterThan(2);
  });

  test('au narrows to the Australia region', () => {
    const zoneMatches = zonesFor(zones, 'au');
    expect(zoneMatches).toEqual(['Australia/Sydney']);
  });

  test('amer tok restricts to America and finds no match', () => {
    const zoneMatches = zonesFor(zones, 'amer tok');
    expect(zoneMatches).toEqual([]);
  });

  test('new york matches America/New_York', () => {
    const zoneMatches = zonesFor(zones, 'new york');
    expect(zoneMatches).toEqual(['America/New_York']);
  });

  test('asia matches every Asian timezone', () => {
    const zoneMatches = zonesFor(zones, 'asia');
    expect(zoneMatches).toEqual(['Asia/Kolkata', 'Asia/Tokyo']);
  });

  test('asia tok narrows Asian timezones by label', () => {
    const zoneMatches = zonesFor(zones, 'asia tok');
    expect(zoneMatches).toEqual(['Asia/Tokyo']);
  });

  test('tok matches any timezone whose id contains tok', () => {
    const zoneMatches = zonesFor(zones, 'tok');
    expect(zoneMatches).toEqual(['Asia/Tokyo']);
  });

  test('tokyo matches Asia/Tokyo', () => {
    const zoneMatches = zonesFor(zones, 'tokyo');
    expect(zoneMatches).toEqual(['Asia/Tokyo']);
  });
});

describe('getTimezoneGroups index assignment', () => {
  test('keeps indices aligned with rendered order for unsorted input', () => {
    const groups = getTimezoneGroups(
      ['Europe/Berlin', 'Africa/Abidjan', 'Europe/London'],
      '',
    );

    expect(groups.map(group => group.region)).toEqual(['Europe', 'Africa']);
    expect(
      groups.flatMap(group => group.items.map(item => item.zone)),
    ).toEqual(['Europe/Berlin', 'Europe/London', 'Africa/Abidjan']);
    expect(
      groups.flatMap(group => group.items.map(item => item.index)),
    ).toEqual([0, 1, 2]);
  });
});

describe('filterTimeZones', () => {
  test('keeps UTC and removes Etc/GMT entries', () => {
    const input = ['Africa/Abidjan', 'Etc/GMT+5', 'Europe/Berlin'];
    expect(filterTimeZones(input)).toEqual([
      'UTC',
      'Africa/Abidjan',
      'Europe/Berlin',
    ]);
  });

  test('deduplicates UTC when already present', () => {
    const input = ['UTC', 'Europe/Berlin'];
    expect(filterTimeZones(input)).toEqual(['UTC', 'Europe/Berlin']);
  });

  test('keeps all entries when none are Etc/GMT', () => {
    const input = ['Africa/Abidjan', 'Europe/Berlin'];
    expect(filterTimeZones(input)).toEqual([
      'UTC',
      'Africa/Abidjan',
      'Europe/Berlin',
    ]);
  });
});
