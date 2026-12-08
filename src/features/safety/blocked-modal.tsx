import { X } from 'lucide-react-native';
import { useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';

import { useTheme } from '../../../lib/app-theme';
import { useT } from '../../../lib/i18n';
import { Avatar } from '../../components/avatar';
import { BlockedPerson, fetchBlockedPeople, unblockUser } from './safety';

// Profile > Settings > Blocked people: see who you blocked and undo it.
export function BlockedModal({
  visible,
  onClose,
  onChanged,
}: {
  visible: boolean;
  onClose: () => void;
  onChanged: () => void;
}) {
  const t = useT();
  const c = useTheme().colors;
  const local = useLocalStyles();
  const [people, setPeople] = useState<BlockedPerson[] | null>(null);
  const [failed, setFailed] = useState<string | null>(null);

  const load = async () => {
    setFailed(null);
    const list = await fetchBlockedPeople();
    if (typeof list === 'string') {
      setFailed(list);
      setPeople([]);
    } else {
      setPeople(list);
    }
  };

  useEffect(() => {
    if (visible) {
      setPeople(null);
      load();
    }
  }, [visible]);

  const confirmUnblock = (p: BlockedPerson) => {
    const name = p.name || p.username || t('safety.someone');
    Alert.alert(t('safety.unblockTitle', { name }), t('safety.unblockBody'), [
      { text: t('common.cancel'), style: 'cancel' },
      {
        text: t('safety.unblock'),
        onPress: async () => {
          const error = await unblockUser(p.id);
          if (error) {
            Alert.alert(t('common.error'), error);
            return;
          }
          setPeople((prev) => (prev ?? []).filter((x) => x.id !== p.id));
          onChanged();
        },
      },
    ]);
  };

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <View style={local.overlay}>
        <View style={local.card}>
          <View style={local.header}>
            <Text style={local.title}>{t('safety.blockedPeople')}</Text>
            <Pressable
              onPress={onClose}
              hitSlop={10}
              accessibilityRole="button"
              accessibilityLabel={t('common.close')}
            >
              <X size={22} color={c.textSecondary} strokeWidth={2.2} />
            </Pressable>
          </View>

          {people === null ? (
            <View style={local.empty}>
              <ActivityIndicator color={c.muted} />
            </View>
          ) : people.length === 0 ? (
            <View style={local.empty}>
              <Text style={local.emptyText}>
                {failed ? t('common.error') : t('safety.blockedEmpty')}
              </Text>
              {failed ? <Text style={local.errorDetail}>{failed}</Text> : null}
            </View>
          ) : (
            <ScrollView showsVerticalScrollIndicator={false}>
              {people.map((p) => (
                <View key={p.id} style={local.row}>
                  <Avatar uri={p.avatar_url} size={40} />
                  <View style={local.rowInfo}>
                    <Text style={local.name} numberOfLines={1}>
                      {p.company_name || p.name || t('safety.someone')}
                    </Text>
                    {p.username ? (
                      <Text style={local.username} numberOfLines={1}>
                        @{p.username}
                      </Text>
                    ) : null}
                  </View>
                  <Pressable
                    style={local.unblock}
                    onPress={() => confirmUnblock(p)}
                    accessibilityRole="button"
                  >
                    <Text style={local.unblockText}>{t('safety.unblock')}</Text>
                  </Pressable>
                </View>
              ))}
            </ScrollView>
          )}
        </View>
      </View>
    </Modal>
  );
}

function useLocalStyles() {
  const c = useTheme().colors;

  return useMemo(
    () =>
      StyleSheet.create({
        overlay: {
          flex: 1,
          backgroundColor: 'rgba(0,0,0,0.5)',
          alignItems: 'center',
          justifyContent: 'center',
          paddingHorizontal: 20,
          paddingVertical: 40,
        },
        card: {
          width: '100%',
          maxWidth: 420,
          maxHeight: '100%',
          backgroundColor: c.surface,
          borderRadius: 24,
          borderWidth: 1,
          borderColor: c.border,
          padding: 18,
        },
        header: {
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'space-between',
          marginBottom: 8,
        },
        title: { fontSize: 20, fontWeight: '800', letterSpacing: -0.4, color: c.text },
        empty: { paddingVertical: 28, alignItems: 'center' },
        errorDetail: { marginTop: 8, fontSize: 12, color: c.muted, textAlign: 'center' },
        emptyText: { fontSize: 15, color: c.textSecondary, textAlign: 'center' },
        row: {
          flexDirection: 'row',
          alignItems: 'center',
          gap: 12,
          paddingVertical: 12,
          borderTopWidth: 1,
          borderTopColor: c.border,
        },
        rowInfo: { flex: 1 },
        name: { fontSize: 16, fontWeight: '700', color: c.text },
        username: { marginTop: 1, fontSize: 13, color: c.textSecondary },
        unblock: {
          paddingHorizontal: 14,
          paddingVertical: 8,
          borderRadius: 18,
          borderWidth: 1,
          borderColor: c.borderStrong,
        },
        unblockText: { fontSize: 14, fontWeight: '700', color: c.text },
      }),
    [c]
  );
}
