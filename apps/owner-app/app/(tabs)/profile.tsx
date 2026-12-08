import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity, Alert } from 'react-native';
import { useAuth, supabase } from '@repo/api';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { SafeAreaView } from 'react-native-safe-area-context';
import { OWNER_COLORS } from '../../theme/tokens';

export default function ProfileScreen() {
  const { session, user } = useAuth();
  const router = useRouter();

  const handleSignOut = async () => {
    Alert.alert('Sign Out', 'Are you sure you want to sign out?', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Sign Out',
        style: 'destructive',
        onPress: async () => {
          await supabase.auth.signOut();
          router.replace('/login');
        },
      },
    ]);
  };

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.content}>
        {/* Executive Obsidian User Banner */}
        <View style={styles.profileCard}>
          <View style={styles.avatar}>
            <Ionicons name="person" size={38} color={OWNER_COLORS.executiveAccent} />
          </View>
          <Text style={styles.userName}>
            {user?.email?.split('@')[0] || 'Property Owner'}
          </Text>
          <Text style={styles.userEmail}>{user?.email || 'Not logged in'}</Text>
          <View style={styles.badge}>
            <Ionicons name="shield-checkmark" size={13} color={OWNER_COLORS.executiveBronze} />
            <Text style={styles.badgeText}>Verified Portfolio Partner</Text>
          </View>
        </View>

        {/* Action Options */}
        <View style={styles.menu}>
          {user ? (
            <TouchableOpacity style={styles.menuItem} onPress={handleSignOut}>
              <Ionicons name="log-out-outline" size={22} color={OWNER_COLORS.danger} />
              <Text style={[styles.menuText, { color: OWNER_COLORS.danger }]}>Sign Out</Text>
              <Ionicons name="chevron-forward" size={18} color={OWNER_COLORS.inkSubtle} />
            </TouchableOpacity>
          ) : (
            <TouchableOpacity
              style={styles.menuItem}
              onPress={() => router.push('/login')}
            >
              <Ionicons name="log-in-outline" size={22} color={OWNER_COLORS.brandPrimary} />
              <Text style={[styles.menuText, { color: OWNER_COLORS.brandPrimary }]}>Sign In to Account</Text>
              <Ionicons name="chevron-forward" size={18} color={OWNER_COLORS.inkSubtle} />
            </TouchableOpacity>
          )}
        </View>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: OWNER_COLORS.canvas,
  },
  content: {
    padding: 16,
  },
  profileCard: {
    backgroundColor: OWNER_COLORS.executiveBg,
    borderRadius: 22,
    padding: 24,
    alignItems: 'center',
    marginBottom: 20,
    borderWidth: 1,
    borderColor: OWNER_COLORS.executiveBorder,
    shadowColor: '#000',
    shadowOpacity: 0.14,
    shadowRadius: 12,
    elevation: 4,
  },
  avatar: {
    width: 80,
    height: 80,
    borderRadius: 40,
    backgroundColor: OWNER_COLORS.executiveSurface,
    borderWidth: 1.5,
    borderColor: OWNER_COLORS.executiveAccent,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 12,
  },
  userName: {
    fontSize: 20,
    fontWeight: '800',
    color: OWNER_COLORS.executiveText,
    textTransform: 'capitalize',
  },
  userEmail: {
    fontSize: 14,
    color: OWNER_COLORS.executiveMuted,
    marginTop: 4,
    marginBottom: 12,
  },
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: '#282117',
    borderWidth: 1,
    borderColor: '#473923',
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: 20,
  },
  badgeText: {
    color: OWNER_COLORS.executiveBronze,
    fontSize: 12,
    fontWeight: '700',
  },
  menu: {
    backgroundColor: OWNER_COLORS.surface,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: OWNER_COLORS.borderHairline,
    overflow: 'hidden',
    shadowColor: OWNER_COLORS.inkPrimary,
    shadowOpacity: 0.04,
    shadowRadius: 8,
    elevation: 2,
  },
  menuItem: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 16,
    borderBottomWidth: 1,
    borderBottomColor: OWNER_COLORS.surfaceSubtle,
  },
  menuText: {
    flex: 1,
    fontSize: 15,
    fontWeight: '600',
    marginLeft: 12,
  },
});
