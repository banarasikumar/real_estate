import React, { useState } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  Alert,
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import { signInWithEmail, signUpWithEmail } from '@repo/api';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { OWNER_COLORS } from '../theme/tokens';

export default function LoginScreen() {
  const [isSignUp, setIsSignUp] = useState(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const router = useRouter();

  const handleAuth = async () => {
    if (!email.trim() || !password.trim()) {
      Alert.alert('Required', 'Please enter your email and password.');
      return;
    }

    setLoading(true);
    try {
      if (isSignUp) {
        const { error } = await signUpWithEmail(email.trim(), password);
        if (error) throw error;
        Alert.alert('Account Created', 'Check your email for confirmation or log in.');
        setIsSignUp(false);
      } else {
        const { error } = await signInWithEmail(email.trim(), password);
        if (error) throw error;
        Alert.alert('Success', 'Logged in successfully!');
        router.replace('/(tabs)');
      }
    } catch (error: any) {
      Alert.alert('Authentication Failed', error?.message || 'Invalid credentials.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      style={styles.container}
    >
      <View style={styles.card}>
        <View style={styles.iconContainer}>
          <Ionicons name="business" size={34} color={OWNER_COLORS.executiveAccent} />
        </View>
        <View style={styles.portalPill}>
          <Text style={styles.portalPillText}>EXECUTIVE PARTNER PORTAL</Text>
        </View>
        <Text style={styles.title}>{isSignUp ? 'Create Owner Account' : 'Owner Portal Login'}</Text>
        <Text style={styles.subtitle}>
          {isSignUp
            ? 'Sign up to list and manage your properties'
            : 'Access your property portfolio and leads'}
        </Text>

        <View style={styles.inputGroup}>
          <Text style={styles.label}>Email Address</Text>
          <TextInput
            style={styles.input}
            placeholder="owner@example.com"
            value={email}
            onChangeText={setEmail}
            autoCapitalize="none"
            keyboardType="email-address"
          />
        </View>

        <View style={styles.inputGroup}>
          <Text style={styles.label}>Password</Text>
          <TextInput
            style={styles.input}
            placeholder="••••••••"
            value={password}
            onChangeText={setPassword}
            secureTextEntry
          />
        </View>

        <TouchableOpacity
          style={[styles.primaryButton, loading && styles.disabledButton]}
          onPress={handleAuth}
          disabled={loading}
        >
          {loading ? (
            <ActivityIndicator color="#ffffff" />
          ) : (
            <Text style={styles.primaryButtonText}>
              {isSignUp ? 'Create Account' : 'Sign In'}
            </Text>
          )}
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.switchButton}
          onPress={() => setIsSignUp(!isSignUp)}
        >
          <Text style={styles.switchButtonText}>
            {isSignUp
              ? 'Already have an account? Sign In'
              : "Don't have an owner account? Sign Up"}
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.skipButton}
          onPress={() => router.replace('/(tabs)')}
        >
          <Text style={styles.skipButtonText}>Explore without signing in →</Text>
        </TouchableOpacity>
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: OWNER_COLORS.executiveDeep,
    justifyContent: 'center',
    padding: 24,
  },
  card: {
    backgroundColor: OWNER_COLORS.surface,
    padding: 24,
    borderRadius: 22,
    borderWidth: 1,
    borderColor: OWNER_COLORS.borderHairline,
    shadowColor: '#000',
    shadowOpacity: 0.25,
    shadowRadius: 16,
    shadowOffset: { width: 0, height: 8 },
    elevation: 6,
  },
  iconContainer: {
    alignSelf: 'center',
    width: 64,
    height: 64,
    borderRadius: 20,
    backgroundColor: OWNER_COLORS.executiveBg,
    borderWidth: 1,
    borderColor: OWNER_COLORS.executiveBorder,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 12,
  },
  portalPill: {
    alignSelf: 'center',
    backgroundColor: OWNER_COLORS.luxurySoft,
    borderWidth: 1,
    borderColor: OWNER_COLORS.luxuryBorder,
    paddingHorizontal: 10,
    paddingVertical: 3,
    borderRadius: 999,
    marginBottom: 10,
  },
  portalPillText: {
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.7,
    color: OWNER_COLORS.luxuryAccent,
  },
  title: {
    fontSize: 22,
    fontWeight: '800',
    color: OWNER_COLORS.inkPrimary,
    textAlign: 'center',
    marginBottom: 6,
  },
  subtitle: {
    fontSize: 14,
    color: OWNER_COLORS.inkMuted,
    textAlign: 'center',
    marginBottom: 24,
  },
  inputGroup: {
    marginBottom: 16,
  },
  label: {
    fontSize: 13,
    fontWeight: '600',
    color: OWNER_COLORS.inkSecondary,
    marginBottom: 6,
  },
  input: {
    borderWidth: 1,
    borderColor: OWNER_COLORS.borderHairline,
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 15,
    backgroundColor: OWNER_COLORS.surfaceSubtle,
    color: OWNER_COLORS.inkPrimary,
  },
  primaryButton: {
    backgroundColor: OWNER_COLORS.brandPrimary,
    borderRadius: 12,
    paddingVertical: 14,
    alignItems: 'center',
    marginTop: 8,
  },
  disabledButton: {
    opacity: 0.7,
  },
  primaryButtonText: {
    color: OWNER_COLORS.brandForeground,
    fontSize: 15,
    fontWeight: '700',
  },
  switchButton: {
    marginTop: 16,
    alignItems: 'center',
  },
  switchButtonText: {
    color: OWNER_COLORS.brandPrimary,
    fontSize: 13,
    fontWeight: '600',
  },
  skipButton: {
    marginTop: 14,
    alignItems: 'center',
  },
  skipButtonText: {
    color: OWNER_COLORS.inkSubtle,
    fontSize: 13,
  },
});
