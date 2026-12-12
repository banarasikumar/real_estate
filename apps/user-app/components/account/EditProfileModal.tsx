import React, { useEffect, useMemo, useState } from 'react';
import {
  Modal,
  View,
  Text,
  TextInput,
  Image,
  TouchableOpacity,
  StyleSheet,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  ActivityIndicator,
  Alert,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import * as ImagePicker from 'expo-image-picker';
import { manipulateAsync, SaveFormat } from 'expo-image-manipulator';
import { File } from 'expo-file-system';
import { Ionicons } from '@expo/vector-icons';
import type { Profile } from '@repo/api';
import type { User } from '@supabase/supabase-js';
import {
  removeUserAvatar,
  saveUserProfile,
  updateUserAvatar,
} from '../../services/userProfileStore';
import { RADII, type ThemePalette } from '../../theme/tokens';
import { useAppTheme } from '../../theme/ThemeProvider';
import { triggerSelectionHaptic, triggerSuccessHaptic } from '../../utils/haptics';

export interface EditProfileModalProps {
  visible: boolean;
  user: User | null;
  profile: Profile | null;
  onClose: () => void;
}

export const EditProfileModal: React.FC<EditProfileModalProps> = ({
  visible,
  user,
  profile,
  onClose,
}) => {
  const { colors } = useAppTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);

  const [fullName, setFullName] = useState('');
  const [phoneNumber, setPhoneNumber] = useState('');
  const [saving, setSaving] = useState(false);
  const [uploadingAvatar, setUploadingAvatar] = useState(false);
  const [feedback, setFeedback] = useState<{
    type: 'error' | 'success';
    message: string;
  } | null>(null);

  const currentAvatarUrl =
    profile?.avatar_url ||
    (typeof user?.user_metadata?.avatar_url === 'string'
      ? user.user_metadata.avatar_url
      : null);

  useEffect(() => {
    if (!visible) return;
    const initialName =
      profile?.full_name ||
      (typeof user?.user_metadata?.full_name === 'string'
        ? user.user_metadata.full_name
        : '') ||
      '';
    setFullName(initialName);
    setPhoneNumber(profile?.phone_number || '');
    setFeedback(null);
  }, [visible, profile?.full_name, profile?.phone_number, user?.user_metadata]);

  const processAndUploadAvatar = async (asset: ImagePicker.ImagePickerAsset) => {
    if (!user?.id) return;
    setUploadingAvatar(true);
    setFeedback(null);
    try {
      const width = asset.width || 512;
      const height = asset.height || 512;
      const longest = Math.max(width, height);
      const actions =
        longest > 512
          ? [width >= height ? { resize: { width: 512 } } : { resize: { height: 512 } }]
          : [];

      const manipulated = await manipulateAsync(asset.uri, actions, {
        compress: 0.85,
        format: SaveFormat.JPEG,
      });

      const buffer = await new File(manipulated.uri).arrayBuffer();
      const res = await updateUserAvatar(
        user.id,
        {
          arrayBuffer: buffer,
          contentType: 'image/jpeg',
          fileExt: 'jpg',
        },
        currentAvatarUrl
      );

      if (!res.success) {
        throw new Error(
          typeof res.error === 'string'
            ? res.error
            : res.error?.message || 'Could not upload profile photo.'
        );
      }

      triggerSuccessHaptic();
      setFeedback({ type: 'success', message: 'Profile photo updated.' });
    } catch (err: any) {
      setFeedback({
        type: 'error',
        message: err?.message || 'Failed to update profile photo.',
      });
    } finally {
      setUploadingAvatar(false);
    }
  };

  const handlePickAvatar = async (source: 'library' | 'camera') => {
    triggerSelectionHaptic();
    if (source === 'camera') {
      const perm = await ImagePicker.requestCameraPermissionsAsync();
      if (!perm.granted) {
        Alert.alert(
          'Camera Access Needed',
          'Please allow camera permissions in Settings to take a profile photo.'
        );
        return;
      }
      const res = await ImagePicker.launchCameraAsync({
        mediaTypes: ['images'],
        allowsEditing: true,
        aspect: [1, 1],
        quality: 0.9,
      });
      if (!res.canceled && res.assets?.[0]) {
        await processAndUploadAvatar(res.assets[0]);
      }
      return;
    }

    const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!perm.granted) {
      Alert.alert(
        'Photo Library Access Needed',
        'Please allow photo library permissions in Settings to pick a profile photo.'
      );
      return;
    }
    const res = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      allowsEditing: true,
      aspect: [1, 1],
      quality: 0.9,
    });
    if (!res.canceled && res.assets?.[0]) {
      await processAndUploadAvatar(res.assets[0]);
    }
  };

  const handleRemoveAvatar = async () => {
    if (!user?.id || !currentAvatarUrl) return;
    triggerSelectionHaptic();
    setUploadingAvatar(true);
    setFeedback(null);
    try {
      const res = await removeUserAvatar(user.id, currentAvatarUrl);
      if (!res.success) {
        throw new Error(res.error?.message || 'Could not remove photo.');
      }
      triggerSuccessHaptic();
      setFeedback({ type: 'success', message: 'Profile photo removed.' });
    } catch (err: any) {
      setFeedback({
        type: 'error',
        message: err?.message || 'Failed to remove profile photo.',
      });
    } finally {
      setUploadingAvatar(false);
    }
  };

  const handleSaveDetails = async () => {
    if (!user?.id) return;
    const trimmedName = fullName.trim();
    if (trimmedName.length < 2) {
      setFeedback({
        type: 'error',
        message: 'Please enter your full name (at least 2 characters).',
      });
      return;
    }

    setSaving(true);
    setFeedback(null);
    try {
      const res = await saveUserProfile(user.id, {
        full_name: trimmedName,
        phone_number: phoneNumber.trim() || null,
      });
      if (!res.success) {
        throw new Error(res.error?.message || 'Failed to save profile changes.');
      }
      triggerSuccessHaptic();
      onClose();
    } catch (err: any) {
      setFeedback({
        type: 'error',
        message: err?.message || 'Could not update your profile.',
      });
    } finally {
      setSaving(false);
    }
  };

  const initial = (
    fullName.trim() ||
    user?.email ||
    'U'
  )
    .charAt(0)
    .toUpperCase();

  return (
    <Modal
      visible={visible}
      animationType="slide"
      presentationStyle="pageSheet"
      onRequestClose={onClose}
    >
      <GestureHandlerRootView style={{ flex: 1 }}>
        <SafeAreaView style={styles.root} edges={['top', 'bottom', 'left', 'right']}>
          <KeyboardAvoidingView
            style={{ flex: 1 }}
            behavior={Platform.OS === 'ios' ? 'padding' : undefined}
          >
            <View style={styles.topBar}>
              <Text style={styles.topTitle}>Edit Identity</Text>
              <TouchableOpacity
                onPress={onClose}
                style={styles.closeBtn}
                accessibilityRole="button"
                accessibilityLabel="Close edit profile"
              >
                <Ionicons name="close" size={20} color={colors.inkPrimary} />
              </TouchableOpacity>
            </View>

            <ScrollView
              contentContainerStyle={styles.body}
              keyboardShouldPersistTaps="handled"
              showsVerticalScrollIndicator={false}
            >
              {/* Avatar Section */}
              <View style={styles.avatarBlock}>
                <View style={styles.avatarPreviewRing}>
                  {currentAvatarUrl ? (
                    <Image
                      source={{ uri: currentAvatarUrl }}
                      style={styles.avatarPreviewImage}
                      fadeDuration={0}
                    />
                  ) : (
                    <View style={styles.avatarPreviewFallback}>
                      <Text style={styles.avatarPreviewInitial}>{initial}</Text>
                    </View>
                  )}
                  {uploadingAvatar ? (
                    <View style={styles.avatarLoadingOverlay}>
                      <ActivityIndicator color="#FFFFFF" />
                    </View>
                  ) : null}
                </View>

                <View style={styles.avatarBtnsRow}>
                  <TouchableOpacity
                    style={styles.avatarActionBtn}
                    onPress={() => handlePickAvatar('library')}
                    disabled={uploadingAvatar}
                  >
                    <Ionicons name="images-outline" size={16} color={colors.brandPrimary} />
                    <Text style={styles.avatarActionText}>Choose Photo</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={styles.avatarActionBtn}
                    onPress={() => handlePickAvatar('camera')}
                    disabled={uploadingAvatar}
                  >
                    <Ionicons name="camera-outline" size={16} color={colors.brandPrimary} />
                    <Text style={styles.avatarActionText}>Take Photo</Text>
                  </TouchableOpacity>
                  {currentAvatarUrl ? (
                    <TouchableOpacity
                      style={[styles.avatarActionBtn, styles.removePhotoBtn]}
                      onPress={handleRemoveAvatar}
                      disabled={uploadingAvatar}
                    >
                      <Ionicons name="trash-outline" size={16} color={colors.danger} />
                    </TouchableOpacity>
                  ) : null}
                </View>
              </View>

              {feedback ? (
                <View
                  style={[
                    styles.feedbackBanner,
                    feedback.type === 'error' ? styles.feedbackError : styles.feedbackSuccess,
                  ]}
                >
                  <Ionicons
                    name={
                      feedback.type === 'error'
                        ? 'alert-circle-outline'
                        : 'checkmark-circle-outline'
                    }
                    size={16}
                    color={feedback.type === 'error' ? colors.danger : colors.success}
                  />
                  <Text
                    style={[
                      styles.feedbackText,
                      { color: feedback.type === 'error' ? colors.danger : colors.success },
                    ]}
                  >
                    {feedback.message}
                  </Text>
                </View>
              ) : null}

              <Text style={styles.fieldLabel}>Full Name</Text>
              <TextInput
                value={fullName}
                onChangeText={setFullName}
                placeholder="e.g. Aarav Singhania"
                placeholderTextColor={colors.inkSubtle}
                style={styles.input}
                autoCapitalize="words"
              />

              <Text style={styles.fieldLabel}>Phone Number (Optional)</Text>
              <TextInput
                value={phoneNumber}
                onChangeText={setPhoneNumber}
                placeholder="+91 98XXX XXXXX"
                placeholderTextColor={colors.inkSubtle}
                keyboardType="phone-pad"
                style={styles.input}
              />

              {user?.email ? (
                <>
                  <Text style={styles.fieldLabel}>Account Email</Text>
                  <View style={styles.readOnlyField}>
                    <Text style={styles.readOnlyText} numberOfLines={1}>
                      {user.email}
                    </Text>
                    <Ionicons name="lock-closed-outline" size={15} color={colors.inkMuted} />
                  </View>
                  <Text style={styles.helperNote}>
                    Managed by authentication credentials. Displayed on advisor enquiries.
                  </Text>
                </>
              ) : (
                <>
                  <Text style={styles.fieldLabel}>Verified Mobile</Text>
                  <View style={styles.readOnlyField}>
                    <Text style={styles.readOnlyText} numberOfLines={1}>
                      {user?.phone || profile?.phone_number || 'Verified session'}
                    </Text>
                    <Ionicons name="shield-checkmark-outline" size={15} color={colors.success} />
                  </View>
                  <Text style={styles.helperNote}>
                    Verified via mobile / WhatsApp OTP for instant advisor calls and tours.
                  </Text>
                </>
              )}

              <TouchableOpacity
                style={[styles.saveBtn, (saving || uploadingAvatar) && { opacity: 0.65 }]}
                onPress={handleSaveDetails}
                disabled={saving || uploadingAvatar}
                activeOpacity={0.85}
              >
                {saving ? (
                  <ActivityIndicator color={colors.brandForeground} />
                ) : (
                  <Text style={styles.saveBtnText}>Save Changes</Text>
                )}
              </TouchableOpacity>
            </ScrollView>
          </KeyboardAvoidingView>
        </SafeAreaView>
      </GestureHandlerRootView>
    </Modal>
  );
};

const createStyles = (colors: ThemePalette) =>
  StyleSheet.create({
    root: {
      flex: 1,
      backgroundColor: colors.canvas,
    },
    topBar: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      paddingHorizontal: 18,
      paddingVertical: 14,
      borderBottomWidth: StyleSheet.hairlineWidth,
      borderBottomColor: colors.borderHairline,
      backgroundColor: colors.surface,
    },
    topTitle: {
      fontSize: 18,
      fontWeight: '800',
      color: colors.inkPrimary,
    },
    closeBtn: {
      width: 34,
      height: 34,
      borderRadius: 17,
      backgroundColor: colors.surfaceSubtle,
      alignItems: 'center',
      justifyContent: 'center',
    },
    body: {
      padding: 20,
      paddingBottom: 40,
    },
    avatarBlock: {
      alignItems: 'center',
      marginBottom: 22,
    },
    avatarPreviewRing: {
      width: 96,
      height: 96,
      borderRadius: 48,
      padding: 3,
      borderWidth: 2,
      borderColor: colors.brandPrimary,
      marginBottom: 12,
      overflow: 'hidden',
      position: 'relative',
    },
    avatarPreviewImage: {
      width: '100%',
      height: '100%',
      borderRadius: 45,
    },
    avatarPreviewFallback: {
      flex: 1,
      borderRadius: 45,
      backgroundColor: colors.brandPrimary,
      alignItems: 'center',
      justifyContent: 'center',
    },
    avatarPreviewInitial: {
      fontSize: 34,
      fontWeight: '800',
      color: colors.brandForeground,
    },
    avatarLoadingOverlay: {
      ...StyleSheet.absoluteFill,
      backgroundColor: 'rgba(11, 22, 24, 0.55)',
      alignItems: 'center',
      justifyContent: 'center',
    },
    avatarBtnsRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 8,
    },
    avatarActionBtn: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
      backgroundColor: colors.surface,
      borderWidth: 1,
      borderColor: colors.borderHairline,
      paddingHorizontal: 12,
      paddingVertical: 8,
      borderRadius: RADII.pill,
    },
    removePhotoBtn: {
      borderColor: colors.dangerBorder,
      backgroundColor: colors.dangerSoft,
    },
    avatarActionText: {
      fontSize: 12.5,
      fontWeight: '700',
      color: colors.inkPrimary,
    },
    feedbackBanner: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 8,
      padding: 12,
      borderRadius: 12,
      borderWidth: 1,
      marginBottom: 16,
    },
    feedbackError: {
      backgroundColor: colors.dangerSoft,
      borderColor: colors.dangerBorder,
    },
    feedbackSuccess: {
      backgroundColor: colors.successSoft,
      borderColor: colors.successBorder,
    },
    feedbackText: {
      flex: 1,
      fontSize: 13,
      fontWeight: '600',
    },
    fieldLabel: {
      fontSize: 12.5,
      fontWeight: '700',
      color: colors.inkSecondary,
      marginBottom: 6,
      marginLeft: 2,
    },
    input: {
      backgroundColor: colors.surface,
      borderWidth: 1,
      borderColor: colors.borderHairline,
      borderRadius: 12,
      paddingHorizontal: 14,
      paddingVertical: 12,
      fontSize: 15,
      color: colors.inkPrimary,
      marginBottom: 16,
    },
    readOnlyField: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      backgroundColor: colors.surfaceSubtle,
      borderWidth: 1,
      borderColor: colors.borderHairline,
      borderRadius: 12,
      paddingHorizontal: 14,
      paddingVertical: 12,
      marginBottom: 6,
    },
    readOnlyText: {
      flex: 1,
      fontSize: 14.5,
      color: colors.inkMuted,
      marginRight: 8,
    },
    helperNote: {
      fontSize: 11.5,
      color: colors.inkMuted,
      marginBottom: 22,
      marginLeft: 2,
    },
    saveBtn: {
      backgroundColor: colors.brandPrimary,
      borderRadius: RADII.button,
      paddingVertical: 14,
      alignItems: 'center',
      justifyContent: 'center',
    },
    saveBtnText: {
      fontSize: 15,
      fontWeight: '800',
      color: colors.brandForeground,
    },
  });
