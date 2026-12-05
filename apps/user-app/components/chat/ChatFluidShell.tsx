import React, { useMemo } from 'react';
import {
  View,
  Text,
  Image,
  TouchableOpacity,
  StyleSheet,
  StatusBar,
  Platform,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import {
  getMessageAttachments,
  type ChatMessage,
  type Conversation,
} from '@repo/api';
import { CHAT_THEMES, type ChatThemeConfig, type ChatThemeId } from './chatThemes';
import { COLORS, RADII } from '../../theme/tokens';
import { formatINRCompact } from '../../utils/currency';
import { formatTime12h } from '../../utils/fastDateFormat';

const DEFAULT_AVATAR =
  'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=180&q=80';
const DEFAULT_PROP_THUMB =
  'https://images.unsplash.com/photo-1512917774080-9991f1c4c750?w=240&q=80';

const GROUP_WINDOW_MS = 5 * 60 * 1000;
const SHELL_PREVIEW_COUNT = 10;

interface ChatMessageShimmerProps {
  theme: ChatThemeConfig;
}

const SHIMMER_ROWS: ReadonlyArray<{ isUser: boolean; widthPct: `${number}%`; height: number }> = [
  { isUser: false, widthPct: '66%', height: 42 },
  { isUser: true, widthPct: '52%', height: 38 },
  { isUser: false, widthPct: '74%', height: 56 },
  { isUser: true, widthPct: '62%', height: 42 },
  { isUser: true, widthPct: '38%', height: 36 },
];

/**
 * Lightweight static theme-matched chat bubble placeholders shown while
 * an uncached cold thread finishes fetching its latest 25 messages.
 */
export const ChatMessageShimmer: React.FC<ChatMessageShimmerProps> = React.memo(
  function ChatMessageShimmer({ theme }) {
    const incomingBg = theme.isDark
      ? 'rgba(30, 41, 59, 0.78)'
      : 'rgba(255, 255, 255, 0.84)';
    const outgoingBg = theme.isDark
      ? 'rgba(225, 29, 72, 0.24)'
      : 'rgba(225, 29, 72, 0.14)';

    return (
      <View style={styles.shimmerStack}>
        {SHIMMER_ROWS.map((row, idx) => (
          <View
            key={idx}
            style={[
              styles.shimmerRow,
              row.isUser ? styles.bubbleRowRight : styles.bubbleRowLeft,
            ]}
          >
            <View
              style={[
                styles.shimmerBubble,
                {
                  width: row.widthPct,
                  height: row.height,
                  backgroundColor: row.isUser ? outgoingBg : incomingBg,
                  borderColor: row.isUser ? 'transparent' : theme.incomingBorder,
                },
              ]}
            />
          </View>
        ))}
      </View>
    );
  }
);

function getShellPreviewLabel(msg: ChatMessage): string {
  const text = (msg.text || '').trim();
  const attachments = getMessageAttachments(msg);
  if (text && attachments.length === 0) return text;
  if (attachments.length > 0) {
    const first = attachments[0];
    const tag =
      first.type === 'IMAGE'
        ? attachments.length > 1
          ? `${attachments.length} Photos`
          : 'Photo'
        : first.type === 'AUDIO'
          ? 'Voice note'
          : first.file_name || 'Document';
    return text ? `${tag} · ${text}` : tag;
  }
  return '';
}

export interface ChatFluidShellProps {
  thread: Conversation | null;
  currentUserId?: string | null;
  messages: ChatMessage[];
  isLoadingMessages: boolean;
  themeId: ChatThemeId;
  onBack: () => void;
}

/**
 * Featherweight Frame-1 Chat Shell:
 * Renders immediately on tap with zero heavy media/SVG/Blur/ScrollView/TextInput
 * overhead so the chat UI opens on Frame 1 while ChatThreadBody hydrates behind it.
 */
export const ChatFluidShell: React.FC<ChatFluidShellProps> = React.memo(
  function ChatFluidShell({
    thread,
    currentUserId,
    messages,
    isLoadingMessages,
    themeId,
    onBack,
  }) {
    const insets = useSafeAreaInsets();
    const theme = CHAT_THEMES[themeId] || CHAT_THEMES.atelier;
    const restingBottom = insets.bottom > 0 ? insets.bottom + 8 : 12;

    const isBuyer = thread?.buyer_id === currentUserId;
    const other = isBuyer ? thread?.owner : thread?.buyer;
    const rawName = other?.full_name?.trim();
    const otherName =
      rawName || (thread ? (isBuyer ? 'Property Owner' : 'Home Seeker') : 'Loading chat...');
    const rawRole = isBuyer ? 'Verified Owner' : 'Prospective Buyer';
    const otherSubtitle = thread
      ? rawRole.toLowerCase() === otherName.toLowerCase()
        ? 'Direct Concierge'
        : rawRole
      : 'Connecting...';
    const otherAvatar = other?.avatar_url || DEFAULT_AVATAR;

    const propPrice = (thread?.properties as any)?.price;
    const formattedPrice =
      typeof propPrice === 'number' && propPrice > 0 ? formatINRCompact(propPrice) : null;
    const propThumb = thread?.properties?.property_media?.[0]?.url || DEFAULT_PROP_THUMB;
    const hasProperty = Boolean(thread?.properties);

    const previewSlice = useMemo(() => {
      if (!messages || messages.length === 0) return [];
      const slice = messages.slice(-SHELL_PREVIEW_COUNT);
      return slice.map((msg, idx) => {
        const prev = idx > 0 ? slice[idx - 1] : null;
        const next = idx < slice.length - 1 ? slice[idx + 1] : null;
        const isUser = Boolean(currentUserId && msg.sender_id === currentUserId);

        const currMs = msg.created_at ? new Date(msg.created_at).getTime() : 0;
        const prevMs = prev?.created_at ? new Date(prev.created_at).getTime() : 0;
        const nextMs = next?.created_at ? new Date(next.created_at).getTime() : 0;

        const isFirstInGroup =
          !prev ||
          prev.sender_id !== msg.sender_id ||
          Math.abs(currMs - prevMs) > GROUP_WINDOW_MS;
        const isLastInGroup =
          !next ||
          next.sender_id !== msg.sender_id ||
          Math.abs(nextMs - currMs) > GROUP_WINDOW_MS;

        return {
          key: msg.client_temp_id || msg.id || `shell-${idx}`,
          label: getShellPreviewLabel(msg),
          isUser,
          isFirstInGroup,
          isLastInGroup,
          time: idx === slice.length - 1 ? formatTime12h(msg.created_at) : '',
        };
      });
    }, [messages, currentUserId]);

    const bodyBottomPad = restingBottom + 78;

    return (
      <View style={[styles.root, { backgroundColor: theme.headerSolid }]}>
        <StatusBar barStyle={theme.isDark ? 'light-content' : 'dark-content'} />

        {/* 1. Person-First Solid Header */}
        <View
          style={[
            styles.headerWrap,
            {
              paddingTop: insets.top,
              backgroundColor: theme.headerSolid,
              borderBottomColor: theme.isDark
                ? 'rgba(255, 255, 255, 0.08)'
                : 'rgba(15, 23, 42, 0.07)',
            },
          ]}
        >
          <View style={styles.headerRow}>
            <TouchableOpacity
              style={[
                styles.backBtn,
                theme.isDark && { backgroundColor: 'rgba(255,255,255,0.10)' },
              ]}
              activeOpacity={0.75}
              onPress={onBack}
              accessibilityRole="button"
              accessibilityLabel="Back to messages"
            >
              <Ionicons
                name="chevron-back"
                size={21}
                color={theme.isDark ? '#f8fafc' : COLORS.inkPrimary}
              />
            </TouchableOpacity>

            <View style={styles.headerCenter}>
              <View style={styles.avatarWrap}>
                <Image
                  source={{ uri: otherAvatar }}
                  fadeDuration={0}
                  style={styles.avatar}
                />
                <View style={[styles.liveDot, { borderColor: theme.headerSolid }]} />
              </View>

              <View style={styles.titleCol}>
                <Text
                  style={[
                    styles.headerName,
                    { color: theme.isDark ? '#f8fafc' : COLORS.inkPrimary },
                  ]}
                  numberOfLines={1}
                >
                  {otherName}
                </Text>
                <Text style={[styles.headerSub, { color: theme.metaText }]} numberOfLines={1}>
                  {otherSubtitle}
                </Text>
              </View>
            </View>

            <View style={styles.headerActions}>
              <View
                style={[
                  styles.whatsappPlaceholder,
                  theme.isDark && styles.actionDark,
                ]}
              >
                <Ionicons name="logo-whatsapp" size={19} color="#94a3b8" />
              </View>
              <View
                style={[
                  styles.menuPlaceholder,
                  theme.isDark && styles.actionDark,
                ]}
              >
                <Ionicons
                  name="ellipsis-vertical"
                  size={18}
                  color={theme.isDark ? '#f8fafc' : COLORS.inkPrimary}
                />
              </View>
            </View>
          </View>
        </View>

        {/* 2. Body Area */}
        <View style={[styles.bodyClip, { backgroundColor: theme.canvasBg }]}>
          {hasProperty && thread?.properties && (
            <View
              style={[
                styles.propertyCard,
                {
                  backgroundColor: theme.headerSolid,
                  borderBottomColor: theme.isDark
                    ? 'rgba(255, 255, 255, 0.08)'
                    : 'rgba(15, 23, 42, 0.08)',
                },
              ]}
            >
              <View style={styles.propertyRow}>
                <Image
                  source={{ uri: propThumb }}
                  fadeDuration={0}
                  style={[
                    styles.propertyThumb,
                    theme.isDark && { borderColor: 'rgba(255, 255, 255, 0.12)' },
                  ]}
                />
                <View style={styles.propertyInfo}>
                  <Text
                    style={[
                      styles.propertyTitle,
                      { color: theme.isDark ? '#f8fafc' : COLORS.inkPrimary },
                    ]}
                    numberOfLines={2}
                  >
                    {thread.properties.title}
                  </Text>
                  <Text
                    style={[styles.propertyAddress, { color: theme.metaText }]}
                    numberOfLines={1}
                  >
                    {thread.properties.address || 'Verified luxury residence'}
                  </Text>
                  <Text style={styles.propertyPrice} numberOfLines={1}>
                    {formattedPrice || 'Price on request'}
                  </Text>
                </View>
                <Ionicons name="chevron-forward" size={18} color={theme.metaText} />
              </View>
              <View style={styles.pullHandleWrap}>
                <View
                  style={[
                    styles.pullHandle,
                    {
                      backgroundColor: theme.isDark
                        ? 'rgba(255, 255, 255, 0.24)'
                        : 'rgba(15, 23, 42, 0.16)',
                    },
                  ]}
                />
              </View>
            </View>
          )}

          <View
            style={[
              styles.previewViewport,
              previewSlice.length > 0 && previewSlice.length <= 5
                ? styles.previewViewportTop
                : styles.previewViewportBottom,
              { paddingBottom: bodyBottomPad },
            ]}
          >
            {previewSlice.length > 0 ? (
              <View style={styles.previewMessagesStack}>
                {previewSlice.length <= 5 && (
                  <View
                    style={[
                      styles.shellSafetyPill,
                      theme.isDark && styles.shellSafetyPillDark,
                    ]}
                  >
                    <Ionicons
                      name="shield-checkmark-outline"
                      size={14}
                      color={theme.isDark ? '#fbbf24' : '#b45309'}
                      style={{ marginRight: 7, marginTop: 1 }}
                    />
                    <Text
                      style={[
                        styles.shellSafetyText,
                        theme.isDark && styles.shellSafetyTextDark,
                      ]}
                    >
                      Stay safe: Avoid sharing personal details or making advance payments without verification.
                    </Text>
                  </View>
                )}
                {previewSlice.map((row) => {
                  const cornerStyle = row.isUser
                    ? {
                        borderTopRightRadius: row.isFirstInGroup ? 20 : 10,
                        borderBottomRightRadius: row.isLastInGroup ? 6 : 10,
                      }
                    : {
                        borderTopLeftRadius: row.isFirstInGroup ? 20 : 10,
                        borderBottomLeftRadius: row.isLastInGroup ? 6 : 10,
                      };

                  return (
                    <View key={row.key}>
                      <View
                        style={[
                          styles.bubbleRow,
                          row.isUser ? styles.bubbleRowRight : styles.bubbleRowLeft,
                          { marginTop: row.isFirstInGroup ? 10 : 3 },
                        ]}
                      >
                        <View
                          style={[
                            styles.bubble,
                            row.isUser
                              ? {
                                  backgroundColor: theme.outgoingBubbleBg,
                                  borderWidth: 1,
                                  borderColor: theme.outgoingBorder,
                                }
                              : {
                                  backgroundColor: theme.incomingBubbleBg,
                                  borderWidth: 1,
                                  borderColor: theme.incomingBorder,
                                },
                            cornerStyle,
                          ]}
                        >
                          <Text
                            style={[
                              styles.bubbleText,
                              { color: row.isUser ? '#ffffff' : theme.incomingText },
                            ]}
                          >
                            {row.label}
                          </Text>
                        </View>
                      </View>
                      {row.time ? (
                        <Text
                          style={[
                            styles.shellMetaTime,
                            {
                              color: theme.metaText,
                              textAlign: row.isUser ? 'right' : 'left',
                            },
                          ]}
                        >
                          {row.time}
                        </Text>
                      ) : null}
                    </View>
                  );
                })}
              </View>
            ) : isLoadingMessages ? (
              <ChatMessageShimmer theme={theme} />
            ) : null}
          </View>

          {/* 3. Resting Composer Capsule Shell */}
          <View
            style={[
              styles.composerWrap,
              {
                paddingBottom: restingBottom,
                backgroundColor: theme.mistSolid,
              },
            ]}
          >
            <View
              style={[
                styles.composerCapsule,
                {
                  backgroundColor: theme.isDark
                    ? 'rgba(30, 41, 59, 0.96)'
                    : 'rgba(255, 255, 255, 0.97)',
                  borderColor: theme.isDark
                    ? 'rgba(255, 255, 255, 0.16)'
                    : 'rgba(15, 23, 42, 0.08)',
                },
              ]}
            >
              <View
                style={[
                  styles.attachBtn,
                  theme.isDark && { backgroundColor: 'rgba(255,255,255,0.10)' },
                ]}
              >
                <Ionicons
                  name="add"
                  size={22}
                  color={theme.isDark ? '#f8fafc' : COLORS.inkPrimary}
                />
              </View>
              <View style={styles.templatesBtn}>
                <Ionicons name="sparkles-outline" size={17} color={COLORS.brandRose} />
              </View>
              <Text
                style={[
                  styles.composerPlaceholder,
                  { color: theme.isDark ? '#94a3b8' : COLORS.inkSubtle },
                ]}
              >
                Message...
              </Text>
              <View style={styles.micBtn}>
                <Ionicons name="mic" size={20} color={COLORS.brandRose} />
              </View>
            </View>
          </View>
        </View>
      </View>
    );
  }
);

export default ChatFluidShell;

const styles = StyleSheet.create({
  root: {
    flex: 1,
  },
  headerWrap: {
    zIndex: 22,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  headerRow: {
    height: 58,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    gap: 8,
  },
  backBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: 'rgba(15, 23, 42, 0.055)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerCenter: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 9,
  },
  avatarWrap: {
    width: 40,
    height: 40,
    position: 'relative',
  },
  avatar: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: COLORS.surfaceSubtle,
    borderWidth: 1,
    borderColor: 'rgba(15, 23, 42, 0.08)',
  },
  liveDot: {
    position: 'absolute',
    bottom: 0,
    right: 0,
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: COLORS.emerald,
    borderWidth: 1.5,
  },
  titleCol: {
    flex: 1,
    justifyContent: 'center',
  },
  headerName: {
    fontSize: 15,
    fontWeight: '700',
    letterSpacing: -0.2,
  },
  headerSub: {
    fontSize: 12,
    fontWeight: '500',
    marginTop: 1,
  },
  headerActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  whatsappPlaceholder: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: '#f1f5f9',
    borderWidth: 1,
    borderColor: 'rgba(15, 23, 42, 0.08)',
    alignItems: 'center',
    justifyContent: 'center',
    opacity: 0.7,
  },
  menuPlaceholder: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: 'rgba(15, 23, 42, 0.055)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  actionDark: {
    backgroundColor: 'rgba(255, 255, 255, 0.08)',
    borderColor: 'rgba(255, 255, 255, 0.12)',
  },
  bodyClip: {
    flex: 1,
    overflow: 'hidden',
    position: 'relative',
  },
  propertyCard: {
    borderBottomWidth: StyleSheet.hairlineWidth,
    zIndex: 18,
    shadowColor: '#0f172a',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.06,
    shadowRadius: 12,
    elevation: 4,
  },
  propertyRow: {
    height: 88,
    paddingHorizontal: 14,
    paddingTop: 4,
    flexDirection: 'row',
    alignItems: 'center',
  },
  propertyThumb: {
    width: 84,
    height: 64,
    borderRadius: 13,
    backgroundColor: COLORS.surfaceSubtle,
    borderWidth: 1,
    borderColor: 'rgba(15, 23, 42, 0.06)',
  },
  propertyInfo: {
    flex: 1,
    marginHorizontal: 12,
    justifyContent: 'center',
  },
  propertyTitle: {
    fontSize: 14,
    lineHeight: 18,
    fontWeight: '700',
  },
  propertyAddress: {
    fontSize: 11.5,
    fontWeight: '500',
    marginTop: 2,
  },
  propertyPrice: {
    fontSize: 13.5,
    fontWeight: '800',
    color: COLORS.brandRose,
    marginTop: 3,
  },
  pullHandleWrap: {
    height: 16,
    alignItems: 'center',
    justifyContent: 'center',
    paddingBottom: 3,
  },
  pullHandle: {
    width: 34,
    height: 3.5,
    borderRadius: 2,
  },
  previewViewport: {
    flex: 1,
    paddingHorizontal: 14,
  },
  previewViewportTop: {
    justifyContent: 'flex-start',
    paddingTop: 12,
  },
  previewViewportBottom: {
    justifyContent: 'flex-end',
  },
  shellSafetyPill: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    backgroundColor: 'rgba(255, 251, 240, 0.94)',
    borderWidth: 1,
    borderColor: 'rgba(217, 119, 6, 0.24)',
    borderRadius: 16,
    paddingHorizontal: 13,
    paddingVertical: 8,
    alignSelf: 'center',
    maxWidth: '94%',
    marginBottom: 10,
  },
  shellSafetyPillDark: {
    backgroundColor: 'rgba(30, 41, 59, 0.90)',
    borderColor: 'rgba(251, 191, 36, 0.28)',
  },
  shellSafetyText: {
    flexShrink: 1,
    fontSize: 11.5,
    lineHeight: 16,
    color: '#78350f',
    fontWeight: '500',
  },
  shellSafetyTextDark: {
    color: '#fde68a',
  },
  previewMessagesStack: {
    justifyContent: 'flex-end',
  },
  bubbleRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
  },
  bubbleRowRight: {
    justifyContent: 'flex-end',
  },
  bubbleRowLeft: {
    justifyContent: 'flex-start',
  },
  bubble: {
    maxWidth: '80%',
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 20,
  },
  bubbleText: {
    fontSize: 15,
    lineHeight: 21,
  },
  shellMetaTime: {
    marginTop: 3,
    marginBottom: 2,
    paddingHorizontal: 4,
    fontSize: 11,
    fontWeight: '500',
  },
  shimmerStack: {
    gap: 10,
    paddingBottom: 8,
  },
  shimmerRow: {
    flexDirection: 'row',
  },
  shimmerBubble: {
    borderRadius: 20,
    borderWidth: 1,
  },
  composerWrap: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    paddingTop: 10,
  },
  composerCapsule: {
    marginHorizontal: 14,
    minHeight: 52,
    borderRadius: 28,
    borderWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 7,
    paddingVertical: 6,
    gap: 5,
    shadowColor: '#0f172a',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.1,
    shadowRadius: 18,
    elevation: 9,
  },
  attachBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: COLORS.surfaceSubtle,
    alignItems: 'center',
    justifyContent: 'center',
  },
  templatesBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: COLORS.brandRoseSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  composerPlaceholder: {
    flex: 1,
    paddingHorizontal: 8,
    fontSize: 15,
    lineHeight: 20,
    fontWeight: Platform.OS === 'ios' ? '400' : '400',
  },
  micBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: COLORS.brandRoseSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
