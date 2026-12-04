import { ArrowLeft, ArrowRight } from 'lucide-react-native';
import { useMemo } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { useTheme } from '../../../lib/app-theme';
import { useT } from '../../../lib/i18n';
import { TimerChip } from '../../components/timer-chip';

const HOUR = 3_600_000;

// The tutorial's speech bubble. Plain words, one idea per step, and a clear "what to do now".
export function GuestHint({
  step,
  total,
  onSkip,
  onPrimary,
  primaryLabel,
  note,
}: {
  // 0-based
  step: number;
  total: number;
  onSkip: () => void;
  // Steps 3 and 4 have a button to close the hint; steps 1 and 2 wait for the person to swipe.
  onPrimary?: () => void;
  primaryLabel?: string;
  // A short extra line above the title (e.g. what swiping right does in the real app).
  note?: string;
}) {
  const t = useT();
  const c = useTheme().colors;
  const local = useLocalStyles();
  const n = step + 1;

  return (
    <View style={local.bubble}>
      <View style={local.topRow}>
        <View style={local.stepPill}>
          <Text style={local.stepText}>{t('guest.hint.step', { step: n, total })}</Text>
        </View>
        <Pressable onPress={onSkip} hitSlop={10} accessibilityRole="button">
          <Text style={local.skip}>{t('guest.skip')}</Text>
        </Pressable>
      </View>

      {note ? <Text style={local.note}>{note}</Text> : null}
      <Text style={local.title}>{t(`guest.hint${n}.title`)}</Text>
      <Text style={local.body}>{t(`guest.hint${n}.body`)}</Text>

      {n === 1 && (
        <View style={local.legend}>
          <View style={[local.legendChip, { borderColor: c.danger }]}>
            <ArrowLeft size={14} color={c.danger} strokeWidth={2.8} />
            <Text style={[local.legendText, { color: c.danger }]}>{t('guest.hint1.left')}</Text>
          </View>
          <View style={[local.legendChip, { borderColor: c.green }]}>
            <Text style={[local.legendText, { color: c.green }]}>{t('guest.hint1.right')}</Text>
            <ArrowRight size={14} color={c.green} strokeWidth={2.8} />
          </View>
        </View>
      )}

      {n === 3 && (
        <View style={local.timers}>
          <View>
            <Text style={local.timerLabel}>{t('guest.hint3.ok')}</Text>
            <TimerChip side="waiting" status={{ state: 'ok', remainingMs: 23 * HOUR, dueAt: 0 }} />
          </View>
          <View>
            <Text style={local.timerLabel}>{t('guest.hint3.late')}</Text>
            <TimerChip
              side="waiting"
              status={{ state: 'overdue', remainingMs: -3 * HOUR, dueAt: 0 }}
            />
          </View>
        </View>
      )}

      {onPrimary && (
        <Pressable style={local.primary} onPress={onPrimary} accessibilityRole="button">
          <Text style={local.primaryText}>{primaryLabel}</Text>
        </Pressable>
      )}
    </View>
  );
}

function useLocalStyles() {
  const c = useTheme().colors;

  return useMemo(
    () =>
      StyleSheet.create({
        bubble: {
          marginHorizontal: 18,
          marginBottom: 4,
          padding: 14,
          borderRadius: 18,
          backgroundColor: c.surface,
          borderWidth: 1.5,
          borderColor: c.accent,
        },
        topRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
        stepPill: {
          paddingHorizontal: 9,
          paddingVertical: 3,
          borderRadius: 10,
          backgroundColor: c.accent,
        },
        stepText: { fontSize: 11, fontWeight: '800', color: c.onAccent },
        note: { marginTop: 8, fontSize: 12, fontStyle: 'italic', color: c.textSecondary },
        skip: { fontSize: 12, fontWeight: '600', color: c.textSecondary },
        title: {
          marginTop: 6,
          fontSize: 18,
          fontWeight: '900',
          letterSpacing: -0.4,
          color: c.text,
        },
        body: { marginTop: 4, fontSize: 14, lineHeight: 20, color: c.textSecondary },
        legend: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 10 },
        legendChip: {
          flexDirection: 'row',
          alignItems: 'center',
          gap: 5,
          paddingHorizontal: 10,
          paddingVertical: 6,
          borderRadius: 14,
          borderWidth: 1.5,
        },
        legendText: { fontSize: 12, fontWeight: '800' },
        timers: { flexDirection: 'row', flexWrap: 'wrap', gap: 14, marginTop: 8 },
        timerLabel: { fontSize: 11, fontWeight: '700', color: c.textSecondary },
        primary: {
          marginTop: 12,
          paddingVertical: 11,
          borderRadius: 12,
          alignItems: 'center',
          backgroundColor: c.accent,
        },
        primaryText: { fontSize: 15, fontWeight: '800', color: c.onAccent },
      }),
    [c]
  );
}
