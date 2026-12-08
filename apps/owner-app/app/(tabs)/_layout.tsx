import { Tabs } from 'expo-router';
import { type ColorValue } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useNotification } from '../../context/NotificationContext';
import { OWNER_COLORS } from '../../theme/tokens';

const resolveTabIconColor = (color: ColorValue | undefined, focused: boolean): string =>
  typeof color === 'string' ? color : focused ? OWNER_COLORS.brandPrimary : OWNER_COLORS.inkMuted;

export default function TabsLayout() {
  const { totalUnreadCount } = useNotification();
  return (
    <Tabs
      id={undefined}
      screenOptions={{
        tabBarActiveTintColor: OWNER_COLORS.brandPrimary,
        tabBarInactiveTintColor: OWNER_COLORS.inkMuted,
        tabBarStyle: {
          height: 60,
          paddingBottom: 8,
          paddingTop: 6,
          borderTopWidth: 1,
          borderTopColor: OWNER_COLORS.borderHairline,
          backgroundColor: OWNER_COLORS.surface,
        },
        tabBarLabelStyle: {
          fontSize: 11,
          fontWeight: '600',
        },
        headerStyle: {
          backgroundColor: OWNER_COLORS.surface,
        },
        headerTitleStyle: {
          fontWeight: '700',
          fontSize: 18,
          color: OWNER_COLORS.inkPrimary,
        },
        headerShadowVisible: false,
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: 'Dashboard',
          headerTitle: 'Owner Dashboard',
          tabBarIcon: ({ color, focused }) => (
            <Ionicons name={focused ? 'stats-chart' : 'stats-chart-outline'} size={22} color={resolveTabIconColor(color, focused)} />
          ),
        }}
      />
      <Tabs.Screen
        name="properties"
        options={{
          title: 'My Listings',
          headerTitle: 'My Properties',
          tabBarIcon: ({ color, focused }) => (
            <Ionicons name={focused ? 'business' : 'business-outline'} size={22} color={resolveTabIconColor(color, focused)} />
          ),
        }}
      />
      <Tabs.Screen
        name="create-property"
        options={{
          title: 'List New',
          headerTitle: 'Create Listing',
          tabBarIcon: ({ color, focused }) => (
            <Ionicons name={focused ? 'add-circle' : 'add-circle-outline'} size={24} color={resolveTabIconColor(color, focused)} />
          ),
        }}
      />
      <Tabs.Screen
        name="enquiries"
        options={{
          title: 'Messages',
          headerShown: false,
          tabBarBadge: totalUnreadCount > 0 ? totalUnreadCount : undefined,
          tabBarBadgeStyle: { backgroundColor: OWNER_COLORS.brandPrimary, color: OWNER_COLORS.brandForeground, fontSize: 10, fontWeight: '700' },
          tabBarIcon: ({ color, focused }) => (
            <Ionicons name={focused ? 'chatbubbles' : 'chatbubbles-outline'} size={22} color={resolveTabIconColor(color, focused)} />
          ),
        }}
      />
      <Tabs.Screen
        name="profile"
        options={{
          title: 'Profile',
          headerTitle: 'Owner Profile',
          tabBarIcon: ({ color, focused }) => (
            <Ionicons name={focused ? 'person' : 'person-outline'} size={22} color={resolveTabIconColor(color, focused)} />
          ),
        }}
      />
    </Tabs>
  );
}
