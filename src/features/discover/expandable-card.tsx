import { ChevronDown, ChevronUp, Flag, UserRound, X } from 'lucide-react-native';
import { ReactNode, useMemo } from 'react';
import { Image, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useTheme } from '../../../lib/app-theme';
import { useCardHeight, useIsCompact, VERY_TIGHT_CARD_HEIGHT } from '../../hooks/use-compact';
import { useSharedStyles } from '../../styles/shared';
import { useT } from '../../../lib/i18n';

// Discover card frame. Collapsed: hero + a brief rundown + a "tap for details" hint.
// Expanded: compact header + the full profile in a scrollable area.
// Expanding is triggered by a tap gesture on the card (see use-swipe-deck);
// collapsing is explicit (header or the "Show less" button).
export function ExpandableCard({
  avatarUrl,
  info,
  expanded,
  modal = false,
  onCollapse,
  onExpand,
  onSafety,
  brief,
  details,
  lean = false,
}: {
  avatarUrl?: string | null;
  info: ReactNode;
  expanded: boolean;
  // In the profile popup the header carries a close button and there's no "Show less".
  modal?: boolean;
  onCollapse?: () => void;
  // Keyboard and screen-reader way to open the details (the card itself opens on a tap gesture).
  onExpand?: () => void;
  // Shows a flag button in the expanded header that opens report / block.
  onSafety?: () => void;
  brief: ReactNode;
  details: ReactNode;
  // Guest preview: a shorter photo area so the key details have room.
  lean?: boolean;
}) {
  const c = useTheme().colors;
  const shared = useSharedStyles();
  const t = useT();
  const local = useLocalStyles();
  const compact = useIsCompact();
  const cardHeight = useCardHeight();
  // No room left for the "Tap for details" row on very short cards.
  const showHint = !(cardHeight > 0 && cardHeight < VERY_TIGHT_CARD_HEIGHT);

  if (!expanded) {
    return (
      <>
        {compact ? (
          // Short screens: a compact header row leaves room for the rundown.
          <View style={local.compactHero}>
            {avatarUrl ? (
              <Image source={{ uri: avatarUrl }} style={local.compactAvatar} />
            ) : (
              <UserRound size={48} color={c.muted} strokeWidth={1.5} />
            )}
            <View style={local.compactInfo}>{info}</View>
          </View>
        ) : (
          // Lean (guest) cards size the photo area to what's in it, so the icon is never squeezed.
          <View
            style={[
              shared.profileSection,
              lean && {
                height: undefined,
                flexShrink: 0,
                justifyContent: 'center',
                paddingTop: 22,
              },
            ]}
          >
            {avatarUrl ? (
              <Image
                source={{ uri: avatarUrl }}
                style={lean ? local.leanAvatar : shared.cardAvatarPreview}
              />
            ) : (
              <View style={{ flexShrink: 0 }}>
                <UserRound size={lean ? 52 : 92} color={c.muted} strokeWidth={1.5} />
              </View>
            )}
            <View style={shared.profileInfo}>{info}</View>
          </View>
        )}

        <View style={[shared.content, compact && local.contentCompact]}>
          {brief}

          {showHint && (
            <Pressable
              style={local.hintRow}
              onPress={onExpand}
              disabled={!onExpand}
              accessibilityRole={onExpand ? 'button' : undefined}
              accessibilityLabel={onExpand ? t('discover.tapDetails') : undefined}
            >
              <Text style={local.hintText}>{t('discover.tapDetails')}</Text>
              <ChevronDown size={16} color={c.muted} strokeWidth={2.4} />
            </Pressable>
          )}
        </View>
      </>
    );
  }

  return (
    <>
      <Pressable style={local.compactHero} onPress={onCollapse}>
        {avatarUrl ? (
          <Image source={{ uri: avatarUrl }} style={local.compactAvatar} />
        ) : (
          <UserRound size={48} color={c.muted} strokeWidth={1.5} />
        )}
        <View style={local.compactInfo}>{info}</View>
        {onSafety && (
          <Pressable
            style={local.closeButton}
            onPress={onSafety}
            hitSlop={8}
            accessibilityRole="button"
            accessibilityLabel={t('safety.open')}
          >
            <Flag size={16} color={c.textSecondary} strokeWidth={2.4} />
          </Pressable>
        )}
        {modal ? (
          <View style={local.closeButton}>
            <X size={18} color={c.text} strokeWidth={2.4} />
          </View>
        ) : (
          <ChevronUp size={20} color={c.textSecondary} strokeWidth={2.4} />
        )}
      </Pressable>

      <ScrollView
        // In the popup the card is only as tall as its content (up to the screen).
        style={modal ? local.scrollFit : local.scroll}
        contentContainerStyle={local.detailsContent}
        showsVerticalScrollIndicator={false}
      >
        {details}

        {!modal && (
          <Pressable style={local.showLess} onPress={onCollapse}>
            <Text style={local.showLessText}>{t('discover.showLess')}</Text>
            <ChevronUp size={16} color={c.textSecondary} strokeWidth={2.4} />
          </Pressable>
        )}
      </ScrollView>
    </>
  );
}

function useLocalStyles() {
  const c = useTheme().colors;

  return useMemo(
    () =>
      StyleSheet.create({
        hintRow: {
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'center',
          gap: 4,
          marginTop: 'auto',
          paddingTop: 12,
        },

        hintText: {
          fontSize: 13,
          fontWeight: '600',
          color: c.muted,
        },

        compactHero: {
          flexDirection: 'row',
          alignItems: 'center',
          gap: 12,
          paddingHorizontal: 18,
          paddingVertical: 14,
          backgroundColor: c.border,
        },

        leanAvatar: {
          width: 52,
          height: 52,
          borderRadius: 26,
          flexShrink: 0,
        },

        compactAvatar: {
          width: 48,
          height: 48,
          borderRadius: 24,
        },

        contentCompact: {
          padding: 16,
          paddingTop: 14,
        },

        compactInfo: {
          flex: 1,
        },

        scrollFit: {
          flexGrow: 0,
          flexShrink: 1,
        },

        scroll: {
          flex: 1,
        },

        detailsContent: {
          padding: 22,
          paddingBottom: 28,
        },

        closeButton: {
          width: 32,
          height: 32,
          borderRadius: 16,
          alignItems: 'center',
          justifyContent: 'center',
          backgroundColor: c.surface,
        },

        showLess: {
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'center',
          gap: 4,
          marginTop: 24,
          paddingVertical: 10,
        },

        showLessText: {
          fontSize: 13,
          fontWeight: '600',
          color: c.textSecondary,
        },
      }),
    [c]
  );
}
