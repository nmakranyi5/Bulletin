import { useEffect } from 'react';
import { Text, TextInput } from 'react-native';
import { useTheme } from '../../../lib/app-theme';
import { reversePlace, roundedCoords, searchPlace } from '../../../lib/geo';
import { EPA_TYPES, isUniversal, SCHEDULE_TYPES, TRADE_ROLES } from '../../../lib/hvac';
import { useT } from '../../../lib/i18n';
import { t } from '../../../lib/i18n/core';
import {
  AVAILABILITY,
  Availability,
  availabilityLabel,
  cleanProfessions,
  cleanZip,
  hasAllProfessions,
  isAvailability,
  isZip,
  licenseLabel,
  licensesFor,
  Profession,
  PROFESSIONS,
  professionLabel,
  TRAVEL_MILES,
  travelLabel,
} from '../../../lib/trades';
import { ChipSelect } from '../../components/chip-select';
import { useSharedStyles } from '../../styles/shared';

export type SeekerValues = {
  professions: Profession[];
  zip: string;
  city: string;
  // "Austin, TX" as found from the ZIP code, when it could be looked up.
  placeLabel: string;
  locationLat: number | null;
  locationLng: number | null;
  epaCertified: boolean;
  epaTypes: string[];
  licenses: string[];
  travelMiles: number | null;
  construction: boolean | null;
  cleanDriving: boolean | null;
  licenseYears: string;
  experienceYears: string;
  tradeRole: string;
  canLift: boolean | null;
  availability: string;
  openSchedules: string[];
};

// Setup walks through these one screen at a time (editing shows them all together).
// (Titles are getters so they follow the current language.)
function step<K extends string>(key: K, titleKey: string, subtitleKey: string) {
  return {
    key,
    get title() {
      return t(titleKey);
    },
    get subtitle() {
      return t(subtitleKey);
    },
  };
}

export const SEEKER_STEPS = [
  step('trade', 'sk.trade.title', 'sk.trade.subtitle'),
  step('location', 'sk.loc.title', 'sk.loc.subtitle'),
  step('certification', 'sk.cert.title', 'sk.cert.subtitle'),
  step('travel', 'sk.travel.title', 'sk.travel.subtitle'),
  step('construction', 'sk.construction.title', 'sk.construction.subtitle'),
  step('driving', 'sk.driving.title', 'sk.driving.subtitle'),
  step('experience', 'sk.exp.title', 'sk.exp.subtitle'),
  step('lift', 'sk.lift.title', 'sk.lift.subtitle'),
  step('availability', 'sk.avail.title', 'sk.avail.subtitle'),
] as const;
export type SeekerStep = (typeof SEEKER_STEPS)[number]['key'];

// A whole number of years in a range, '' for "not answered", or 'invalid'.
function parseYears(input: string, max: number): number | null | 'invalid' {
  const trimmed = input.trim();
  if (!trimmed) return null;
  if (!/^\d{1,2}$/.test(trimmed)) return 'invalid';
  const n = Number(trimmed);
  return n >= 0 && n <= max ? n : 'invalid';
}

// What stops you moving on from a step, or null when it is fine to continue.
export function seekerStepError(
  step: SeekerStep,
  v: SeekerValues
): { title: string; message: string } | null {
  const missing = (message: string) => ({ title: t('common.missingInfo'), message });

  if (step === 'trade' && v.professions.length === 0) return missing(t('sk.trade.err'));
  if (step === 'location') {
    if (!isZip(v.zip)) return { title: t('sk.loc.errZipTitle'), message: t('sk.loc.errZip') };
    if (!v.city.trim()) return missing(t('sk.loc.errCity'));
  }
  if (step === 'certification' && v.professions.includes('hvac') && v.epaCertified) {
    if (v.epaTypes.length === 0) {
      return { title: t('seeker.epaErrTitle'), message: t('seeker.epaErrBody') };
    }
  }
  if (step === 'travel' && v.travelMiles === null) return missing(t('sk.travel.err'));
  if (step === 'construction' && v.construction === null) return missing(t('sk.yesNo.err'));
  if (step === 'driving') {
    if (v.cleanDriving === null) return missing(t('sk.yesNo.err'));
    if (parseYears(v.licenseYears, 80) === 'invalid') {
      return { title: t('field.invalidYear'), message: t('sk.driving.errYears') };
    }
  }
  if (step === 'experience' && parseYears(v.experienceYears, 60) === 'invalid') {
    return { title: t('field.invalidYear'), message: t('sk.exp.errYears') };
  }
  if (step === 'lift' && v.canLift === null) return missing(t('sk.yesNo.err'));
  if (step === 'availability' && !isAvailability(v.availability)) {
    return missing(t('sk.avail.err'));
  }
  return null;
}

export const emptySeeker: SeekerValues = {
  professions: [],
  zip: '',
  city: '',
  placeLabel: '',
  locationLat: null,
  locationLng: null,
  epaCertified: false,
  epaTypes: [],
  licenses: [],
  travelMiles: null,
  construction: null,
  cleanDriving: null,
  licenseYears: '',
  experienceYears: '',
  tradeRole: '',
  canLift: null,
  availability: '',
  openSchedules: [],
};

export function seekerFromRow(row: any): SeekerValues {
  const now = new Date().getFullYear();
  // Profiles made before trades existed were all HVAC.
  const professions = cleanProfessions(row.professions);
  return {
    professions: professions.length > 0 ? professions : ['hvac'],
    zip: row.zip_code ?? '',
    city: (row.location ?? '').split(',')[0].trim(),
    placeLabel: row.location ?? '',
    locationLat: typeof row.location_lat === 'number' ? row.location_lat : null,
    locationLng: typeof row.location_lng === 'number' ? row.location_lng : null,
    epaCertified: (row.epa_608_types ?? []).length > 0,
    epaTypes: row.epa_608_types ?? [],
    licenses: row.trade_licenses ?? [],
    travelMiles: typeof row.travel_radius_miles === 'number' ? row.travel_radius_miles : null,
    construction:
      typeof row.construction_experience === 'boolean' ? row.construction_experience : null,
    cleanDriving: typeof row.clean_driving_record === 'boolean' ? row.clean_driving_record : null,
    licenseYears: typeof row.license_years === 'number' ? String(row.license_years) : '',
    experienceYears: row.trade_start_year ? String(Math.max(0, now - row.trade_start_year)) : '',
    tradeRole: row.trade_role ?? '',
    canLift: typeof row.can_lift_50 === 'boolean' ? row.can_lift_50 : null,
    availability: row.availability ?? '',
    openSchedules: row.open_schedules ?? [],
  };
}

export function buildSeekerPayload(
  v: SeekerValues
): { payload: Record<string, unknown> } | { error: { title: string; message: string } } {
  // Re-check everything (editing shows all the steps at once).
  for (const s of SEEKER_STEPS) {
    const problem = seekerStepError(s.key, v);
    if (problem) return { error: problem };
  }

  const experience = parseYears(v.experienceYears, 60);
  const licenseYears = parseYears(v.licenseYears, 80);
  const hvac = v.professions.includes('hvac');
  const trades = v.professions.filter((p): p is 'electrician' | 'plumber' => p !== 'hvac');
  const coords = roundedCoords(v.locationLat, v.locationLng);
  // "Austin, TX" when the ZIP lookup found the same city that was typed, else what was typed.
  const city = v.city.trim();
  const location =
    v.placeLabel && v.placeLabel.toLowerCase().startsWith(city.toLowerCase()) ? v.placeLabel : city;

  return {
    payload: {
      professions: cleanProfessions(v.professions),
      zip_code: v.zip.trim(),
      location,
      location_lat: coords.lat,
      location_lng: coords.lng,
      epa_608_types: hvac && v.epaCertified ? v.epaTypes : [],
      // Only the levels for trades they actually picked.
      trade_licenses: v.licenses.filter((l) => trades.some((tr) => l.startsWith(`${tr}_`))),
      travel_radius_miles: v.travelMiles,
      construction_experience: v.construction,
      clean_driving_record: v.cleanDriving,
      license_years: licenseYears === null || licenseYears === 'invalid' ? null : licenseYears,
      has_drivers_license: !!licenseYears,
      trade_start_year:
        experience === null || experience === 'invalid'
          ? null
          : new Date().getFullYear() - experience,
      trade_role: v.tradeRole || null,
      can_lift_50: v.canLift,
      availability: v.availability || null,
      open_schedules: v.openSchedules,
    },
  };
}

const toggle = (list: string[], o: string) =>
  list.includes(o) ? list.filter((x) => x !== o) : [...list, o];

// A Yes / No question that starts unanswered.
function YesNo({
  label,
  value,
  onChange,
}: {
  label: string;
  value: boolean | null;
  onChange: (next: boolean) => void;
}) {
  return (
    <ChipSelect
      label={label}
      options={['Yes', 'No']}
      selected={value === null ? [] : [value ? 'Yes' : 'No']}
      onToggle={(o) => onChange(o === 'Yes')}
    />
  );
}

export function SeekerFields({
  value,
  onChange,
  step,
}: {
  value: SeekerValues;
  onChange: (patch: Partial<SeekerValues>) => void;
  step: SeekerStep;
}) {
  const t = useT();
  const c = useTheme().colors;
  const shared = useSharedStyles();

  // Looks up the area for a ZIP code once all five digits are in: fills in the city (when it
  // hasn't been typed) and the map position that "distance" uses. If it can't be found, the
  // person just types their city.
  useEffect(() => {
    if (step !== 'location' || !isZip(value.zip)) return;
    let alive = true;
    const id = setTimeout(async () => {
      try {
        const coords = await searchPlace(`${value.zip}, USA`);
        if (!alive || !coords) return;
        const label = await reversePlace(coords);
        if (!alive) return;
        onChange({
          locationLat: coords.latitude,
          locationLng: coords.longitude,
          placeLabel: label ?? '',
          ...(value.city.trim() ? {} : { city: (label ?? '').split(',')[0].trim() }),
        });
      } catch {
        // No lookup: the typed city is enough.
      }
    }, 450);
    return () => {
      alive = false;
      clearTimeout(id);
    };
  }, [value.zip, step]);

  const hasHvac = value.professions.includes('hvac');
  const levelTrades = value.professions.filter(
    (p): p is 'electrician' | 'plumber' => p === 'electrician' || p === 'plumber'
  );
  const all = hasAllProfessions(value.professions);

  return (
    <>
      {step === 'trade' && (
        <ChipSelect
          label={t('sk.trade.label')}
          options={[...PROFESSIONS.map((p) => professionLabel(p)), t('trade.all')]}
          selected={[
            ...value.professions.map((p) => professionLabel(p)),
            ...(all ? [t('trade.all')] : []),
          ]}
          onToggle={(o) => {
            if (o === t('trade.all')) {
              onChange({ professions: all ? [] : [...PROFESSIONS] });
              return;
            }
            const picked = PROFESSIONS.find((p) => professionLabel(p) === o);
            if (!picked) return;
            const next = value.professions.includes(picked)
              ? value.professions.filter((p) => p !== picked)
              : [...value.professions, picked];
            onChange({ professions: cleanProfessions(next) });
          }}
        />
      )}

      {step === 'location' && (
        <>
          <TextInput
            style={shared.authInput}
            placeholder={t('sk.loc.zip')}
            placeholderTextColor={c.muted}
            value={value.zip}
            onChangeText={(zip) => onChange({ zip: cleanZip(zip) })}
            keyboardType="number-pad"
            autoComplete="postal-code"
            maxLength={5}
          />
          <TextInput
            style={shared.authInput}
            placeholder={t('sk.loc.city')}
            placeholderTextColor={c.muted}
            value={value.city}
            onChangeText={(city) => onChange({ city })}
            autoComplete="address-line2"
          />
        </>
      )}

      {step === 'certification' && (
        <>
          {hasHvac && (
            <>
              <ChipSelect
                label={t('seeker.epaCertified')}
                options={['Yes', 'No']}
                selected={[value.epaCertified ? 'Yes' : 'No']}
                onToggle={(o) =>
                  onChange({ epaCertified: o === 'Yes', ...(o === 'No' && { epaTypes: [] }) })
                }
              />

              {value.epaCertified && (
                <>
                  <ChipSelect
                    label={t('seeker.certTypes')}
                    options={EPA_TYPES.map((ty) => `Type ${ty}`)}
                    selected={value.epaTypes.map((ty) => `Type ${ty}`)}
                    onToggle={(o) =>
                      onChange({ epaTypes: toggle(value.epaTypes, o.replace('Type ', '')) })
                    }
                  />
                  {isUniversal(value.epaTypes) && (
                    <Text style={shared.chipHint}>{t('seeker.universalHint')}</Text>
                  )}
                </>
              )}
            </>
          )}

          {levelTrades.map((trade) => (
            <ChipSelect
              key={trade}
              label={trade === 'electrician' ? t('sk.cert.electrician') : t('sk.cert.plumber')}
              options={licensesFor(trade).map((l) => licenseLabel(l))}
              selected={licensesFor(trade)
                .filter((l) => value.licenses.includes(l))
                .map((l) => licenseLabel(l))}
              onToggle={(o) => {
                const picked = licensesFor(trade).find((l) => licenseLabel(l) === o);
                if (!picked) return;
                // One level per trade: choosing another replaces it; tapping it again clears.
                const others = value.licenses.filter((l) => !l.startsWith(`${trade}_`));
                onChange({
                  licenses: value.licenses.includes(picked) ? others : [...others, picked],
                });
              }}
            />
          ))}

          <Text style={shared.chipHint}>{t('sk.cert.proof')}</Text>
        </>
      )}

      {step === 'travel' && (
        <>
          <ChipSelect
            label={t('sk.travel.label')}
            options={TRAVEL_MILES.map((m) => travelLabel(m))}
            selected={value.travelMiles === null ? [] : [travelLabel(value.travelMiles)]}
            onToggle={(o) => {
              const picked = TRAVEL_MILES.find((m) => travelLabel(m) === o);
              if (picked !== undefined) onChange({ travelMiles: picked });
            }}
          />
          <Text style={shared.chipHint}>{t('sk.travel.hint')}</Text>
        </>
      )}

      {step === 'construction' && (
        <YesNo
          label={t('sk.construction.label')}
          value={value.construction}
          onChange={(construction) => onChange({ construction })}
        />
      )}

      {step === 'driving' && (
        <>
          <YesNo
            label={t('sk.driving.label')}
            value={value.cleanDriving}
            onChange={(cleanDriving) => onChange({ cleanDriving })}
          />
          <TextInput
            style={shared.authInput}
            placeholder={t('sk.driving.years')}
            placeholderTextColor={c.muted}
            value={value.licenseYears}
            onChangeText={(licenseYears) =>
              onChange({ licenseYears: licenseYears.replace(/\D/g, '') })
            }
            keyboardType="number-pad"
            maxLength={2}
          />
        </>
      )}

      {step === 'experience' && (
        <>
          <TextInput
            style={shared.authInput}
            placeholder={t('sk.exp.years')}
            placeholderTextColor={c.muted}
            value={value.experienceYears}
            onChangeText={(experienceYears) =>
              onChange({ experienceYears: experienceYears.replace(/\D/g, '') })
            }
            keyboardType="number-pad"
            maxLength={2}
          />
          <Text style={shared.chipHint}>{t('sk.exp.hint')}</Text>

          <ChipSelect
            label={t('seeker.role')}
            options={TRADE_ROLES}
            selected={value.tradeRole ? [value.tradeRole] : []}
            onToggle={(o) => onChange({ tradeRole: value.tradeRole === o ? '' : o })}
          />
        </>
      )}

      {step === 'lift' && (
        <YesNo
          label={t('sk.lift.label')}
          value={value.canLift}
          onChange={(canLift) => onChange({ canLift })}
        />
      )}

      {step === 'availability' && (
        <>
          <ChipSelect
            label={t('sk.avail.start')}
            options={AVAILABILITY.map((a) => availabilityLabel(a))}
            selected={
              isAvailability(value.availability)
                ? [availabilityLabel(value.availability as Availability)]
                : []
            }
            onToggle={(o) => {
              const picked = AVAILABILITY.find((a) => availabilityLabel(a) === o);
              if (picked) onChange({ availability: picked });
            }}
          />

          <ChipSelect
            label={t('seeker.openTo')}
            options={SCHEDULE_TYPES}
            selected={value.openSchedules}
            onToggle={(o) => onChange({ openSchedules: toggle(value.openSchedules, o) })}
          />
        </>
      )}
    </>
  );
}
