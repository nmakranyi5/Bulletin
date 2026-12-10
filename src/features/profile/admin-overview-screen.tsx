import { ArrowLeft, ChevronDown, ChevronUp, Search, UserRound, Users } from 'lucide-react-native';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Alert, FlatList, Image, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useTheme } from '../../../lib/app-theme';
import { formatWorkerEpa } from '../../../lib/hvac';
import { localeTag, useT } from '../../../lib/i18n';
import { supabase } from '../../../lib/supabase';
import {
  availabilityLabel,
  cleanProfessions,
  isAvailability,
  licenseLabel,
  professionLabel,
} from '../../../lib/trades';
import { useRefreshControl } from '../../hooks/use-refresh-control';
import { useSharedStyles } from '../../styles/shared';

const PAGE = 40;
const FILTERS = [
  'all',
  'seekers',
  'employers',
  'pending',
  'unfinished',
  'hidden',
  'reported',
] as const;
type Filter = (typeof FILTERS)[number];

type Stats = {
  total: number;
  seekers: number;
  employers: number;
  employers_pending: number;
  not_finished: number;
  email_verified: number;
  new_7d: number;
  new_24h: number;
  interests: number;
  matches: number;
  messages: number;
  open_positions: number;
  open_reports: number;
};

type Person = {
  id: string;
  created_at: string | null;
  name: string | null;
  username: string | null;
  email: string | null;
  avatar_url: string | null;
  is_recruiter: boolean;
  onboarded: boolean;
  company_name: string | null;
  recruiter_title: string | null;
  company_size: string | null;
  work_types: string[] | null;
  licensed_insured: boolean | null;
  trade_role: string | null;
  professions: string[] | null;
  trade_licenses: string[] | null;
  epa_608_types: string[] | null;
  trade_start_year: number | null;
  availability: string | null;
  certifications: string | null;
  description: string | null;
  location: string | null;
  zip_code: string | null;
  employer_status: string | null;
  email_verified: boolean;
  phone_verified: boolean;
  hidden_from_discover: boolean;
  is_reviewer: boolean;
  interests_sent: number;
  interests_received: number;
  matches: number;
  messages_sent: number;
  open_positions: number;
  reports_against: number;
  total_count: number;
};

// For reviewers (accounts with is_reviewer): totals and everyone on the app, with what is public
// on their profile plus simple activity counts. Read-only; no emails, phones or message text.
export function AdminOverviewScreen({ onBack }: { onBack: () => void }) {
  const c = useTheme().colors;
  const shared = useSharedStyles();
  const t = useT();
  const local = useLocalStyles();
  const [stats, setStats] = useState<Stats | null>(null);
  const [people, setPeople] = useState<Person[]>([]);
  const [total, setTotal] = useState(0);
  const [filter, setFilter] = useState<Filter>('all');
  const [query, setQuery] = useState('');
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [open, setOpen] = useState<Record<string, boolean>>({});
  // Ignores answers to searches that were already replaced by a newer one.
  const latest = useRef(0);

  const loadStats = useCallback(async () => {
    const { data, error } = await supabase.rpc('admin_overview');
    if (error) {
      Alert.alert(t('admin.couldNotLoad'), error.message);
      return;
    }
    setStats(data as Stats);
  }, [t]);

  const loadPeople = useCallback(
    async (offset: number) => {
      const run = ++latest.current;
      const { data, error } = await supabase.rpc('admin_list_users', {
        p_search: search || null,
        p_filter: filter,
        p_limit: PAGE,
        p_offset: offset,
      });
      if (run !== latest.current) return;
      if (error) {
        Alert.alert(t('admin.couldNotLoad'), error.message);
      } else {
        const rows = (data ?? []) as Person[];
        setPeople((prev) => (offset === 0 ? rows : [...prev, ...rows]));
        setTotal(rows[0]?.total_count ?? (offset === 0 ? 0 : total));
      }
      setLoading(false);
      setLoadingMore(false);
    },
    [search, filter, t, total]
  );

  useEffect(() => {
    loadStats();
  }, []);

  // A pause in typing starts the search.
  useEffect(() => {
    const id = setTimeout(() => setSearch(query.trim()), 350);
    return () => clearTimeout(id);
  }, [query]);

  useEffect(() => {
    setLoading(true);
    loadPeople(0);
  }, [search, filter]);

  const refreshControl = useRefreshControl(async () => {
    await Promise.all([loadStats(), loadPeople(0)]);
  });

  const date = (iso: string | null) =>
    iso
      ? new Date(iso).toLocaleDateString(localeTag(), {
          year: 'numeric',
          month: 'short',
          day: 'numeric',
        })
      : '';

  const tiles: { key: string; label: string; value: number | undefined }[] = [
    { key: 'total', label: t('admin.stat.total'), value: stats?.total },
    { key: 'seekers', label: t('admin.stat.seekers'), value: stats?.seekers },
    { key: 'employers', label: t('admin.stat.employers'), value: stats?.employers },
    { key: 'pending', label: t('admin.stat.pending'), value: stats?.employers_pending },
    { key: 'new7', label: t('admin.stat.new7'), value: stats?.new_7d },
    { key: 'new24', label: t('admin.stat.new24'), value: stats?.new_24h },
    { key: 'verified', label: t('admin.stat.verified'), value: stats?.email_verified },
    { key: 'unfinished', label: t('admin.stat.unfinished'), value: stats?.not_finished },
    { key: 'positions', label: t('admin.stat.positions'), value: stats?.open_positions },
    { key: 'interests', label: t('admin.stat.interests'), value: stats?.interests },
    { key: 'matches', label: t('admin.stat.matches'), value: stats?.matches },
    { key: 'messages', label: t('admin.stat.messages'), value: stats?.messages },
    { key: 'reports', label: t('admin.stat.reports'), value: stats?.open_reports },
  ];

  const field = (label: string, value: string | null | undefined) =>
    value ? (
      <Text style={local.fact}>
        <Text style={local.factLabel}>{label}: </Text>
        {value}
      </Text>
    ) : null;

  const header = (
    <View>
      <View style={local.tiles}>
        {tiles.map((x) => (
          <View key={x.key} style={local.tile}>
            <Text style={local.tileValue}>{x.value ?? '–'}</Text>
            <Text style={local.tileLabel}>{x.label}</Text>
          </View>
        ))}
      </View>

      <View style={local.searchBox}>
        <Search size={18} color={c.muted} strokeWidth={2.2} />
        <TextInput
          style={local.searchInput}
          placeholder={t('admin.search')}
          placeholderTextColor={c.muted}
          value={query}
          onChangeText={setQuery}
          autoCapitalize="none"
          autoCorrect={false}
          returnKeyType="search"
          accessibilityLabel={t('admin.search')}
        />
      </View>

      <View style={local.chips} accessibilityRole="tablist">
        {FILTERS.map((f) => (
          <Pressable
            key={f}
            style={[local.chip, filter === f && local.chipOn]}
            onPress={() => setFilter(f)}
            accessibilityRole="tab"
            aria-selected={filter === f}
            hitSlop={{ top: 5, bottom: 5 }}
          >
            <Text style={[local.chipText, filter === f && local.chipTextOn]}>
              {t(`admin.filter.${f}` as any)}
            </Text>
          </Pressable>
        ))}
      </View>

      {!loading && people.length > 0 && (
        <Text style={local.count}>{t('admin.showing', { shown: people.length, total })}</Text>
      )}
    </View>
  );

  return (
    <SafeAreaView style={shared.simpleScreen}>
      <View style={shared.chatHeader}>
        <Pressable
          onPress={onBack}
          style={shared.chatBackButton}
          accessibilityRole="button"
          accessibilityLabel={t('ver.goBack')}
        >
          <ArrowLeft size={22} color={c.text} strokeWidth={2.2} />
        </Pressable>
        <View style={shared.chatHeaderInfo}>
          <Text style={shared.chatHeaderName}>{t('admin.title')}</Text>
        </View>
      </View>

      <FlatList
        data={people}
        keyExtractor={(p) => p.id}
        refreshControl={refreshControl}
        contentContainerStyle={local.list}
        keyboardShouldPersistTaps="handled"
        ListHeaderComponent={header}
        ListEmptyComponent={
          loading ? (
            <Text style={local.empty}>{t('common.loading')}</Text>
          ) : (
            <View style={local.emptyBox}>
              <Users size={44} color={c.muted} strokeWidth={1.5} />
              <Text style={shared.emptyTitle}>{t('admin.none')}</Text>
              <Text style={shared.emptySubtitle}>{t('admin.noneHint')}</Text>
            </View>
          )
        }
        ListFooterComponent={
          <View>
            {people.length < total && (
              <Pressable
                style={[local.moreButton, loadingMore && local.disabled]}
                onPress={() => {
                  setLoadingMore(true);
                  loadPeople(people.length);
                }}
                disabled={loadingMore}
                accessibilityRole="button"
              >
                <Text style={local.moreText}>
                  {loadingMore ? t('common.loading') : t('admin.more')}
                </Text>
              </Pressable>
            )}
            <Text style={local.privacy}>{t('admin.privacy')}</Text>
          </View>
        }
        renderItem={({ item: p }) => {
          const isOpen = !!open[p.id];
          const trades = cleanProfessions(p.professions).map((x) => professionLabel(x));
          const badges: string[] = [];
          if (p.is_reviewer) badges.push(t('admin.reviewer'));
          if (!p.onboarded) badges.push(t('admin.unfinished'));
          if (p.hidden_from_discover) badges.push(t('admin.hidden'));
          if (p.email_verified) badges.push(t('admin.emailVerified'));
          if (p.phone_verified) badges.push(t('admin.phoneVerified'));
          if (p.is_recruiter && p.employer_status) {
            badges.push(t(`admin.status.${p.employer_status}` as any));
          }
          return (
            <View style={local.card}>
              <Pressable
                style={local.cardTop}
                onPress={() => setOpen((prev) => ({ ...prev, [p.id]: !isOpen }))}
                accessibilityRole="button"
                aria-expanded={isOpen}
              >
                {p.avatar_url ? (
                  <Image source={{ uri: p.avatar_url }} style={local.avatar} />
                ) : (
                  <View style={[local.avatar, local.avatarEmpty]}>
                    <UserRound size={24} color={c.muted} strokeWidth={1.8} />
                  </View>
                )}
                <View style={local.cardInfo}>
                  <Text style={local.name} numberOfLines={1}>
                    {p.name ?? t('interests.unknown')}
                    {p.username ? `  @${p.username}` : ''}
                  </Text>
                  <Text style={local.fact} numberOfLines={1}>
                    {p.is_recruiter ? t('admin.employer') : t('admin.seeker')}
                    {p.is_recruiter && p.company_name ? ` · ${p.company_name}` : ''}
                    {!p.is_recruiter && trades.length ? ` · ${trades.join(', ')}` : ''}
                  </Text>
                  {p.email ? (
                    <Text style={local.small} numberOfLines={1} selectable>
                      {p.email}
                    </Text>
                  ) : null}
                  <Text style={local.small}>{t('admin.joined', { date: date(p.created_at) })}</Text>
                </View>
                {isOpen ? (
                  <ChevronUp size={18} color={c.muted} strokeWidth={2.2} />
                ) : (
                  <ChevronDown size={18} color={c.muted} strokeWidth={2.2} />
                )}
              </Pressable>

              {badges.length > 0 && (
                <View style={local.badges}>
                  {badges.map((b) => (
                    <View key={b} style={local.badge}>
                      <Text style={local.badgeText}>{b}</Text>
                    </View>
                  ))}
                </View>
              )}

              {isOpen && (
                <View style={local.details}>
                  {p.is_recruiter ? (
                    <>
                      {field(t('admin.f.company'), p.company_name)}
                      {field(t('admin.f.title'), p.recruiter_title)}
                      {field(t('admin.f.size'), p.company_size)}
                      {field(t('admin.f.work'), (p.work_types ?? []).join(', '))}
                      {p.licensed_insured !== null &&
                        field(
                          t('admin.f.licensed'),
                          p.licensed_insured ? t('admin.f.yes') : t('admin.f.no')
                        )}
                    </>
                  ) : (
                    <>
                      {field(t('admin.f.role'), p.trade_role)}
                      {field(t('admin.f.trades'), trades.join(', '))}
                      {field(
                        t('admin.f.licenses'),
                        (p.trade_licenses ?? []).map((l) => licenseLabel(l)).join(', ')
                      )}
                      {field(
                        t('admin.f.epa'),
                        (p.epa_608_types ?? []).length ? formatWorkerEpa(p.epa_608_types) : null
                      )}
                      {field(
                        t('admin.f.since'),
                        p.trade_start_year ? String(p.trade_start_year) : null
                      )}
                      {field(
                        t('admin.f.available'),
                        isAvailability(p.availability) ? availabilityLabel(p.availability) : null
                      )}
                      {field(t('admin.f.certs'), p.certifications)}
                    </>
                  )}
                  {field(t('admin.f.email'), p.email)}
                  {field(t('admin.f.location'), p.location)}
                  {field(t('admin.f.zip'), p.zip_code)}
                  {field(t('admin.f.about'), p.description)}

                  <Text style={local.activityTitle}>{t('admin.activity')}</Text>
                  <Text style={local.fact}>{t('admin.a.sent', { n: p.interests_sent })}</Text>
                  <Text style={local.fact}>
                    {t('admin.a.received', { n: p.interests_received })}
                  </Text>
                  <Text style={local.fact}>{t('admin.a.matches', { n: p.matches })}</Text>
                  <Text style={local.fact}>{t('admin.a.messages', { n: p.messages_sent })}</Text>
                  {p.is_recruiter && (
                    <Text style={local.fact}>
                      {t('admin.a.positions', { n: p.open_positions })}
                    </Text>
                  )}
                  <Text style={[local.fact, p.reports_against > 0 && local.warn]}>
                    {t('admin.a.reports', { n: p.reports_against })}
                  </Text>
                </View>
              )}
            </View>
          );
        }}
      />
    </SafeAreaView>
  );
}

function useLocalStyles() {
  const c = useTheme().colors;

  return useMemo(
    () =>
      StyleSheet.create({
        list: { padding: 16, gap: 12, paddingBottom: 40 },
        tiles: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 14 },
        tile: {
          width: '31.8%',
          padding: 12,
          borderRadius: 16,
          backgroundColor: c.surface,
          borderWidth: 1,
          borderColor: c.border,
        },
        tileValue: { fontSize: 22, fontWeight: '800', color: c.text },
        tileLabel: { fontSize: 12, fontWeight: '600', color: c.textSecondary, marginTop: 2 },
        searchBox: {
          flexDirection: 'row',
          alignItems: 'center',
          gap: 8,
          paddingHorizontal: 14,
          minHeight: 46,
          borderRadius: 14,
          backgroundColor: c.surface,
          borderWidth: 1,
          borderColor: c.border,
        },
        searchInput: { flex: 1, fontSize: 15, color: c.text, paddingVertical: 10 },
        chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 12 },
        chip: {
          paddingHorizontal: 12,
          paddingVertical: 8,
          borderRadius: 999,
          borderWidth: 1,
          borderColor: c.border,
          backgroundColor: c.surface,
        },
        chipOn: { backgroundColor: c.accent, borderColor: c.accent },
        chipText: { fontSize: 13, fontWeight: '700', color: c.text },
        chipTextOn: { color: c.onAccent },
        count: { fontSize: 13, color: c.textSecondary, marginTop: 14, marginBottom: 2 },
        card: {
          padding: 14,
          borderRadius: 18,
          backgroundColor: c.surface,
          borderWidth: 1,
          borderColor: c.border,
          gap: 10,
        },
        cardTop: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 48 },
        cardInfo: { flex: 1, gap: 2 },
        avatar: { width: 48, height: 48, borderRadius: 24 },
        avatarEmpty: {
          backgroundColor: c.surfaceAlt,
          alignItems: 'center',
          justifyContent: 'center',
        },
        name: { fontSize: 16, fontWeight: '800', color: c.text },
        fact: { fontSize: 14, color: c.textSecondary },
        factLabel: { fontWeight: '700', color: c.textStrong },
        small: { fontSize: 12, color: c.textSecondary },
        warn: { color: c.danger, fontWeight: '700' },
        badges: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
        badge: {
          paddingHorizontal: 9,
          paddingVertical: 4,
          borderRadius: 999,
          backgroundColor: c.surfaceAlt,
        },
        badgeText: { fontSize: 11.5, fontWeight: '700', color: c.textStrong },
        details: {
          gap: 4,
          paddingTop: 10,
          borderTopWidth: 1,
          borderTopColor: c.border,
        },
        activityTitle: {
          fontSize: 12,
          fontWeight: '800',
          letterSpacing: 0.6,
          color: c.textSecondary,
          textTransform: 'uppercase',
          marginTop: 10,
        },
        empty: { textAlign: 'center', color: c.textSecondary, paddingVertical: 30 },
        emptyBox: { alignItems: 'center', gap: 8, paddingVertical: 30 },
        moreButton: {
          marginTop: 6,
          minHeight: 46,
          borderRadius: 14,
          alignItems: 'center',
          justifyContent: 'center',
          backgroundColor: c.surfaceAlt,
        },
        moreText: { fontSize: 15, fontWeight: '700', color: c.text },
        disabled: { opacity: 0.5 },
        privacy: {
          fontSize: 12,
          lineHeight: 17,
          color: c.textSecondary,
          textAlign: 'center',
          marginTop: 18,
        },
      }),
    [c]
  );
}
