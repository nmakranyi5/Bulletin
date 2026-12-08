import { BadgeCheck, FileText, MapPin } from 'lucide-react-native';
import { useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { useTheme } from '../../../lib/app-theme';
import { formatTradeStart, formatWorkerEpa } from '../../../lib/hvac';
import { ResumeViewerModal } from '../../components/resume-viewer-modal';
import { RatingBadge } from '../../components/rating-badge';
import { VerificationBadges } from '../../components/verification-badges';
import { VerifiedBadge } from '../../components/verified-badge';
import { Tag } from '../../components/tag';
import { useCardHeight, VERY_TIGHT_CARD_HEIGHT } from '../../hooks/use-compact';
import { useSharedStyles } from '../../styles/shared';
import { ExpandableCard } from './expandable-card';
import { tv, useT } from '../../../lib/i18n';
import {
  availabilityTag,
  cleanProfessions,
  drivingTag,
  licenseLabel,
  professionLabel,
  travelTag,
} from '../../../lib/trades';

export function WorkerCardContent({
  candidate,
  expanded = false,
  modal = false,
  onCollapse,
  onExpand,
  onSafety,
  simple = false,
}: {
  candidate: any;
  expanded?: boolean;
  // Only the important bits on the collapsed card (guest preview): who, certification, role, place.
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
  const cardHeight = useCardHeight();
  const [resumeOpen, setResumeOpen] = useState(false);

  const lean = simple && !expanded && !modal;

  const info = (
    <>
      <Text
        numberOfLines={modal ? 2 : 1}
        adjustsFontSizeToFit
        minimumFontScale={0.7}
        style={[shared.name, modal && { fontSize: 26, lineHeight: 30 }]}
      >
        {candidate.name}
      </Text>

      {!lean && (
        <View style={shared.recruiterMeta}>
          <Text numberOfLines={1} style={shared.recruiterTitle}>
            @{candidate.username}
          </Text>
        </View>
      )}
      <RatingBadge rating={candidate.rating} />
      {!lean && (
        <VerifiedBadge
          verifiedAt={candidate.phone_verified_at}
          emailVerifiedAt={candidate.email_verified_at}
        />
      )}
      {!lean && <VerificationBadges items={candidate.verifications} />}
    </>
  );

  // Their trades, each with a check once it has been verified (EPA 608 card for HVAC, license
  // for electricians and plumbers).
  const professions = cleanProfessions(candidate.professions);
  const trades = professions.length > 0 ? professions : (['hvac'] as const);
  const verifiedKinds = new Set((candidate.verifications ?? []).map((v: any) => v.kind));
  const kindOf = {
    hvac: 'epa_608',
    electrician: 'electrician_license',
    plumber: 'plumbing_license',
  };

  const basics = (
    <>
      <Text style={shared.sectionLabel}>{t('discover.trade')}</Text>
      <View style={[shared.tags, { marginTop: 8 }]}>
        {trades.map((p) => {
          const verified = verifiedKinds.has(kindOf[p]);
          return (
            <View
              key={p}
              style={[
                {
                  flexDirection: 'row',
                  alignItems: 'center',
                  gap: 6,
                  paddingHorizontal: 14,
                  paddingVertical: 8,
                  borderRadius: 20,
                  borderWidth: 1.5,
                  borderColor: verified ? c.green : c.borderStrong,
                },
              ]}
            >
              {verified ? <BadgeCheck size={16} color={c.green} strokeWidth={2.4} /> : null}
              <Text style={{ fontSize: 18, fontWeight: '800', color: c.text, letterSpacing: -0.3 }}>
                {professionLabel(p)}
              </Text>
            </View>
          );
        })}
      </View>
    </>
  );

  // The facts employers screen for, as small tags.
  const facts = [
    trades.includes('hvac') && (candidate.epa_608_types ?? []).length > 0
      ? formatWorkerEpa(candidate.epa_608_types)
      : null,
    ...(candidate.trade_licenses ?? []).map((l: string) => licenseLabel(l)),
    candidate.trade_role ? tv(candidate.trade_role) : null,
    candidate.trade_start_year ? formatTradeStart(candidate.trade_start_year) : null,
    availabilityTag(candidate.availability),
    travelTag(candidate.travel_radius_miles),
  ].filter(Boolean) as string[];

  const screening = [
    drivingTag(candidate.clean_driving_record, candidate.license_years),
    candidate.construction_experience ? t('trade.construction') : null,
    candidate.can_lift_50 ? t('trade.lift') : null,
    // Older profiles only have this.
    candidate.clean_driving_record == null && candidate.has_drivers_license
      ? t('discover.licenseTag')
      : null,
  ].filter(Boolean) as string[];

  const location = candidate.location ? (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5, marginTop: 12 }}>
      <MapPin size={15} color={c.textSecondary} strokeWidth={2} />
      <Text numberOfLines={1} style={[shared.note, { marginTop: 0, flex: 1, fontSize: 14 }]}>
        {candidate.location}
      </Text>
    </View>
  ) : null;

  // A short card only has room for a line or two of the person's note.
  const noteLines = cardHeight > 0 && cardHeight < VERY_TIGHT_CARD_HEIGHT ? 1 : 3;

  const brief = (
    <>
      {basics}

      {facts.length > 0 && (
        <View style={shared.tags}>
          {facts.slice(0, lean ? 3 : 5).map((f) => (
            <Tag key={f} text={f} />
          ))}
        </View>
      )}

      {location}

      {candidate.description && !lean ? (
        <Text numberOfLines={noteLines} style={shared.note}>
          {candidate.description}
        </Text>
      ) : null}
    </>
  );

  const details = (
    <>
      {basics}

      {facts.length > 0 && (
        <View style={shared.tags}>
          {facts.map((f) => (
            <Tag key={f} text={f} />
          ))}
        </View>
      )}

      {screening.length > 0 && (
        <>
          <Text style={[shared.sectionLabel, { marginTop: 18 }]}>{t('discover.goodToKnow')}</Text>
          <View style={[shared.tags, { marginTop: 8 }]}>
            {screening.map((f) => (
              <Tag key={f} text={f} />
            ))}
          </View>
        </>
      )}

      {location}

      {(candidate.open_schedules ?? []).length > 0 && (
        <>
          <Text style={[shared.sectionLabel, { marginTop: 18 }]}>{t('discover.openTo')}</Text>
          <View style={[shared.tags, { marginTop: 8 }]}>
            {candidate.open_schedules.map((s: string) => (
              <Tag key={s} text={s} />
            ))}
          </View>
        </>
      )}

      <Text style={[shared.sectionLabel, { marginTop: 18 }]}>{t('discover.about')}</Text>
      <Text style={[shared.note, { marginTop: 8 }]}>
        {candidate.description || t('discover.noDescription')}
      </Text>

      {candidate.resume_url ? (
        <>
          <Pressable
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              justifyContent: 'center',
              gap: 8,
              marginTop: 18,
              paddingVertical: 12,
              borderRadius: 14,
              borderWidth: 1,
              borderColor: c.borderStrong,
            }}
            onPress={() => setResumeOpen(true)}
            accessibilityRole="button"
          >
            <FileText size={18} color={c.text} strokeWidth={2.2} />
            <Text style={{ fontSize: 15, fontWeight: '700', color: c.text }}>
              {t('discover.viewResume')}
            </Text>
          </Pressable>
          <ResumeViewerModal
            visible={resumeOpen}
            url={candidate.resume_url}
            name={candidate.name}
            onClose={() => setResumeOpen(false)}
          />
        </>
      ) : null}
    </>
  );

  return (
    <ExpandableCard
      avatarUrl={candidate.avatar_url}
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
