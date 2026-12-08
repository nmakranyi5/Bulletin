import {
  Archive,
  ArrowLeft,
  Ban,
  Check,
  CheckCheck,
  Flag,
  Pencil,
  Send,
  Trash2,
  X,
} from 'lucide-react-native';
import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Alert,
  FlatList,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useTheme } from '../../../lib/app-theme';
import { closeOutcome, isDeal } from '../../../lib/close-reasons';
import { formatDayLabel, formatTime, isSameDay, MessageStatus } from '../../../lib/chat';
import { ReplyRequest, formatHours, windowMsAt } from '../../../lib/reply-window';
import { timerStatusFor } from '../../../lib/response-timers';
import { parseServerTime } from '../../../lib/time';
import { supabase } from '../../../lib/supabase';
import { useSharedStyles } from '../../styles/shared';
import { Avatar } from '../../components/avatar';
import { TurnPill } from '../../components/turn-pill';
import { useNow } from '../../hooks/use-now';
import { useRefreshControl } from '../../hooks/use-refresh-control';
import { Match } from '../../types';
import { ReplyBanner } from './reply-banner';
import { ReplyWindowBar } from './reply-window-bar';
import { ReplyWindowModal } from './reply-window-modal';
import { useT } from '../../../lib/i18n';

export type ChatMessage = {
  id: string;
  text: string;
  fromMe: boolean;
  createdAt: string;
  readAt: string | null;
  editedAt: string | null;
  deletedAt: string | null;
  status: MessageStatus;
};

type ChatItem =
  | { type: 'day'; key: string; label: string }
  | { type: 'msg'; key: string; msg: ChatMessage; groupStart: boolean; showStatus: boolean };

export function ChatScreen({
  match,
  userId,
  onClose,
  onDelete,
  onViewProfile,
  onSafety,
  replyRequest,
  onRequestWindow,
  onRespondWindow,
  onBack,
}: {
  match: Match;
  userId: string;
  onClose: () => void;
  // Deletes an archived chat from your list.
  onDelete: () => void;
  // Opens the other person's full card.
  onViewProfile: () => void;
  // Report or block the other person.
  onSafety: () => void;
  // The open request to change this chat's reply time, if any.
  replyRequest?: ReplyRequest;
  // Ask for a different reply time; resolves true when sent.
  onRequestWindow: (hours: number) => Promise<boolean>;
  onRespondWindow: (accept: boolean) => void;
  onBack: () => void;
}) {
  const { colors: c, mode } = useTheme();
  const shared = useSharedStyles();
  const t = useT();
  const local = useLocalStyles();
  // Archived chats are read-only: no sending, editing, deleting or closing.
  const archived = match.status === 'closed';
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  // True once the history has loaded, so an empty chat isn't mistaken for "still loading".
  const [historyLoaded, setHistoryLoaded] = useState(false);
  const [changingWindow, setChangingWindow] = useState(false);
  const [draft, setDraft] = useState('');
  const [editingId, setEditingId] = useState<string | null>(null);
  const now = useNow();
  const listRef = useRef<FlatList<ChatItem>>(null);

  const markRead = () => {
    supabase.rpc('mark_messages_read', { p_interest_id: match.id }).then(() => {});
  };

  const toChat = (row: any): ChatMessage => ({
    id: row.id,
    text: row.body,
    fromMe: row.sender_id === userId,
    createdAt: row.created_at,
    readAt: row.read_at ?? null,
    editedAt: row.edited_at ?? null,
    deletedAt: row.deleted_at ?? null,
    status: row.read_at ? 'read' : 'sent',
  });

  // Loads the whole conversation. Used on open and by pull-to-refresh (e.g. if the live
  // connection dropped and messages were missed). Messages still being sent stay put.
  const alive = useRef(true);
  const loadMessages = async () => {
    const { data, error } = await supabase
      .from('messages')
      .select('id, sender_id, body, created_at, read_at, edited_at, deleted_at')
      .eq('interest_id', match.id)
      .order('created_at', { ascending: true });

    if (!alive.current) return;
    if (error) {
      Alert.alert(t('common.error'), error.message);
      return;
    }
    setHistoryLoaded(true);
    setMessages((prev) => [
      ...(data ?? []).map(toChat),
      ...prev.filter((m) => m.status === 'sending' || m.status === 'failed'),
    ]);
    markRead();
  };

  const refreshControl = useRefreshControl(loadMessages);

  useEffect(() => {
    alive.current = true;
    const upsert = (msg: ChatMessage) =>
      setMessages((prev) =>
        prev.some((m) => m.id === msg.id)
          ? prev.map((m) => (m.id === msg.id ? msg : m))
          : [...prev, msg]
      );

    loadMessages();

    const channel = supabase
      .channel(`messages:${match.id}`)
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'messages',
          filter: `interest_id=eq.${match.id}`,
        },
        (payload) => {
          const msg = toChat(payload.new);
          upsert(msg);
          // The chat is open, so anything from them is read immediately.
          if (!msg.fromMe) markRead();
        }
      )
      .on(
        'postgres_changes',
        {
          event: 'UPDATE',
          schema: 'public',
          table: 'messages',
          filter: `interest_id=eq.${match.id}`,
        },
        (payload) => upsert(toChat(payload.new))
      )
      .subscribe();

    return () => {
      alive.current = false;
      supabase.removeChannel(channel);
    };
  }, [match.id, userId]);

  const sendBody = async (body: string, tempId: string) => {
    const { data, error } = await supabase
      .from('messages')
      .insert({ interest_id: match.id, sender_id: userId, body })
      .select('id, sender_id, body, created_at, read_at, edited_at, deleted_at')
      .single();

    if (error || !data) {
      setMessages((prev) =>
        prev.map((m) => (m.id === tempId ? { ...m, status: 'failed' as const } : m))
      );
      return;
    }

    setMessages((prev) => {
      const real: ChatMessage = {
        id: data.id,
        text: data.body,
        fromMe: true,
        createdAt: data.created_at,
        readAt: data.read_at ?? null,
        editedAt: data.edited_at ?? null,
        deletedAt: data.deleted_at ?? null,
        status: data.read_at ? 'read' : 'sent',
      };
      // Realtime may have already delivered the real row.
      return prev.some((m) => m.id === data.id)
        ? prev.filter((m) => m.id !== tempId)
        : prev.map((m) => (m.id === tempId ? real : m));
    });
  };

  const patchMessage = (id: string, patch: Partial<ChatMessage>) =>
    setMessages((prev) => prev.map((m) => (m.id === id ? { ...m, ...patch } : m)));

  const cancelEdit = () => {
    setEditingId(null);
    setDraft('');
  };

  const saveEdit = async () => {
    const body = draft.trim();
    const target = messages.find((m) => m.id === editingId);
    if (!target || !body) return;

    cancelEdit();
    if (body === target.text) return;

    // Optimistic; roll back if the server refuses.
    patchMessage(target.id, { text: body, editedAt: new Date().toISOString() });
    const { error } = await supabase.rpc('edit_message', {
      p_message_id: target.id,
      p_body: body,
    });
    if (error) {
      patchMessage(target.id, { text: target.text, editedAt: target.editedAt });
      Alert.alert(t('chat.couldNotEdit'), error.message);
    }
  };

  const deleteMessage = (msg: ChatMessage) => {
    Alert.alert(t('chat.deleteTitle'), t('chat.deleteBody'), [
      { text: t('common.cancel'), style: 'cancel' },
      {
        text: t('common.delete'),
        style: 'destructive',
        onPress: async () => {
          if (editingId === msg.id) cancelEdit();
          patchMessage(msg.id, { deletedAt: new Date().toISOString() });
          const { error } = await supabase.rpc('delete_message', { p_message_id: msg.id });
          if (error) {
            patchMessage(msg.id, { deletedAt: null });
            Alert.alert(t('matches.couldNotDelete'), error.message);
          }
        },
      },
    ]);
  };

  // Long-press on one of your own sent messages.
  const openMessageMenu = (msg: ChatMessage) => {
    if (
      archived ||
      !msg.fromMe ||
      msg.deletedAt ||
      (msg.status !== 'sent' && msg.status !== 'read')
    )
      return;

    Alert.alert(t('chat.messageMenu'), undefined, [
      {
        text: t('chat.edit'),
        onPress: () => {
          setEditingId(msg.id);
          setDraft(msg.text);
        },
      },
      { text: t('common.delete'), style: 'destructive', onPress: () => deleteMessage(msg) },
      { text: t('common.cancel'), style: 'cancel' },
    ]);
  };

  const handleSend = () => {
    if (editingId) {
      saveEdit();
      return;
    }

    const body = draft.trim();
    if (!body) return;

    const tempId = `tmp-${Date.now()}`;
    setDraft('');
    setMessages((prev) => [
      ...prev,
      {
        id: tempId,
        text: body,
        fromMe: true,
        createdAt: new Date().toISOString(),
        readAt: null,
        editedAt: null,
        deletedAt: null,
        status: 'sending',
      },
    ]);
    sendBody(body, tempId);
  };

  const retry = (msg: ChatMessage) => {
    setMessages((prev) =>
      prev.map((m) => (m.id === msg.id ? { ...m, status: 'sending' as const } : m))
    );
    sendBody(msg.text, msg.id);
  };

  // The reply time in force right now.
  const currentWindowHours = Math.round(windowMsAt(match.windows, now, match.urgency) / 3_600_000);

  // Who owes a reply right now? Look at the unanswered run at the end of the chat: its
  // oldest live message started the clock. Sending/failed messages don't count yet.
  const awaiting = (() => {
    if (archived) return null;
    const last = messages[messages.length - 1];
    if (!last) {
      // Nobody has written yet: the clock runs from the match, on the recruiter.
      return historyLoaded && match.matchedAt
        ? {
            side: match.firstMoveMine ? ('responder' as const) : ('waiting' as const),
            since: match.matchedAt,
            firstMove: true,
          }
        : null;
    }
    let since: string | null = null;
    for (let k = messages.length - 1; k >= 0; k--) {
      const m = messages[k];
      if (m.fromMe !== last.fromMe) break;
      if (!m.deletedAt && m.status !== 'sending' && m.status !== 'failed') since = m.createdAt;
    }
    return since
      ? {
          side: last.fromMe ? ('waiting' as const) : ('responder' as const),
          since,
          firstMove: false,
        }
      : null;
  })();

  // Flatten into day separators + grouped bubbles; the status line sits under my latest message.
  const lastMineId = [...messages].reverse().find((m) => m.fromMe)?.id;
  const items: ChatItem[] = [];
  messages.forEach((msg, idx) => {
    const prev = messages[idx - 1];
    if (!prev || !isSameDay(prev.createdAt, msg.createdAt)) {
      items.push({ type: 'day', key: `day-${msg.id}`, label: formatDayLabel(msg.createdAt) });
    }
    const groupStart =
      !prev ||
      prev.fromMe !== msg.fromMe ||
      !isSameDay(prev.createdAt, msg.createdAt) ||
      parseServerTime(msg.createdAt).getTime() - parseServerTime(prev.createdAt).getTime() >
        5 * 60 * 1000;
    items.push({
      type: 'msg',
      key: msg.id,
      msg,
      groupStart,
      showStatus: msg.id === lastMineId,
    });
  });

  const statusLabel = (m: ChatMessage) =>
    m.status === 'sending'
      ? t('chat.sending')
      : m.status === 'failed'
        ? t('chat.notSent')
        : m.status === 'read' && m.readAt
          ? t('chat.readAt', { time: formatTime(m.readAt) })
          : t('chat.sent');

  return (
    <KeyboardAvoidingView
      style={local.chatContainer}
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      keyboardVerticalOffset={0}
    >
      <View style={shared.chatHeader}>
        <Pressable
          onPress={onBack}
          style={shared.chatBackButton}
          accessibilityRole="button"
          accessibilityLabel={t('common.back')}
        >
          <ArrowLeft size={22} color={c.text} strokeWidth={2.2} />
        </Pressable>

        <Pressable onPress={onViewProfile} style={local.headerProfile}>
          <Avatar uri={match.avatarUrl} size={38} framed />

          <View style={shared.chatHeaderInfo}>
            <View style={local.nameRow}>
              <Text numberOfLines={1} style={[shared.chatHeaderName, local.nameText]}>
                {match.name}
              </Text>
              {!archived && historyLoaded && (
                <TurnPill turn={awaiting?.side === 'responder' ? 'you' : 'them'} />
              )}
            </View>
            <Text numberOfLines={1} style={local.chatHeaderMeta}>
              {match.company ? `${match.position} · ${match.company}` : match.position}
            </Text>
          </View>
        </Pressable>

        <Pressable
          onPress={onSafety}
          hitSlop={10}
          style={shared.chatBackButton}
          accessibilityRole="button"
          accessibilityLabel={t('safety.open')}
        >
          <Flag size={19} color={c.textSecondary} strokeWidth={2.2} />
        </Pressable>
        {archived && (
          <Pressable
            onPress={onDelete}
            hitSlop={10}
            style={shared.chatBackButton}
            accessibilityRole="button"
            accessibilityLabel={t('a11y.deleteChat')}
          >
            <Trash2 size={20} color={c.danger} strokeWidth={2.2} />
          </Pressable>
        )}
        {!archived && (
          <Pressable
            onPress={onClose}
            hitSlop={10}
            style={shared.chatBackButton}
            accessibilityRole="button"
            accessibilityLabel={t('closeChat.submit')}
          >
            <X size={22} color={c.textSecondary} strokeWidth={2.2} />
          </Pressable>
        )}
      </View>

      {archived && (
        <View
          style={[local.archiveBanner, isDeal(match.closed?.reason) && local.archiveBannerDeal]}
        >
          <Archive
            size={16}
            color={isDeal(match.closed?.reason) ? c.green : c.textSecondary}
            strokeWidth={2.4}
          />
          <View style={local.archiveBannerInfo}>
            <Text style={local.archiveTitle}>
              {closeOutcome(match.closed?.reason)}
              {match.closed?.byMe
                ? t('chat.byYouSuffix')
                : t('chat.byNameSuffix', { name: match.name.split(' ')[0] })}
            </Text>
            {match.closed?.note ? (
              <Text style={local.archiveNote}>"{match.closed.note}"</Text>
            ) : null}
          </View>
        </View>
      )}

      {!archived && (
        <ReplyWindowBar
          hours={currentWindowHours}
          name={match.name}
          request={replyRequest}
          userId={userId}
          onChange={() => setChangingWindow(true)}
          onRespond={onRespondWindow}
        />
      )}

      {awaiting && (
        <ReplyBanner
          side={awaiting.side}
          firstMove={awaiting.firstMove}
          status={timerStatusFor(
            awaiting.since,
            windowMsAt(match.windows, awaiting.since, match.urgency),
            now
          )}
          name={match.name}
          windowLabel={formatHours(
            windowMsAt(match.windows, awaiting.since, match.urgency) / 3_600_000
          )}
        />
      )}

      <ReplyWindowModal
        visible={changingWindow}
        name={match.name.split(' ')[0]}
        urgent={match.urgency === 'urgent'}
        currentHours={currentWindowHours}
        onCancel={() => setChangingWindow(false)}
        onSubmit={async (hours) => {
          const sent = await onRequestWindow(hours);
          if (sent) setChangingWindow(false);
          return sent;
        }}
      />

      <FlatList
        ref={listRef}
        refreshControl={refreshControl}
        onContentSizeChange={() => listRef.current?.scrollToEnd({ animated: true })}
        data={items}
        keyExtractor={(item) => item.key}
        contentContainerStyle={local.chatMessages}
        keyboardShouldPersistTaps="handled"
        renderItem={({ item }) => {
          if (item.type === 'day') {
            return (
              <View style={local.chatDayWrap}>
                <Text style={local.chatDayText}>{item.label}</Text>
              </View>
            );
          }

          const { msg, groupStart, showStatus } = item;
          return (
            <View style={[local.chatRow, groupStart && local.chatRowGroupStart]}>
              <Pressable
                disabled={msg.status !== 'failed' && !(msg.fromMe && !msg.deletedAt)}
                onPress={() => msg.status === 'failed' && retry(msg)}
                onLongPress={() => openMessageMenu(msg)}
                style={[
                  local.chatBubble,
                  msg.deletedAt
                    ? [
                        local.chatBubbleDeleted,
                        { alignSelf: msg.fromMe ? 'flex-end' : 'flex-start' },
                      ]
                    : msg.fromMe
                      ? local.chatBubbleMine
                      : local.chatBubbleTheirs,
                  msg.status === 'sending' && { opacity: 0.6 },
                  msg.status === 'failed' && local.chatBubbleFailed,
                  msg.id === editingId && local.chatBubbleEditing,
                ]}
              >
                {msg.deletedAt ? (
                  <View style={local.deletedRow}>
                    <Ban size={14} color={c.muted} strokeWidth={2.2} />
                    <Text style={local.deletedText}>
                      {msg.fromMe ? t('chat.youDeleted') : t('chat.wasDeleted')}
                    </Text>
                  </View>
                ) : (
                  <Text style={[local.chatBubbleText, msg.fromMe && local.chatBubbleTextMine]}>
                    {msg.text}
                  </Text>
                )}
                <View style={local.chatMetaRow}>
                  <Text
                    style={[local.chatTime, msg.fromMe && !msg.deletedAt && local.chatTimeMine]}
                  >
                    {msg.editedAt && !msg.deletedAt ? t('chat.edited') : ''}
                    {formatTime(msg.createdAt)}
                  </Text>
                  {msg.fromMe &&
                    !msg.deletedAt &&
                    (msg.status === 'read' ? (
                      <CheckCheck
                        size={14}
                        color={mode === 'dark' ? c.blue : c.blueLight}
                        strokeWidth={2.4}
                      />
                    ) : msg.status === 'sent' ? (
                      <Check size={14} color={c.muted} strokeWidth={2.4} />
                    ) : null)}
                </View>
              </Pressable>

              {msg.fromMe && !msg.deletedAt && (showStatus || msg.status === 'failed') && (
                <Text style={[local.chatStatus, msg.status === 'failed' && local.chatStatusFailed]}>
                  {statusLabel(msg)}
                </Text>
              )}
            </View>
          );
        }}
        ListEmptyComponent={
          <Text style={local.chatEmptyText}>
            {archived
              ? t('chat.noMessagesSent')
              : t('chat.sayHelloTo', { name: match.name.split(' ')[0] })}
          </Text>
        }
      />

      {!archived && editingId && (
        <View style={local.editBar}>
          <Pencil size={14} color={c.textSecondary} strokeWidth={2.4} />
          <Text style={local.editBarText}>{t('chat.editing')}</Text>
          <Pressable
            onPress={cancelEdit}
            hitSlop={10}
            accessibilityRole="button"
            accessibilityLabel={t('a11y.cancelEdit')}
          >
            <X size={18} color={c.textSecondary} strokeWidth={2.4} />
          </Pressable>
        </View>
      )}

      {archived ? (
        <View style={local.archivedFooter}>
          <Text style={local.archivedFooterText}>{t('chat.archivedReadOnly')}</Text>
        </View>
      ) : (
        <View style={local.chatInputRow}>
          <TextInput
            style={local.chatInput}
            value={draft}
            onChangeText={setDraft}
            placeholder={t('chat.placeholder')}
            placeholderTextColor={c.muted}
            multiline
          />

          <Pressable
            style={[local.chatSendButton, !draft.trim() && local.chatSendButtonDisabled]}
            onPress={handleSend}
            disabled={!draft.trim()}
            accessibilityRole="button"
            accessibilityLabel={editingId ? t('chat.saveEdit') : t('chat.send')}
          >
            {editingId ? (
              <Check size={18} color={c.onAccent} strokeWidth={2.8} />
            ) : (
              <Send size={18} color={c.onAccent} strokeWidth={2.4} />
            )}
          </Pressable>
        </View>
      )}
    </KeyboardAvoidingView>
  );
}

function useLocalStyles() {
  const c = useTheme().colors;

  return useMemo(
    () =>
      StyleSheet.create({
        chatContainer: {
          flex: 1,
        },

        nameRow: {
          flexDirection: 'row',
          alignItems: 'center',
          gap: 8,
        },

        nameText: {
          flexShrink: 1,
        },

        headerProfile: {
          flex: 1,
          flexDirection: 'row',
          alignItems: 'center',
          gap: 12,
        },

        chatHeaderMeta: {
          marginTop: 1,
          fontSize: 12,
          color: c.textSecondary,
        },

        archiveBanner: {
          flexDirection: 'row',
          alignItems: 'flex-start',
          gap: 10,
          paddingHorizontal: 16,
          paddingVertical: 10,
          backgroundColor: c.surfaceAlt,
        },

        archiveBannerDeal: {
          borderBottomWidth: 2,
          borderBottomColor: c.green,
        },

        archiveBannerInfo: {
          flex: 1,
        },

        archiveTitle: {
          fontSize: 13,
          fontWeight: '700',
          color: c.text,
        },

        archiveNote: {
          marginTop: 2,
          fontSize: 13,
          fontStyle: 'italic',
          color: c.textSecondary,
        },

        archivedFooter: {
          paddingVertical: 14,
          alignItems: 'center',
          borderTopWidth: 1,
          borderTopColor: c.border,
          backgroundColor: c.surface,
        },

        archivedFooterText: {
          fontSize: 13,
          color: c.muted,
        },

        chatMessages: {
          width: '100%',
          maxWidth: 820,
          alignSelf: 'center',
          paddingHorizontal: 16,
          paddingVertical: 14,
          gap: 2,
          flexGrow: 1,
        },

        chatBubble: {
          maxWidth: '78%',
          paddingHorizontal: 14,
          paddingVertical: 10,
          borderRadius: 18,
        },

        chatBubbleMine: {
          alignSelf: 'flex-end',
          backgroundColor: c.accent,
          borderBottomRightRadius: 4,
        },

        chatBubbleTheirs: {
          alignSelf: 'flex-start',
          backgroundColor: c.surface,
          borderWidth: 1,
          borderColor: c.border,
          borderBottomLeftRadius: 4,
        },

        chatRow: {
          gap: 3,
        },

        chatRowGroupStart: {
          marginTop: 8,
        },

        chatDayWrap: {
          alignSelf: 'center',
          marginVertical: 10,
          paddingHorizontal: 12,
          paddingVertical: 4,
          borderRadius: 12,
          backgroundColor: c.surfaceAlt,
        },

        chatDayText: {
          fontSize: 11,
          fontWeight: '700',
          color: c.textSecondary,
        },

        chatMetaRow: {
          flexDirection: 'row',
          alignItems: 'center',
          alignSelf: 'flex-end',
          gap: 4,
          marginTop: 3,
        },

        chatTime: {
          fontSize: 10,
          color: c.muted,
        },

        chatTimeMine: {
          color: c.muted,
        },

        chatBubbleDeleted: {
          backgroundColor: 'transparent',
          borderWidth: 1,
          borderColor: c.border,
          borderStyle: 'dashed',
        },

        chatBubbleEditing: {
          borderWidth: 2,
          borderColor: c.blue,
        },

        deletedRow: {
          flexDirection: 'row',
          alignItems: 'center',
          gap: 6,
        },

        deletedText: {
          fontSize: 14,
          fontStyle: 'italic',
          color: c.muted,
        },

        editBar: {
          flexDirection: 'row',
          alignItems: 'center',
          gap: 8,
          paddingHorizontal: 16,
          paddingVertical: 8,
          backgroundColor: c.surfaceAlt,
        },

        editBarText: {
          flex: 1,
          fontSize: 13,
          fontWeight: '600',
          color: c.textSecondary,
        },

        chatBubbleFailed: {
          borderWidth: 1,
          borderColor: c.danger,
        },

        chatStatus: {
          alignSelf: 'flex-end',
          fontSize: 11,
          color: c.textSecondary,
        },

        chatStatusFailed: {
          color: c.danger,
          fontWeight: '600',
        },

        chatBubbleText: {
          fontSize: 15,
          lineHeight: 20,
          color: c.text,
        },

        chatBubbleTextMine: {
          color: c.onAccent,
        },

        chatEmptyText: {
          textAlign: 'center',
          marginTop: 40,
          fontSize: 14,
          color: c.muted,
        },

        chatInputRow: {
          flexDirection: 'row',
          alignItems: 'flex-end',
          gap: 10,
          paddingHorizontal: 16,
          paddingVertical: 10,
          borderTopWidth: 1,
          borderTopColor: c.border,
          backgroundColor: c.surface,
        },

        chatInput: {
          flex: 1,
          maxHeight: 100,
          paddingHorizontal: 14,
          paddingVertical: 10,
          borderRadius: 20,
          backgroundColor: c.surfaceAlt,
          fontSize: 15,
          color: c.text,
        },

        chatSendButton: {
          width: 38,
          height: 38,
          borderRadius: 19,
          backgroundColor: c.accent,
          alignItems: 'center',
          justifyContent: 'center',
        },

        chatSendButtonDisabled: {
          backgroundColor: c.disabled,
        },
      }),
    [c]
  );
}
