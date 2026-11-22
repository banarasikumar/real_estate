import { Tabs } from 'expo-router/js-tabs';
import { useRouter } from 'expo-router';
import { Platform, TouchableOpacity, View, Text, type ColorValue } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useNotification } from '../../context/NotificationContext';
import { PremiumTabBar } from '../../components/navigation/PremiumTabBar';

const resolveTabIconColor = (color: ColorValue | undefined, focused: boolean): string =>
  typeof color === 'string' ? color : focused ? '#e11d48' : '#475569';

export default function TabsLayout() {
  const router = useRouter();
  const { unreadMessagesCount, unreadNotificationsCount } = useNotification();

  return (
    <Tabs
      tabBar={(props) => <PremiumTabBar {...props} />}
      screenOptions={{
        tabBarActiveTintColor: '#e11d48',
        tabBarInactiveTintColor: '#475569',
        tabBarHideOnKeyboard: Platform.OS === 'android',
        headerStyle: {
          backgroundColor: '#ffffff',
        },
        headerTitleStyle: {
          fontWeight: '700',
          fontSize: 18,
          color: '#0f172a',
        },
        headerShadowVisible: false,
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: 'Explore',
          headerShown: false,
          tabBarIcon: ({ color, focused, size }) => (
            <Ionicons
              name={focused ? 'compass' : 'compass-outline'}
              size={size}
              color={resolveTabIconColor(color, focused)}
            />
          ),
        }}
      />
      <Tabs.Screen
        name="foryou"
        options={{
          title: 'For You',
          headerShown: false,
          tabBarIcon: ({ color, focused, size }) => (
            <Ionicons
              name={focused ? 'sparkles' : 'sparkles-outline'}
              size={size - 1}
              color={resolveTabIconColor(color, focused)}
            />
          ),
        }}
      />
      <Tabs.Screen
        name="saved"
        options={{
          title: 'Saved',
          headerShown: false,
          tabBarIcon: ({ color, focused, size }) => (
            <Ionicons
              name={focused ? 'heart' : 'heart-outline'}
              size={size - 1}
              color={resolveTabIconColor(color, focused)}
            />
          ),
        }}
      />
      <Tabs.Screen
        name="enquiries"
        options={{
          href: null,
          title: 'Enquiries',
          headerTitle: 'My Enquiries',
          tabBarIcon: ({ color, focused, size }) => (
            <Ionicons
              name={focused ? 'home' : 'home-outline'}
              size={size - 1}
              color={resolveTabIconColor(color, focused)}
            />
          ),
        }}
      />
      <Tabs.Screen
        name="messages"
        options={{
          title: 'Messages',
          headerTitle: 'Messages',
          tabBarBadge: unreadMessagesCount > 0 ? unreadMessagesCount : undefined,
          tabBarBadgeStyle: { backgroundColor: '#e11d48', color: '#ffffff', fontSize: 10, fontWeight: '700' },
          tabBarIcon: ({ color, focused, size }) => (
            <Ionicons
              name={focused ? 'chatbubble-ellipses' : 'chatbubble-ellipses-outline'}
              size={size - 1}
              color={resolveTabIconColor(color, focused)}
            />
          ),
        }}
      />
      <Tabs.Screen
        name="profile"
        options={{
          title: 'Profile',
          headerTitle: 'Profile',
          tabBarBadge: unreadNotificationsCount > 0 ? unreadNotificationsCount : undefined,
          tabBarBadgeStyle: { backgroundColor: '#e11d48', color: '#ffffff', fontSize: 10, fontWeight: '700' },
          headerRight: () => (
            <TouchableOpacity
              onPress={() => router.push('/notifications')}
              activeOpacity={0.75}
              style={{
                marginRight: 16,
                padding: 6,
                borderRadius: 20,
                backgroundColor: '#f8fafc',
                borderWidth: 1,
                borderColor: '#e2e8f0',
                position: 'relative',
              }}
            >
              <Ionicons name="notifications-outline" size={20} color="#0f172a" />
              {unreadNotificationsCount > 0 && (
                <View
                  style={{
                    position: 'absolute',
                    top: -2,
                    right: -2,
                    backgroundColor: '#e11d48',
                    borderRadius: 9,
                    minWidth: 17,
                    height: 17,
                    paddingHorizontal: 3,
                    alignItems: 'center',
                    justifyContent: 'center',
                    borderWidth: 1.5,
                    borderColor: '#ffffff',
                  }}
                >
                  <Text style={{ color: '#ffffff', fontSize: 9, fontWeight: '700' }}>
                    {unreadNotificationsCount > 99 ? '99+' : unreadNotificationsCount}
                  </Text>
                </View>
              )}
            </TouchableOpacity>
          ),
          tabBarIcon: ({ color, focused, size }) => (
            <Ionicons
              name={focused ? 'person-circle' : 'person-circle-outline'}
              size={size}
              color={resolveTabIconColor(color, focused)}
            />
          ),
        }}
      />
    </Tabs>
  );
}

