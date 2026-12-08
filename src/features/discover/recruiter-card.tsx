import { isProfession, professionLabel } from '../../../lib/trades';
import { BriefcaseBusiness, MapPin, ShieldCheck } from 'lucide-react-native';
import { useMemo } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useTheme } from '../../../lib/app-theme';
import {
  epaMismatchNote,
  experienceMismatchNote,
  formatCompanySize,
  formatEstablished,
  formatPay,
  getSchedules,
} from '../../../lib/hvac';
import { closesOn } from '../../../lib/close-date';
import { URGENCY, urgencyOf } from '../../../lib/response-timers';
import { RatingBadge } from '../../components/rating-badge';
import { VerificationBadges } from '../../components/verification-badges';
import { VerifiedBadge } from '../../components/verified-badge';
import { Tag } from '../../components/tag';
import { useIsCompact } from '../../hooks/use-compact';
import { useSharedStyles } from '../../styles/shared';
import { ExpandableCard } from './expandable-card';
import { tv, useT } from '../../../lib/i18n';

export function RecruiterCardContent({
  recruiter,
  me,
  expanded = false,
  modal = false,
  onCollapse,
  onExpand,
  onSafety,
  simple = false,
}: {
  recruiter: any;
  me?: any;
  expanded?: boolean;
  // Only the important bits on the collapsed card (guest preview): who, the job, pay, place.
  simple?: boolean;
  // Shown in the profile popup instead of Discover: header gets a close button.
  modal?: boolean;
  onCollapse?: () => void;
  // Opens the details without a tap on the card (keyboard and screen readers).
  onExpand?: () => void;
  // Report or block this person (shown as a flag on the expanded card).
  onSafety?: () => void;
}) {
  const c = useTheme().colors;
  const shared = useSharedStyles();
  const t = useT();
  const local = useLocalStyles();
  const compact = useIsCompact();
  const positions = recruiter.positions ?? [];
  const primary = positions[0];
  const schedules = primary ? getSchedules(primary) : [];
  const companyTags = [
    ...(recruiter.work_types ?? []),
    formatCompanySize(recruiter.company_size),
    formatEstablished(recruiter.company_founded_year),
  ].filter(Boolean) as string[];
  const mismatches = [
    epaMismatchNote(primary?.epa_608_required, me?.epa_608_types),
    experienceMismatchNote(primary?.min_experience_years, me?.trade_start_year),
  ].filter(Boolean) as string[];

  const lean = simple && !expanded && !modal;

  const info = (
    <>
      <Text
        numberOfLines={modal || lean ? 2 : 1}
        adjustsFontSizeToFit
        minimumFontScale={0.7}
        style={[shared.name, modal && { fontSize: 26, lineHeight: 30 }]}
      >
        {recruiter.name || recruiter.company_name}
      </Text>
      {recruiter.company_name ? (
        <Text numberOfLines={2} style={local.contactLine}>
          {recruiter.recruiter_title ? `${tv(recruiter.recruiter_title)} ` : ''}@{' '}
          {recruiter.company_name}
        </Text>
      ) : null}

      {!lean && (
        <View style={shared.recruiterMeta}>
          <Text numberOfLines={1} style={shared.recruiterTitle}>
            {t('discover.openPositions', { count: positions.length })}
          </Text>
        </View>
      )}
      <RatingBadge rating={recruiter.rating} />
      {!lean && (
        <VerifiedBadge
          verifiedAt={recruiter.phone_verified_at}
          emailVerifiedAt={recruiter.email_verified_at}
        />
      )}
      {!lean && <VerificationBadges items={recruiter.verifications} />}
    </>
  );

  const headline = (
    <>
      <Text style={shared.sectionLabel}>{t('discover.lookingFor')}</Text>

      <View style={local.positionRow}>
        <BriefcaseBusiness size={20} color={c.text} strokeWidth={2.2} />
        <Text
          numberOfLines={modal || lean ? 2 : 1}
          adjustsFontSizeToFit
          minimumFontScale={0.7}
          style={[shared.position, modal && { fontSize: 22, lineHeight: 26 }]}
        >
          {primary?.title ?? 'Position'}
        </Text>
      </View>

      {formatPay(primary ?? {}) ? <Text style={local.pay}>{formatPay(primary)}</Text> : null}

      {primary?.location ? (
        <View style={local.locationRow}>
          <MapPin size={15} color={c.textSecondary} strokeWidth={2} />
          <Text numberOfLines={1} style={local.location}>
            {primary.location}
          </Text>
        </View>
      ) : null}
    </>
  );

  const requirementTags = [
    // The recruiter's commitment to answer, set by the posting's urgency.
    primary
      ? t('discover.repliesWithin', { window: URGENCY[urgencyOf(primary)].windowLabel })
      : null,
    primary ? closesOn(primary) : null,
    primary?.trade && isProfession(primary.trade) ? professionLabel(primary.trade) : null,
    ...schedules,
    primary?.epa_608_required ? t('discover.epaPlus', { type: primary.epa_608_required }) : null,
    primary?.min_experience_years
      ? t('discover.yearsPlus', { years: primary.min_experience_years })
      : null,
  ].filter(Boolean) as string[];

  const brief = (
    <>
      {headline}

      {requirementTags.length > 0 && (
        <View style={shared.tags}>
          {requirementTags.slice(0, lean || compact ? 2 : 3).map((tag) => (
            <Tag key={tag} text={tag} />
          ))}
          {!lean && requirementTags.length > (compact ? 2 : 3) && (
            <Tag
              text={t('discover.moreTags', { count: requirementTags.length - (compact ? 2 : 3) })}
            />
          )}
        </View>
      )}

      {mismatches.length > 0 && (
        <Text style={shared.mismatchText}>
          {t('discover.headsUp', { notes: mismatches.join(' · ') })}
        </Text>
      )}
    </>
  );

  const details = (
    <>
      {headline}

      {requirementTags.length > 0 || primary?.pay_extras?.length ? (
        <View style={shared.tags}>
          {requirementTags.map((tag) => (
            <Tag key={tag} text={tag} />
          ))}
          {(primary?.pay_extras ?? []).map((extra: string) => (
            <Tag key={extra} text={extra} />
          ))}
        </View>
      ) : null}

      {mismatches.length > 0 && (
        <Text style={shared.mismatchText}>
          {t('discover.headsUp', { notes: mismatches.join(' · ') })}
        </Text>
      )}

      {primary?.description ? <Text style={shared.note}>"{primary.description}"</Text> : null}

      {positions.length > 1 && (
        <>
          <Text style={[shared.sectionLabel, { marginTop: 22 }]}>{t('discover.allOpen')}</Text>
          <View style={[shared.tags, { marginTop: 10 }]}>
            {positions.map((p: any) => (
              <Tag key={p.id} text={p.title} />
            ))}
          </View>
        </>
      )}

      {!!(
        companyTags.length ||
        recruiter.licensed_insured ||
        recruiter.location ||
        recruiter.description
      ) && (
        <>
          <Text style={[shared.sectionLabel, { marginTop: 22 }]}>{t('discover.aboutCompany')}</Text>

          {!!(companyTags.length || recruiter.licensed_insured) && (
            <View style={[shared.tags, { marginTop: 10 }]}>
              {recruiter.licensed_insured ? (
                <View style={local.trustTag}>
                  <ShieldCheck size={13} color={c.green} strokeWidth={2.4} />
                  <Text style={local.trustTagText}>{t('discover.licensedInsured')}</Text>
                </View>
              ) : null}
              {companyTags.map((tag) => (
                <Tag key={tag} text={tag} />
              ))}
            </View>
          )}

          {recruiter.location ? (
            <View style={local.locationRow}>
              <MapPin size={15} color={c.textSecondary} strokeWidth={2} />
              <Text numberOfLines={1} style={local.location}>
                {t('discover.serves', { place: recruiter.location })}
              </Text>
            </View>
          ) : null}

          {recruiter.description ? (
            <Text style={[shared.note, { marginTop: 12 }]}>{recruiter.description}</Text>
          ) : null}
        </>
      )}
    </>
  );

  return (
    <ExpandableCard
      avatarUrl={recruiter.avatar_url}
      info={info}
      expanded={expanded}
      modal={modal}
      onCollapse={onCollapse}
      onExpand={onExpand}
      onSafety={onSafety}
      brief={brief}
      lean={lean}
      details={details}
    />
  );
}

function useLocalStyles() {
  const c = useTheme().colors;

  return useMemo(
    () =>
      StyleSheet.create({
        contactLine: {
          marginTop: 2,
          fontSize: 15,
          lineHeight: 20,
          fontWeight: '700',
          color: c.textSecondary,
        },

        trustTag: {
          flexDirection: 'row',
          alignItems: 'center',
          gap: 5,
          paddingHorizontal: 11,
          paddingVertical: 7,
          borderRadius: 20,
          backgroundColor: c.surfaceAlt,
          borderWidth: 1,
          borderColor: c.green,
        },

        trustTagText: {
          fontSize: 12,
          fontWeight: '600',
          color: c.textStrong,
        },

        positionRow: {
          flexDirection: 'row',
          alignItems: 'center',
          gap: 8,
          marginTop: 9,
        },

        pay: {
          marginTop: 9,
          fontSize: 19,
          fontWeight: '700',
          color: c.text,
        },

        locationRow: {
          flexDirection: 'row',
          alignItems: 'center',
          gap: 5,
          marginTop: 8,
        },

        location: {
          flex: 1,
          fontSize: 14,
          color: c.textSecondary,
        },
      }),
    [c]
  );
}
