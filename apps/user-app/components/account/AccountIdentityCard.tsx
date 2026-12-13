import React, { useEffect, useMemo, useState } from 'react';
import { View, Text, Image, StyleSheet, TouchableOpacity } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import type { Profile, UserRole } from '@repo/api';
import type { User } from '@supabase/supabase-js';
import { TactilePressable } from '../ui/TactilePressable';
import { RADII, type ShadowTokens, type ThemePalette } from '../../theme/tokens';
import { useAppTheme } from '../../theme/ThemeProvider';

export interface AccountIdentityCardProps {
  user: User | null;
  profile: Profile | null;
  isDevBypass?: boolean;
  onPressEditProfile: () => void;
}

interface RoleBadgeMeta {
  label: string;
  icon: keyof typeof Ionicons.glyphMap;
  bg: string;
  border: string;
  text: string;
}

function getRoleBadgeMeta(role: UserRole | undefined, colors: ThemePalette): RoleBadgeMeta {
  switch (role) {
    case 'SUPER_ADMIN':
      return {
        label: 'Super Admin',
        icon: 'ribbon',
        bg: colors.luxurySoft,
        border: colors.luxuryBorder,
        text: colors.luxuryAccent,
      };
    case 'ADMIN':
      return {
        label: 'Platform Admin',
        icon: 'shield-checkmark',
        bg: colors.luxurySoft,
        border: colors.luxuryBorder,
        text: colors.luxuryAccent,
      };
    case 'OWNER':
      return {
        label: 'Partner Owner',
        icon: 'business',
        bg: colors.successSoft,
        border: colors.successBorder,
        text: colors.success,
      };
    case 'USER':
    default:
      return {
        label: 'Verified Seeker',
        icon: 'shield-checkmark',
        bg: colors.brandSoft,
        border: colors.brandBorder,
        text: colors.brandPrimary,
      };
  }
}

export const AccountIdentityCard = React.memo<AccountIdentityCardProps>(
  function AccountIdentityCard({
    user,
    profile,
    isDevBypass = false,
    onPressEditProfile,
  }) {
    const { colors, shadows } = useAppTheme();
    const styles = useMemo(() => createStyles(colors, shadows), [colors, shadows]);
    const [avatarLoadError, setAvatarLoadError] = useState(false);

    const avatarUrl =
      profile !== null
        ? profile.avatar_url || null
        : typeof user?.user_metadata?.avatar_url === 'string'
          ? user.user_metadata.avatar_url
          : null;

    useEffect(() => {
      setAvatarLoadError(false);
    }, [avatarUrl]);

    if (!user && !isDevBypass) {
      return null;
    }

    const phone = user?.id
      ? user.phone?.trim() || profile?.phone_number?.trim() || null
      : profile?.phone_number?.trim() || null;
    const displayName =
      profile?.full_name?.trim() ||
      (typeof user?.user_metadata?.full_name === 'string' && user.user_metadata.full_name.trim()) ||
      phone ||
      'Concierge Member';
    const initial = (displayName.charAt(0) || 'U').toUpperCase();
    const roleMeta: RoleBadgeMeta =
      isDevBypass && !user
        ? {
            label: 'Dev Preview',
            icon: 'flask-outline',
            bg: colors.luxurySoft,
            border: colors.luxuryBorder,
            text: colors.luxuryAccent,
          }
        : getRoleBadgeMeta(profile?.role, colors);

    const memberSourceDate = profile?.created_at || user?.created_at;
    const memberYear = memberSourceDate
      ? new Date(memberSourceDate).getFullYear()
      : new Date().getFullYear();

    return (
      <View style={styles.card}>
        <View style={styles.signedTopRow}>
          <TouchableOpacity
            onPress={onPressEditProfile}
            activeOpacity={0.85}
            accessibilityRole="button"
            accessibilityLabel="Change profile photo or edit identity"
            style={styles.avatarTouch}
          >
            <View style={styles.avatarRing}>
              {avatarUrl && !avatarLoadError ? (
                <Image
                  source={{ uri: avatarUrl }}
                  style={styles.avatarImage}
                  fadeDuration={0}
                  onError={() => setAvatarLoadError(true)}
                />
              ) : (
                <View style={styles.avatarFallback}>
                  <Text style={styles.avatarInitial}>{initial}</Text>
                </View>
              )}
            </View>
            <View style={styles.cameraBadge}>
              <Ionicons name="camera" size={11} color={colors.brandForeground} />
            </View>
          </TouchableOpacity>

          <View style={styles.identityMetaCol}>
            <View style={styles.nameEditRow}>
              <Text style={styles.userName} numberOfLines={1}>
                {displayName}
              </Text>
              <TactilePressable
                onPress={onPressEditProfile}
                style={styles.editPill}
                accessibilityLabel="Edit profile"
              >
                <Ionicons
                  name="create-outline"
                  size={13}
                  color={colors.brandPrimary}
                  style={{ marginRight: 4 }}
                />
                <Text style={styles.editPillText}>Edit</Text>
              </TactilePressable>
            </View>

            {phone ? (
              <Text style={styles.userPhone} numberOfLines={1}>
                {phone}
              </Text>
            ) : (
              <Text style={styles.userPhone} numberOfLines={1}>
                Tap Edit to add verified mobile
              </Text>
            )}

            <View style={styles.badgesRow}>
              <View
                style={[
                  styles.rolePill,
                  { backgroundColor: roleMeta.bg, borderColor: roleMeta.border },
                ]}
              >
                <Ionicons
                  name={roleMeta.icon}
                  size={11}
                  color={roleMeta.text}
                  style={{ marginRight: 4 }}
                />
                <Text style={[styles.rolePillText, { color: roleMeta.text }]}>
                  {roleMeta.label}
                </Text>
              </View>
              <Text style={styles.memberSinceText}>Since {memberYear}</Text>
            </View>
          </View>
        </View>
      </View>
    );
  }
);

const createStyles = (colors: ThemePalette, shadows: ShadowTokens) =>
  StyleSheet.create({
    card: {
      backgroundColor: colors.surface,
      borderRadius: RADII.card,
      borderWidth: 1,
      borderColor: colors.borderHairline,
      padding: 16,
      marginBottom: 16,
      ...shadows.card,
    },
    signedTopRow: {
      flexDirection: 'row',
      alignItems: 'center',
    },
    avatarTouch: {
      position: 'relative',
      marginRight: 14,
    },
    avatarRing: {
      width: 68,
      height: 68,
      borderRadius: 34,
      padding: 2,
      borderWidth: 2,
      borderColor: colors.brandPrimary,
      backgroundColor: colors.surface,
      overflow: 'hidden',
    },
    avatarImage: {
      width: '100%',
      height: '100%',
      borderRadius: 32,
    },
    avatarFallback: {
      flex: 1,
      borderRadius: 32,
      backgroundColor: colors.brandPrimary,
      alignItems: 'center',
      justifyContent: 'center',
    },
    avatarInitial: {
      color: colors.brandForeground,
      fontSize: 25,
      fontWeight: '800',
    },
    cameraBadge: {
      position: 'absolute',
      bottom: -1,
      right: -1,
      width: 22,
      height: 22,
      borderRadius: 11,
      backgroundColor: colors.brandPrimary,
      borderWidth: 2,
      borderColor: colors.surface,
      alignItems: 'center',
      justifyContent: 'center',
    },
    identityMetaCol: {
      flex: 1,
      minWidth: 0,
    },
    nameEditRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: 8,
      marginBottom: 2,
    },
    userName: {
      flex: 1,
      fontSize: 18,
      fontWeight: '800',
      letterSpacing: -0.3,
      color: colors.inkPrimary,
    },
    editPill: {
      flexDirection: 'row',
      alignItems: 'center',
      paddingHorizontal: 10,
      paddingVertical: 5,
      borderRadius: RADII.pill,
      backgroundColor: colors.brandSoft,
      borderWidth: 1,
      borderColor: colors.brandBorder,
    },
    editPillText: {
      fontSize: 12,
      fontWeight: '700',
      color: colors.brandPrimary,
    },
    userPhone: {
      fontSize: 12.5,
      color: colors.inkMuted,
      marginBottom: 6,
    },
    badgesRow: {
      flexDirection: 'row',
      alignItems: 'center',
      flexWrap: 'wrap',
      gap: 8,
      marginTop: 4,
    },
    rolePill: {
      flexDirection: 'row',
      alignItems: 'center',
      borderWidth: 1,
      paddingHorizontal: 8,
      paddingVertical: 3,
      borderRadius: RADII.pill,
    },
    rolePillText: {
      fontSize: 11,
      fontWeight: '700',
    },
    memberSinceText: {
      fontSize: 11.5,
      fontWeight: '600',
      color: colors.inkMuted,
    },
  });
