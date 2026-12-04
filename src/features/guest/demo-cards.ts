import { t } from '../../../lib/i18n';

// Made-up people shown only in guest mode's tutorial, so a visitor can swipe through a few
// cards without touching anyone real. They are clearly not users: ids start with "demo-".
export const isDemoCard = (card: { id?: string } | undefined) => !!card?.id?.startsWith('demo-');

const DAY = 86_400_000;
const inDays = (n: number) => new Date(Date.now() + n * DAY).toISOString();

// Shops, for someone who is looking for work.
function demoShops(): any[] {
  return [
    {
      id: 'demo-shop-1',
      name: 'Maria Lopez',
      username: 'cedarridge',
      company_name: 'Cedar Ridge Heating & Air',
      recruiter_title: 'Service manager',
      phone_verified_at: inDays(-30),
      description: t('demo.r1.desc'),
      company_size: '11–50',
      work_types: ['Residential', 'Service & repair'],
      company_founded_year: 2009,
      licensed_insured: true,
      location: 'Austin, TX',
      rating: { rating: 4.9, onTime: 22, late: 1 },
      verifications: [
        { kind: 'contractor_license', detail: 'TX' },
        { kind: 'insurance', detail: null },
      ],
      positions: [
        {
          id: 'demo-pos-1',
          title: 'HVAC Service Technician',
          company: 'Cedar Ridge Heating & Air',
          pay_type: 'Hourly',
          pay_min: 28,
          pay_max: 38,
          pay_extras: ['Take-home van', 'Overtime'],
          urgency: 'urgent',
          close_at: inDays(6),
          location: 'Austin, TX',
          schedule_types: ['Standard hours', 'On-call / emergency'],
          epa_608_required: 'II',
          min_experience_years: 2,
          skills: [],
          active: true,
        },
      ],
    },
    {
      id: 'demo-shop-2',
      name: 'Dan Whitfield',
      username: 'northstar',
      company_name: 'North Star Mechanical',
      recruiter_title: 'Owner',
      phone_verified_at: inDays(-90),
      description: t('demo.r2.desc'),
      company_size: '51–200',
      work_types: ['Light commercial'],
      company_founded_year: 1998,
      licensed_insured: true,
      location: 'Round Rock, TX',
      rating: { rating: 4.7, onTime: 40, late: 4 },
      verifications: [{ kind: 'contractor_license', detail: 'TX' }],
      positions: [
        {
          id: 'demo-pos-2',
          title: 'Commercial HVAC Technician',
          company: 'North Star Mechanical',
          pay_type: 'Hourly',
          pay_min: 32,
          pay_max: 45,
          pay_extras: ['Overtime', 'Tools provided'],
          urgency: 'standard',
          close_at: inDays(12),
          location: 'Round Rock, TX',
          schedule_types: ['Standard hours', 'Weekend rotation'],
          epa_608_required: 'III',
          min_experience_years: 3,
          skills: [],
          active: true,
        },
      ],
    },
    {
      id: 'demo-shop-3',
      name: 'Priya Shah',
      username: 'bluebonnet',
      company_name: 'Bluebonnet Climate Co.',
      recruiter_title: 'Hiring manager',
      phone_verified_at: inDays(-12),
      description: t('demo.r3.desc'),
      company_size: '11–50',
      work_types: ['New construction'],
      company_founded_year: 2015,
      licensed_insured: true,
      location: 'Cedar Park, TX',
      rating: { rating: 5.0, onTime: 9, late: 0 },
      verifications: [{ kind: 'insurance', detail: null }],
      positions: [
        {
          id: 'demo-pos-3',
          title: 'HVAC Installer',
          company: 'Bluebonnet Climate Co.',
          pay_type: 'Hourly',
          pay_min: 24,
          pay_max: 32,
          pay_extras: ['Tools provided'],
          urgency: 'flexible',
          close_at: inDays(20),
          location: 'Cedar Park, TX',
          schedule_types: ['Standard hours'],
          epa_608_required: null,
          min_experience_years: 1,
          skills: [],
          active: true,
        },
      ],
    },
  ];
}

// Techs, for someone who is hiring.
function demoTechs(): any[] {
  const year = new Date().getFullYear();
  return [
    {
      id: 'demo-tech-1',
      name: 'Marcus Johnson',
      username: 'marcusj',
      avatar_url: null,
      phone_verified_at: inDays(-20),
      description: t('demo.c1.desc'),
      epa_608_types: ['I', 'II'],
      trade_start_year: year - 5,
      trade_role: 'Service Tech',
      location: 'Round Rock, TX',
      has_drivers_license: true,
      open_schedules: ['Standard hours', 'On-call / emergency'],
      resume_url: null,
      rating: { rating: 4.9, onTime: 18, late: 1 },
      verifications: [{ kind: 'epa_608', detail: null }],
    },
    {
      id: 'demo-tech-2',
      name: 'Alex Kim',
      username: 'alexk',
      avatar_url: null,
      phone_verified_at: null,
      description: t('demo.c2.desc'),
      epa_608_types: ['I', 'II', 'III'],
      trade_start_year: year - 8,
      trade_role: 'Installer',
      location: 'Austin, TX',
      has_drivers_license: true,
      open_schedules: ['Standard hours', 'Weekend rotation'],
      resume_url: null,
      rating: { rating: 4.6, onTime: 11, late: 2 },
      verifications: [{ kind: 'epa_608', detail: null }],
    },
    {
      id: 'demo-tech-3',
      name: 'Jordan Reyes',
      username: 'jreyes',
      avatar_url: null,
      phone_verified_at: inDays(-3),
      description: t('demo.c3.desc'),
      epa_608_types: ['I'],
      trade_start_year: year - 1,
      trade_role: 'Helper',
      location: 'Pflugerville, TX',
      has_drivers_license: false,
      open_schedules: ['Standard hours'],
      resume_url: null,
      rating: { rating: 5.0, onTime: 4, late: 0 },
      verifications: [],
    },
  ];
}

// The cards for the tutorial: shops if you're looking for work, techs if you're hiring.
export function demoDeck(role: 'seeker' | 'recruiter'): any[] {
  return role === 'seeker' ? demoShops() : demoTechs();
}
