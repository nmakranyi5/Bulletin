import { ArrowLeft, EyeOff, Flag } from 'lucide-react-native';
import { useEffect, useMemo, useState } from 'react';
import { Alert, FlatList, Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useTheme } from '../../../lib/app-theme';
import { useT } from '../../../lib/i18n';
import { supabase } from '../../../lib/supabase';
import { RefreshableEmpty } from '../../components/refreshable-empty';
import { useRefreshControl } from '../../hooks/use-refresh-control';
import { useSharedStyles } from '../../styles/shared';

type ChatLine = {
  at: string;
  side: 'reporter' | 'reported';
  body: string | null;
  deleted: boolean;
};

type Report = {
  id: string;
  created_at: string;
  status: string;
  reason: string;
  details: string | null;
  context: ChatLine[] | null;
  reporter_name: string | null;
  reporter_username: string | null;
  reported_id: string | null;
  reported_name: string | null;
  reported_username: string | null;
  reported_company: string | null;
  reported_is_recruiter: boolean;
  reported_hidden: boolean;
  reports_against: number;
};

const when = (iso: string) =>
  new Date(iso).toLocaleString(undefined, {
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });

// For reviewers (accounts with is_reviewer): reports people have sent, with the chat that was
// attached, and buttons to dismiss, mark handled, or hide the person from Discover.
export function ReviewReportsScreen({ onBack }: { onBack: () => void }) {
  const c = useTheme().colors;
  const shared = useSharedStyles();
  const t = useT();
  const local = useLocalStyles();
  const [view, setView] = useState<'open' | 'handled'>('open');
  const [items, setItems] = useState<Report[]>([]);
  const [loading, setLoading] = useState(true);
  const [chatOpen, setChatOpen] = useState<Record<string, boolean>>({});
  const [busyId, setBusyId] = useState<string | null>(null);

  const load = async (which: 'open' | 'handled' = view) => {
    const { data, error } = await supabase.rpc('list_reports', { p_handled: which === 'handled' });
    if (error) {
      Alert.alert(t('rep.couldNotLoad'), error.message);
    } else {
      setItems((data ?? []) as Report[]);
    }
    setLoading(false);
  };

  useEffect(() => {
    setLoading(true);
    load(view);
  }, [view]);

  const refreshControl = useRefreshControl(() => load(view));

  // Saves a decision; the report moves to the other tab, so it leaves this list.
  const decide = async (r: Report, status: 'open' | 'actioned' | 'dismissed') => {
    setBusyId(r.id);
    const { error } = await supabase.rpc('review_report', {
      p_report: r.id,
      p_status: status,
      p_hide: null,
    });
    setBusyId(null);
    if (error) {
      Alert.alert(t('rep.couldNotSave'), error.message);
      return;
    }
    setItems((prev) => prev.filter((x) => x.id !== r.id));
  };

  const toggleHide = (r: Report) => {
    const name = r.reported_name ?? t('safety.someone');
    const apply = async () => {
      setBusyId(r.id);
      const { error } = await supabase.rpc('review_report', {
        p_report: r.id,
        p_status: r.status,
        p_hide: !r.reported_hidden,
      });
      setBusyId(null);
      if (error) {
        Alert.alert(t('rep.couldNotSave'), error.message);
        return;
      }
      // Every report about this person shows the same state.
      setItems((prev) =>
        prev.map((x) =>
          x.reported_id === r.reported_id ? { ...x, reported_hidden: !r.reported_hidden } : x
        )
      );
    };
    if (r.reported_hidden) {
      apply();
      return;
    }
    Alert.alert(t('rep.hideTitle', { name }), t('rep.hideBody'), [
      { text: t('common.cancel'), style: 'cancel' },
      { text: t('rep.hide'), style: 'destructive', onPress: apply },
    ]);
  };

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
          <Text style={shared.chatHeaderName}>{t('rep.title')}</Text>
        </View>
      </View>

      <View style={[shared.subTabBar, local.tabs]}>
        {(['open', 'handled'] as const).map((v) => (
          <Pressable
            key={v}
            style={[shared.subTabItem, view === v && shared.subTabItemActive]}
            onPress={() => setView(v)}
            accessibilityRole="button"
          >
            <Text style={[shared.subTabText, view === v && shared.subTabTextActive]}>
              {v === 'open' ? t('rep.open') : t('rep.handled')}
            </Text>
          </Pressable>
        ))}
      </View>

      {loading ? (
        <View style={shared.emptyState}>
          <Text style={shared.emptySubtitle}>{t('common.loading')}</Text>
        </View>
      ) : items.length === 0 ? (
        <RefreshableEmpty refreshControl={refreshControl}>
          <View style={shared.emptyState}>
            <Flag size={48} color={c.muted} strokeWidth={1.5} />
            <Text style={shared.emptyTitle}>
              {view === 'open' ? t('rep.noneOpen') : t('rep.noneHandled')}
            </Text>
            <Text style={shared.emptySubtitle}>
              {view === 'open' ? t('rep.noneOpenHint') : t('rep.noneHandledHint')}
            </Text>
          </View>
        </RefreshableEmpty>
      ) : (
        <FlatList
          data={items}
          keyExtractor={(r) => r.id}
          refreshControl={refreshControl}
          contentContainerStyle={local.list}
          renderItem={({ item: r }) => {
            const lines = r.context ?? [];
            const shown = !!chatOpen[r.id];
            const busy = busyId === r.id;
            return (
              <View style={local.card}>
                <View style={local.titleRow}>
                  <Text style={local.reason}>{t(`safety.reason.${r.reason}` as any)}</Text>
                  <Text style={local.role}>{when(r.created_at)}</Text>
                </View>

                <Text style={local.name}>
                  {r.reported_name ?? t('interests.unknown')}
                  {r.reported_username ? ` · @${r.reported_username}` : ''}
                </Text>
                <Text style={local.fact}>
                  {r.reported_id === null
                    ? t('rep.removedPerson')
                    : (r.reported_is_recruiter ? t('rep.employer') : t('rep.seeker')) +
                      (r.reported_company ? ` · ${r.reported_company}` : '')}
                </Text>
                <Text style={[local.fact, r.reports_against > 1 && local.warn]}>
                  {r.reports_against > 1
                    ? t('rep.count', { count: r.reports_against })
                    : t('rep.countOne')}
                </Text>
                {r.reported_hidden && (
                  <View style={local.hiddenRow}>
                    <EyeOff size={14} color={c.textSecondary} strokeWidth={2.2} />
                    <Text style={local.fact}>{t('rep.hidden')}</Text>
                  </View>
                )}

                <Text style={local.fact}>
                  {t('rep.by', {
                    name:
                      (r.reporter_name ?? t('interests.unknown')) +
                      (r.reporter_username ? ` (@${r.reporter_username})` : ''),
                  })}
                </Text>

                <Text style={r.details ? local.details : local.noDetails}>
                  {r.details ?? t('rep.noDetails')}
                </Text>

                {lines.length > 0 && (
                  <>
                    <Pressable
                      onPress={() => setChatOpen((prev) => ({ ...prev, [r.id]: !shown }))}
                      accessibilityRole="button"
                    >
                      <Text style={local.link}>
                        {shown ? t('rep.hideChat') : t('rep.chat', { count: lines.length })}
                      </Text>
                    </Pressable>
                    {shown && (
                      <View style={local.chat}>
                        {lines.map((m, i) => (
                          <View key={i} style={local.chatLine}>
                            <Text style={local.chatWho}>
                              {m.side === 'reporter'
                                ? t('rep.chatReporter')
                                : t('rep.chatReported')}
                              {' · '}
                              {when(m.at)}
                            </Text>
                            <Text style={m.body ? local.chatBody : local.noDetails}>
                              {m.body ?? t('rep.chatDeleted')}
                            </Text>
                          </View>
                        ))}
                      </View>
                    )}
                  </>
                )}

                {r.reported_id !== null && (
                  <Pressable
                    style={[local.hideButton, busy && local.disabled]}
                    onPress={() => toggleHide(r)}
                    disabled={busy}
                    accessibilityRole="button"
                  >
                    <EyeOff size={16} color={c.text} strokeWidth={2.2} />
                    <Text style={local.hideText}>
                      {r.reported_hidden ? t('rep.unhide') : t('rep.hide')}
                    </Text>
                  </Pressable>
                )}

                {r.status === 'open' ? (
                  <View style={local.actions}>
                    <Pressable
                      style={[local.dismissButton, busy && local.disabled]}
                      onPress={() => decide(r, 'dismissed')}
                      disabled={busy}
                      accessibilityRole="button"
                    >
                      <Text style={local.dismissText}>{t('rep.dismiss')}</Text>
                    </Pressable>
                    <Pressable
                      style={[local.doneButton, busy && local.disabled]}
                      onPress={() => decide(r, 'actioned')}
                      disabled={busy}
                      accessibilityRole="button"
                    >
                      <Text style={local.doneText}>{t('rep.actioned')}</Text>
                    </Pressable>
                  </View>
                ) : (
                  <View style={local.actions}>
                    <Pressable
                      style={[local.dismissButton, busy && local.disabled]}
                      onPress={() => decide(r, 'open')}
                      disabled={busy}
                      accessibilityRole="button"
                    >
                      <Text style={local.dismissText}>{t('rep.reopen')}</Text>
                    </Pressable>
                  </View>
                )}
              </View>
            );
          }}
        />
      )}
    </SafeAreaView>
  );
}

function useLocalStyles() {
  const c = useTheme().colors;

  return useMemo(
    () =>
      StyleSheet.create({
        tabs: { marginHorizontal: 16, marginTop: 12 },
        list: { padding: 16, gap: 14, paddingBottom: 40 },
        card: {
          padding: 16,
          borderRadius: 20,
          backgroundColor: c.surface,
          borderWidth: 1,
          borderColor: c.border,
          gap: 8,
        },
        titleRow: {
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 8,
        },
        reason: { flex: 1, fontSize: 13, fontWeight: '800', color: c.danger, letterSpacing: 0.3 },
        role: { fontSize: 12, fontWeight: '600', color: c.textSecondary },
        name: { fontSize: 18, fontWeight: '800', color: c.text },
        fact: { fontSize: 14, color: c.textSecondary },
        warn: { color: c.danger, fontWeight: '700' },
        hiddenRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
        details: { marginTop: 4, fontSize: 15, lineHeight: 22, color: c.text },
        noDetails: { marginTop: 2, fontSize: 14, fontStyle: 'italic', color: c.textSecondary },
        link: { fontSize: 14, fontWeight: '700', color: c.text, textDecorationLine: 'underline' },
        chat: {
          padding: 12,
          borderRadius: 14,
          backgroundColor: c.surfaceAlt,
          gap: 10,
        },
        chatLine: { gap: 2 },
        chatWho: { fontSize: 12, fontWeight: '700', color: c.textSecondary },
        chatBody: { fontSize: 14, lineHeight: 20, color: c.text },
        hideButton: {
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'center',
          gap: 8,
          paddingVertical: 12,
          borderRadius: 14,
          backgroundColor: c.surfaceAlt,
          marginTop: 4,
        },
        hideText: { fontSize: 14, fontWeight: '700', color: c.text },
        actions: { flexDirection: 'row', gap: 10, marginTop: 2 },
        dismissButton: {
          flex: 1,
          alignItems: 'center',
          paddingVertical: 12,
          borderRadius: 14,
          borderWidth: 1,
          borderColor: c.borderStrong,
        },
        dismissText: { fontSize: 15, fontWeight: '700', color: c.text },
        doneButton: {
          flex: 1,
          alignItems: 'center',
          paddingVertical: 12,
          borderRadius: 14,
          backgroundColor: c.accent,
        },
        doneText: { fontSize: 15, fontWeight: '700', color: c.onAccent },
        disabled: { opacity: 0.5 },
      }),
    [c]
  );
}
