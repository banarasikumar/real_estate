import React, { useEffect, useState } from 'react';
import {
  Modal,
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { Ionicons } from '@expo/vector-icons';
import { signInWithEmail, signUpWithEmail } from '@repo/api';
import { AnimatedSegmentedControl } from '../ui/AnimatedSegmentedControl';
import { COLORS, RADII, SHADOWS } from '../../theme/tokens';
import { triggerSelectionHaptic, triggerSuccessHaptic } from '../../utils/haptics';

export interface AuthSheetModalProps {
  visible: boolean;
  onClose: () => void;
  initialMode?: 'login' | 'signup';
  onAuthenticated?: () => void;
}

const AUTH_MODE_OPTIONS = [
  { key: 'login', label: 'Log In', icon: 'log-in-outline' as const },
  { key: 'signup', label: 'Sign Up', icon: 'person-add-outline' as const },
] as const;

/**
 * Shared luxury authentication sheet used by Messages & Profile.
 * Uses Android-safe Modal + GestureHandlerRootView wrapping and inline feedback.
 */
export const AuthSheetModal: React.FC<AuthSheetModalProps> = ({
  visible,
  onClose,
  initialMode = 'login',
  onAuthenticated,
}) => {
  const [mode, setMode] = useState<'login' | 'signup'>(initialMode);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [focusedField, setFocusedField] = useState<'email' | 'password' | null>(null);
  const [loading, setLoading] = useState(false);
  const [feedback, setFeedback] = useState<{
    type: 'error' | 'success';
    message: string;
  } | null>(null);

  useEffect(() => {
    if (visible) {
      setMode(initialMode);
      setFeedback(null);
      setShowPassword(false);
    }
  }, [visible, initialMode]);

  const handleModeChange = (nextKey: string) => {
    const nextMode = nextKey as 'login' | 'signup';
    if (nextMode !== mode) {
      setMode(nextMode);
      setFeedback(null);
    }
  };

  const handleSubmit = async () => {
    const trimmedEmail = email.trim();
    const trimmedPassword = password.trim();

    if (!trimmedEmail || !trimmedPassword) {
      triggerSelectionHaptic();
      setFeedback({
        type: 'error',
        message: 'Please enter both your email address and password.',
      });
      return;
    }

    if (mode === 'signup' && trimmedPassword.length < 6) {
      triggerSelectionHaptic();
      setFeedback({
        type: 'error',
        message: 'Password must be at least 6 characters long.',
      });
      return;
    }

    setLoading(true);
    setFeedback(null);

    try {
      if (mode === 'signup') {
        const { error } = await signUpWithEmail(trimmedEmail, trimmedPassword);
        if (error) throw error;
        triggerSuccessHaptic();
        setFeedback({
          type: 'success',
          message:
            'Account created! Check your inbox to confirm your email, or sign in directly if auto-confirmed.',
        });
        setPassword('');
      } else {
        const { error } = await signInWithEmail(trimmedEmail, trimmedPassword);
        if (error) throw error;
        triggerSuccessHaptic();
        setEmail('');
        setPassword('');
        onClose();
        onAuthenticated?.();
      }
    } catch (err: any) {
      setFeedback({
        type: 'error',
        message: err?.message || 'Authentication failed. Please check your credentials.',
      });
    } finally {
      setLoading(false);
    }
  };

  const isSignUp = mode === 'signup';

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
            style={styles.flex}
            behavior={Platform.OS === 'ios' ? 'padding' : undefined}
          >
            {/* Top Bar */}
            <View style={styles.topBar}>
              <View style={styles.brandRow}>
                <View style={styles.brandBadge}>
                  <Ionicons name="home" size={16} color={COLORS.brandRose} />
                </View>
                <View>
                  <Text style={styles.title}>
                    {isSignUp ? 'Create Account' : 'Welcome Back'}
                  </Text>
                  <Text style={styles.subtitle}>
                    {isSignUp
                      ? 'Sync saved homes, tours & advisor chats'
                      : 'Access your private concierge threads'}
                  </Text>
                </View>
              </View>

              <TouchableOpacity
                onPress={() => {
                  triggerSelectionHaptic();
                  onClose();
                }}
                activeOpacity={0.75}
                hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                accessibilityRole="button"
                accessibilityLabel="Close authentication sheet"
                style={styles.closeBtn}
              >
                <Ionicons name="close" size={20} color={COLORS.inkPrimary} />
              </TouchableOpacity>
            </View>

            <ScrollView
              contentContainerStyle={styles.body}
              keyboardShouldPersistTaps="handled"
              showsVerticalScrollIndicator={false}
            >
              {/* UI-Thread Sliding Switcher */}
              <View style={styles.switcherWrap}>
                <AnimatedSegmentedControl
                  options={AUTH_MODE_OPTIONS}
                  selectedKey={mode}
                  onSelect={handleModeChange}
                />
              </View>

              {/* Inline Feedback Banner */}
              {feedback && (
                <View
                  style={[
                    styles.feedbackBanner,
                    feedback.type === 'error'
                      ? styles.feedbackError
                      : styles.feedbackSuccess,
                  ]}
                >
                  <Ionicons
                    name={
                      feedback.type === 'error'
                        ? 'alert-circle-outline'
                        : 'checkmark-circle-outline'
                    }
                    size={18}
                    color={
                      feedback.type === 'error' ? COLORS.brandRose : COLORS.emerald
                    }
                    style={{ marginRight: 8, marginTop: 1 }}
                  />
                  <Text
                    style={[
                      styles.feedbackText,
                      feedback.type === 'error'
                        ? styles.feedbackErrorText
                        : styles.feedbackSuccessText,
                    ]}
                  >
                    {feedback.message}
                  </Text>
                </View>
              )}

              {/* Email Input */}
              <View style={styles.fieldGroup}>
                <Text style={styles.fieldLabel}>Email Address</Text>
                <View
                  style={[
                    styles.inputRow,
                    focusedField === 'email' && styles.inputRowFocused,
                  ]}
                >
                  <Ionicons
                    name="mail-outline"
                    size={18}
                    color={
                      focusedField === 'email' ? COLORS.inkPrimary : COLORS.inkMuted
                    }
                    style={styles.inputIcon}
                  />
                  <TextInput
                    style={styles.input}
                    placeholder="name@example.com"
                    placeholderTextColor={COLORS.inkSubtle}
                    autoCapitalize="none"
                    autoCorrect={false}
                    keyboardType="email-address"
                    value={email}
                    onChangeText={(text) => {
                      setEmail(text);
                      if (feedback) setFeedback(null);
                    }}
                    onFocus={() => setFocusedField('email')}
                    onBlur={() => setFocusedField(null)}
                  />
                </View>
              </View>

              {/* Password Input */}
              <View style={styles.fieldGroup}>
                <Text style={styles.fieldLabel}>Password</Text>
                <View
                  style={[
                    styles.inputRow,
                    focusedField === 'password' && styles.inputRowFocused,
                  ]}
                >
                  <Ionicons
                    name="lock-closed-outline"
                    size={18}
                    color={
                      focusedField === 'password' ? COLORS.inkPrimary : COLORS.inkMuted
                    }
                    style={styles.inputIcon}
                  />
                  <TextInput
                    style={styles.input}
                    placeholder={
                      isSignUp ? 'Create a password (min 6 chars)' : 'Enter password'
                    }
                    placeholderTextColor={COLORS.inkSubtle}
                    secureTextEntry={!showPassword}
                    value={password}
                    onChangeText={(text) => {
                      setPassword(text);
                      if (feedback) setFeedback(null);
                    }}
                    onFocus={() => setFocusedField('password')}
                    onBlur={() => setFocusedField(null)}
                  />
                  <TouchableOpacity
                    onPress={() => {
                      triggerSelectionHaptic();
                      setShowPassword((prev) => !prev);
                    }}
                    hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                    accessibilityRole="button"
                    accessibilityLabel={showPassword ? 'Hide password' : 'Show password'}
                    style={styles.eyeBtn}
                  >
                    <Ionicons
                      name={showPassword ? 'eye-off-outline' : 'eye-outline'}
                      size={18}
                      color={COLORS.inkMuted}
                    />
                  </TouchableOpacity>
                </View>
              </View>

              {/* Primary CTA */}
              <TouchableOpacity
                style={[styles.submitBtn, loading && styles.submitBtnDisabled]}
                activeOpacity={0.86}
                onPress={handleSubmit}
                disabled={loading}
              >
                <Text style={styles.submitBtnText}>
                  {loading
                    ? isSignUp
                      ? 'Creating Account...'
                      : 'Signing In...'
                    : isSignUp
                      ? 'Create Free Account'
                      : 'Sign In'}
                </Text>
                {!loading && (
                  <Ionicons
                    name="arrow-forward"
                    size={16}
                    color="#ffffff"
                    style={{ marginLeft: 6 }}
                  />
                )}
              </TouchableOpacity>

              <View style={styles.securityNote}>
                <Ionicons
                  name="shield-checkmark-outline"
                  size={14}
                  color={COLORS.emerald}
                  style={{ marginRight: 6 }}
                />
                <Text style={styles.securityNoteText}>
                  Encrypted Supabase session · Instant sync across devices
                </Text>
              </View>
            </ScrollView>
          </KeyboardAvoidingView>
        </SafeAreaView>
      </GestureHandlerRootView>
    </Modal>
  );
};

const styles = StyleSheet.create({
  flex: {
    flex: 1,
  },
  root: {
    flex: 1,
    backgroundColor: COLORS.surface,
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingTop: 14,
    paddingBottom: 16,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.borderSubtle,
  },
  brandRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
    marginRight: 12,
  },
  brandBadge: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: COLORS.brandRoseSoft,
    borderWidth: 1,
    borderColor: COLORS.brandRoseBorder,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  title: {
    fontSize: 19,
    fontWeight: '800',
    color: COLORS.inkPrimary,
    letterSpacing: -0.35,
  },
  subtitle: {
    fontSize: 12.5,
    fontWeight: '500',
    color: COLORS.inkMuted,
    marginTop: 1,
  },
  closeBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: COLORS.surfaceSubtle,
    alignItems: 'center',
    justifyContent: 'center',
  },
  body: {
    padding: 20,
    paddingBottom: 36,
  },
  switcherWrap: {
    marginBottom: 20,
  },
  feedbackBanner: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderWidth: 1,
    marginBottom: 16,
  },
  feedbackError: {
    backgroundColor: COLORS.brandRoseSoft,
    borderColor: COLORS.brandRoseBorder,
  },
  feedbackSuccess: {
    backgroundColor: COLORS.emeraldSoft,
    borderColor: COLORS.emeraldBorder,
  },
  feedbackText: {
    flex: 1,
    fontSize: 13,
    fontWeight: '600',
    lineHeight: 18,
  },
  feedbackErrorText: {
    color: COLORS.brandRoseDark,
  },
  feedbackSuccessText: {
    color: '#065f46',
  },
  fieldGroup: {
    marginBottom: 16,
  },
  fieldLabel: {
    fontSize: 13,
    fontWeight: '700',
    color: COLORS.inkSecondary,
    marginBottom: 7,
  },
  inputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.canvas,
    borderWidth: 1.5,
    borderColor: COLORS.borderLight,
    borderRadius: 14,
    paddingHorizontal: 14,
    height: 50,
  },
  inputRowFocused: {
    backgroundColor: COLORS.surface,
    borderColor: COLORS.inkPrimary,
  },
  inputIcon: {
    marginRight: 10,
  },
  input: {
    flex: 1,
    fontSize: 14.5,
    fontWeight: '500',
    color: COLORS.inkPrimary,
  },
  eyeBtn: {
    padding: 4,
    marginLeft: 6,
  },
  submitBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: COLORS.brandRose,
    borderRadius: RADII.pill,
    height: 52,
    marginTop: 8,
    ...SHADOWS.floating,
    shadowColor: COLORS.brandRose,
    shadowOpacity: 0.24,
  },
  submitBtnDisabled: {
    opacity: 0.65,
  },
  submitBtnText: {
    color: '#ffffff',
    fontSize: 15.5,
    fontWeight: '700',
    letterSpacing: -0.1,
  },
  securityNote: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 18,
  },
  securityNoteText: {
    fontSize: 12,
    fontWeight: '500',
    color: COLORS.inkMuted,
  },
});

export default AuthSheetModal;
