import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Image, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import Animated, {
  cancelAnimation,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useSegments } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useAuth } from '@repo/api';
import {
  addPropertyToCollection,
  useSavedCollections,
} from '../../services/savedCollectionsStore';
import {
  emitSavedToCollectionToast,
  subscribeCollectionPrompt,
  useSavedProperties,
  type CollectionPromptEvent,
} from '../../services/savedPropertiesStore';
import { getEffectiveProfileUserId } from '../../services/userProfileStore';
import type { PersistedSavedProperty } from '../../utils/localPersistence';
import { AssignCollectionModal, CreateCollectionModal } from './CollectionsStrip';
import { RADII, SPRINGS, type ShadowTokens, type ThemePalette } from '../../theme/tokens';
import { useAppTheme } from '../../theme/ThemeProvider';
import { triggerSelectionHaptic } from '../../utils/haptics';

const TOAST_DURATION_MS = 3600;

type ToastState = Extract<CollectionPromptEvent, { kind: 'toast' | 'action-toast' }>;

export const SavedCollectionPromptHost: React.FC = () => {
  const { colors, shadows, isDark } = useAppTheme();
  const styles = useMemo(() => createStyles(colors, shadows, isDark), [colors, shadows, isDark]);
  const insets = useSafeAreaInsets();
  const segments = useSegments();
  const { user } = useAuth();
  const effectiveUserId = getEffectiveProfileUserId(user?.id);
  const collections = useSavedCollections(effectiveUserId);
  const { items: savedHomes, unavailableIdSet } = useSavedProperties(effectiveUserId);

  const propertiesById = useMemo(() => {
    const map = new Map<string, PersistedSavedProperty>();
    for (const item of savedHomes) {
      map.set(String(item.id), item);
    }
    return map;
  }, [savedHomes]);

  const [toastEvent, setToastEvent] = useState<ToastState | null>(null);
  const [sheetTarget, setSheetTarget] = useState<{
    id: string;
    title?: string;
    propertyData?: PersistedSavedProperty | null;
    mode: 'quick' | 'multi';
    userId?: string | null;
  } | null>(null);
  const [createModalVisible, setCreateModalVisible] = useState(false);

  const pendingAssignRef = useRef<{
    id: string;
    title?: string;
    propertyData?: PersistedSavedProperty | null;
    userId?: string | null;
  } | null>(null);

  const translateY = useSharedValue(110);
  const opacity = useSharedValue(0);
  const hideTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const cleanupTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const modalHandoffTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const clearTimers = useCallback(() => {
    if (hideTimerRef.current) {
      clearTimeout(hideTimerRef.current);
      hideTimerRef.current = null;
    }
    if (cleanupTimerRef.current) {
      clearTimeout(cleanupTimerRef.current);
      cleanupTimerRef.current = null;
    }
  }, []);

  const dismissToast = useCallback(() => {
    clearTimers();
    translateY.value = withTiming(110, { duration: 190 });
    opacity.value = withTiming(0, { duration: 150 });
    cleanupTimerRef.current = setTimeout(() => {
      setToastEvent(null);
      cleanupTimerRef.current = null;
    }, 200);
  }, [clearTimers, opacity, translateY]);

  const showToast = useCallback(
    (event: ToastState) => {
      clearTimers();
      setToastEvent(event);
      translateY.value = 110;
      opacity.value = 0;
      translateY.value = withSpring(0, SPRINGS.snappy);
      opacity.value = withTiming(1, { duration: 180 });

      hideTimerRef.current = setTimeout(() => {
        dismissToast();
      }, TOAST_DURATION_MS);
    },
    [clearTimers, dismissToast, opacity, translateY]
  );

  useEffect(() => {
    const unsubscribe = subscribeCollectionPrompt((event) => {
      if (event.kind === 'toast' || event.kind === 'action-toast') {
        showToast(event);
        return;
      }

      clearTimers();
      setToastEvent(null);
      setSheetTarget({
        id: event.propertyId,
        title: event.propertyTitle,
        propertyData: event.propertyData ?? null,
        mode: event.mode,
        userId: event.userId ?? effectiveUserId,
      });
    });

    return () => {
      unsubscribe();
      clearTimers();
      if (modalHandoffTimerRef.current) {
        clearTimeout(modalHandoffTimerRef.current);
      }
      cancelAnimation(translateY);
      cancelAnimation(opacity);
    };
  }, [clearTimers, effectiveUserId, opacity, showToast, translateY]);

  const toastAnimatedStyle = useAnimatedStyle(() => ({
    opacity: opacity.value,
    transform: [{ translateY: translateY.value }],
  }));

  const routeRoot = segments[0] as string | undefined;
  const hasBottomChrome = routeRoot === '(tabs)' || routeRoot === 'property';
  const bottomOffset = Math.max(insets.bottom, 12) + (hasBottomChrome ? 84 : 16);

  const handlePressToastAction = () => {
    if (!toastEvent) return;
    if (toastEvent.kind === 'toast') {
      triggerSelectionHaptic();
      const target = {
        id: toastEvent.propertyId,
        title: toastEvent.propertyTitle,
        propertyData: toastEvent.propertyData ?? null,
        mode: 'quick' as const,
        userId: toastEvent.userId ?? effectiveUserId,
      };
      dismissToast();
      setSheetTarget(target);
      return;
    }

    if (toastEvent.onAction) {
      triggerSelectionHaptic();
      const cb = toastEvent.onAction;
      dismissToast();
      void cb();
    }
  };

  const handleCreateNewFromSheet = () => {
    const activeTarget = sheetTarget;
    pendingAssignRef.current = activeTarget
      ? {
          id: activeTarget.id,
          title: activeTarget.title,
          propertyData: activeTarget.propertyData,
          userId: activeTarget.userId,
        }
      : null;
    setSheetTarget(null);

    if (modalHandoffTimerRef.current) {
      clearTimeout(modalHandoffTimerRef.current);
    }
    modalHandoffTimerRef.current = setTimeout(() => {
      modalHandoffTimerRef.current = null;
      setCreateModalVisible(true);
    }, 260);
  };

  const activeUserId =
    sheetTarget?.userId ?? pendingAssignRef.current?.userId ?? effectiveUserId;

  return (
    <>
      {toastEvent ? (
        <Animated.View
          pointerEvents="box-none"
          style={[styles.toastWrap, { bottom: bottomOffset }, toastAnimatedStyle]}
        >
          <View style={styles.toastCard}>
            <View style={styles.toastThumbFrame}>
              {toastEvent.thumbnailUrl ? (
                <Image
                  source={{ uri: toastEvent.thumbnailUrl }}
                  style={styles.toastThumbImg}
                  resizeMode="cover"
                  fadeDuration={0}
                />
              ) : (
                <View style={styles.toastThumbFallback}>
                  <Ionicons name="bookmark" size={16} color={colors.executiveAccent} />
                </View>
              )}
            </View>

            <View style={styles.toastTextCol}>
              <Text style={styles.toastTitle} numberOfLines={1}>
                {toastEvent.kind === 'toast'
                  ? `Saved to ${toastEvent.collectionName}`
                  : toastEvent.title}
              </Text>
              {(toastEvent.kind === 'toast'
                ? toastEvent.propertyTitle
                : toastEvent.subtitle) ? (
                <Text style={styles.toastSub} numberOfLines={1}>
                  {toastEvent.kind === 'toast'
                    ? toastEvent.propertyTitle
                    : toastEvent.subtitle}
                </Text>
              ) : null}
            </View>

            {toastEvent.kind === 'toast' ||
            (toastEvent.actionLabel && toastEvent.onAction) ? (
              <TouchableOpacity
                style={styles.toastActionBtn}
                onPress={handlePressToastAction}
                activeOpacity={0.85}
                accessibilityRole="button"
                accessibilityLabel={
                  toastEvent.kind === 'toast'
                    ? 'Change saved collection'
                    : toastEvent.actionLabel
                }
              >
                <Text style={styles.toastActionText}>
                  {toastEvent.kind === 'toast'
                    ? 'Change'
                    : toastEvent.actionLabel}
                </Text>
              </TouchableOpacity>
            ) : null}
          </View>
        </Animated.View>
      ) : null}

      <AssignCollectionModal
        visible={Boolean(sheetTarget)}
        mode={sheetTarget?.mode ?? 'quick'}
        userId={activeUserId}
        propertyId={sheetTarget?.id ?? null}
        propertyTitle={sheetTarget?.title}
        propertyData={sheetTarget?.propertyData ?? null}
        collections={collections}
        propertiesById={propertiesById}
        unavailableIdSet={unavailableIdSet}
        onPressCreateNew={handleCreateNewFromSheet}
        onQuickSelected={(colId, colName) => {
          if (!sheetTarget) return;
          emitSavedToCollectionToast({
            userId: activeUserId,
            propertyOrId: sheetTarget.propertyData ?? sheetTarget.id,
            collectionId: colId,
            collectionName: colName,
          });
        }}
        onMultiSaved={(colId, colName) => {
          if (!sheetTarget || !colId || !colName) return;
          emitSavedToCollectionToast({
            userId: activeUserId,
            propertyOrId: sheetTarget.propertyData ?? sheetTarget.id,
            collectionId: colId,
            collectionName: colName,
          });
        }}
        onClose={() => setSheetTarget(null)}
      />

      <CreateCollectionModal
        visible={createModalVisible}
        userId={activeUserId}
        onCreated={async (created) => {
          const pending = pendingAssignRef.current;
          pendingAssignRef.current = null;
          if (pending?.id) {
            const uid = pending.userId ?? effectiveUserId;
            await addPropertyToCollection(uid, created.id, pending.id);
            emitSavedToCollectionToast({
              userId: uid,
              propertyOrId: pending.propertyData ?? pending.id,
              collectionId: created.id,
              collectionName: created.name,
            });
          }
        }}
        onClose={() => {
          pendingAssignRef.current = null;
          setCreateModalVisible(false);
        }}
      />
    </>
  );
};

const createStyles = (colors: ThemePalette, shadows: ShadowTokens, isDark: boolean) =>
  StyleSheet.create({
    toastWrap: {
      position: 'absolute',
      left: 16,
      right: 16,
      zIndex: 60,
    },
    toastCard: {
      flexDirection: 'row',
      alignItems: 'center',
      backgroundColor: colors.executiveBg,
      borderWidth: 1,
      borderColor: isDark ? colors.borderHairline : '#2A393F',
      borderRadius: 14,
      paddingHorizontal: 10,
      paddingVertical: 9,
      gap: 10,
      ...shadows.hero,
    },
    toastThumbFrame: {
      width: 48,
      height: 36,
      borderRadius: 8,
      overflow: 'hidden',
      backgroundColor: 'rgba(255, 255, 255, 0.1)',
      flexShrink: 0,
    },
    toastThumbImg: {
      width: '100%',
      height: '100%',
    },
    toastThumbFallback: {
      flex: 1,
      alignItems: 'center',
      justifyContent: 'center',
    },
    toastTextCol: {
      flex: 1,
      minWidth: 0,
    },
    toastTitle: {
      color: colors.executiveText,
      fontSize: 13.5,
      fontWeight: '700',
    },
    toastSub: {
      color: 'rgba(245, 244, 240, 0.72)',
      fontSize: 11.5,
      marginTop: 1,
    },
    toastActionBtn: {
      backgroundColor: colors.executiveAccent,
      paddingHorizontal: 14,
      paddingVertical: 7,
      borderRadius: RADII.pill,
      flexShrink: 0,
    },
    toastActionText: {
      color: '#0B1618',
      fontSize: 12.5,
      fontWeight: '800',
    },
  });
