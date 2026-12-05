// The trades a job seeker can work in, and the screening facts employers ask about. Pure helpers
// (no React) so the rules can be tested on their own.

import { t } from './i18n/core';

export const PROFESSIONS = ['hvac', 'plumber', 'electrician'] as const;
export type Profession = (typeof PROFESSIONS)[number];

export const isProfession = (value: unknown): value is Profession =>
  typeof value === 'string' && (PROFESSIONS as readonly string[]).includes(value);

// "HVAC", "Plumber", "Electrician" in the current language.
export function professionLabel(p: Profession): string {
  return t(`trade.${p}`);
}

// Sorted into the usual order so "HVAC, Electrician" never flips around.
export function cleanProfessions(list: readonly unknown[] | null | undefined): Profession[] {
  return PROFESSIONS.filter((p) => (list ?? []).includes(p));
}

// What someone does, in a few words: "HVAC", "HVAC, Electrician" or "All trades" (null if unknown).
export function professionsSummary(list: readonly unknown[] | null | undefined): string | null {
  const trades = cleanProfessions(list);
  if (trades.length === 0) return null;
  if (trades.length === PROFESSIONS.length) return t('trade.allTrades');
  return trades.map(professionLabel).join(', ');
}

export function hasAllProfessions(list: readonly string[]): boolean {
  return PROFESSIONS.every((p) => list.includes(p));
}

// How far someone will travel to work. The last option means "that far or more".
export const TRAVEL_MILES = [10, 20, 30, 50, 75] as const;
export const MAX_TRAVEL_OPTION = TRAVEL_MILES[TRAVEL_MILES.length - 1];

export function travelLabel(miles: number): string {
  return miles >= MAX_TRAVEL_OPTION
    ? t('trade.travelMax', { miles })
    : t('trade.travel', { miles });
}

// "Travels up to 30 mi" for a card.
export function travelTag(miles: number | null | undefined): string | null {
  if (miles === null || miles === undefined) return null;
  return miles >= MAX_TRAVEL_OPTION
    ? t('trade.travelTagMax', { miles })
    : t('trade.travelTag', { miles });
}

// Past this distance, employers worry about reliability: a gentle note in setup, not a block.
export const LONG_COMMUTE_MILES = 30;

export const AVAILABILITY = ['immediately', 'tomorrow', 'next_week', 'two_weeks', 'later'] as const;
export type Availability = (typeof AVAILABILITY)[number];

export const isAvailability = (value: unknown): value is Availability =>
  typeof value === 'string' && (AVAILABILITY as readonly string[]).includes(value);

export function availabilityLabel(a: Availability): string {
  return t(`trade.avail.${a}`);
}

export function availabilityTag(a: string | null | undefined): string | null {
  return isAvailability(a) ? t('trade.availTag', { when: availabilityLabel(a) }) : null;
}

// License levels for the trades that have them.
export const LICENSE_LEVELS = ['apprentice', 'journeyman', 'master'] as const;
export type LicenseLevel = (typeof LICENSE_LEVELS)[number];
export type TradeLicense = `${'electrician' | 'plumber'}_${LicenseLevel}`;

export const licensesFor = (trade: 'electrician' | 'plumber'): TradeLicense[] =>
  LICENSE_LEVELS.map((level) => `${trade}_${level}` as TradeLicense);

export function licenseLabel(license: string): string {
  return t(`trade.license.${license}`);
}

export const isZip = (value: string) => /^\d{5}$/.test(value.trim());

export function cleanZip(input: string): string {
  return input.replace(/\D/g, '').slice(0, 5);
}

// "Clean driving record · 7 yrs licensed"
export function drivingTag(
  clean: boolean | null | undefined,
  licenseYears: number | null | undefined
): string | null {
  if (clean === null || clean === undefined) return null;
  if (!clean) return null;
  return licenseYears && licenseYears > 0
    ? t('trade.drivingClearYears', { years: licenseYears })
    : t('trade.drivingClear');
}

// The profile columns that hold a job seeker's trade details (a database from before trades
// existed doesn't have them, so queries fall back to the older columns).
export const TRADE_PROFILE_COLUMNS =
  'professions, travel_radius_miles, construction_experience, clean_driving_record, license_years, can_lift_50, availability, trade_licenses';
