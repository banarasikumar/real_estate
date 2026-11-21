import { Tabs } from 'expo-router';
import { type ColorValue } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useNotification } from '../../context/NotificationContext';

const resolveTabIconColor = (color: ColorValue | undefined, focused: boolean): string =>
  typeof color === 'string' ? color : focused ? '#059669' : '#64748b';

export default function TabsLayout() {
  const { totalUnreadCount } = useNotification();
  return (
    <Tabs
      id={undefined}
      screenOptions={{
        tabBarActiveTintColor: '#059669',
        tabBarInactiveTintColor: '#64748b',
        tabBarStyle: {
          height: 60,
          paddingBottom: 8,
          paddingTop: 6,
          borderTopWidth: 1,
          borderTopColor: '#e2e8f0',
          backgroundColor: '#ffffff',
        },
        tabBarLabelStyle: {
          fontSize: 11,
          fontWeight: '600',
        },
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
          tabBarBadgeStyle: { backgroundColor: '#2563eb', color: '#ffffff', fontSize: 10, fontWeight: '700' },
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
