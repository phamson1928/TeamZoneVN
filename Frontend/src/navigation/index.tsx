import React from 'react';
import { View, TouchableOpacity, StyleSheet, Text } from 'react-native';
import { NavigationContainer, DarkTheme } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import * as Linking from 'expo-linking';
import * as Notifications from 'expo-notifications';
import { createNavigationContainerRef } from '@react-navigation/native';
import { useAuthStore } from '../store/useAuthStore';
import { theme } from '../theme';
import { Home, Compass, Users, User, Plus } from 'lucide-react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { registerPushTokenWithBackend } from '../utils/pushNotifications';
import { RealtimeSocketBridge } from '../components/RealtimeSocketBridge';

import { LoginScreen } from '../screens/LoginScreen';
import { RegisterScreen } from '../screens/RegisterScreen';
import { ForgotPasswordScreen } from '../screens/ForgotPasswordScreen';
import { ResetPasswordScreen } from '../screens/ResetPasswordScreen';
import { OnboardingScreen } from '../screens/OnboardingScreen';
import { HomeScreen } from '../screens/HomeScreen';
import { DiscoverScreen } from '../screens/DiscoverScreen';
import { GroupsScreen } from '../screens/GroupsScreen';
import { NotificationsScreen } from '../screens/NotificationsScreen';
import { ProfileScreen } from '../screens/ProfileScreen';
import { ZoneDetailsScreen } from '../screens/ZoneDetailsScreen';
import { CreateZoneScreen } from '../screens/CreateZoneScreen';
import { EditProfileScreen } from '../screens/EditProfileScreen';
import { AddGameProfileScreen } from '../screens/AddGameProfileScreen';
import { TeamZoneVNsScreen } from '../screens/TeamZoneVNsScreen';
import { MyZonesScreen } from '../screens/MyZonesScreen';
import { ChatRoomScreen } from '../screens/ChatRoomScreen';
import { LeaderboardScreen } from '../screens/LeaderboardScreen';
import { FriendsScreen } from '../screens/FriendsScreen';
import { PublicProfileScreen } from '../screens/PublicProfileScreen';
import { InviteFriendsScreen } from '../screens/InviteFriendsScreen';
import { BlockedUsersScreen } from '../screens/BlockedUsersScreen';
import { QuickMatchScreen } from '../screens/QuickMatchScreen';
import { UserGameProfile } from '../types';

export type RootStackParamList = {
  Onboarding: undefined;
  App: undefined;
  Login: undefined;
  Register: undefined;
  ForgotPassword: undefined;
  ResetPassword: { token: string };
  MainTabs: undefined;
  ZoneDetails: { zoneId: string };
  CreateZone: { gameId?: string; zoneId?: string } | undefined;
  EditProfile: undefined;
  AddGameProfile: { profile?: UserGameProfile } | undefined;
  QuickMatch: undefined;
  TeamZoneVNs: { gameId: string; gameName: string };
  MyZones: undefined;
  Notifications: undefined;
  ChatRoom: { groupId: string; groupName: string };
  Leaderboard: undefined;
  Friends: undefined;
  PublicProfile: { userId: string };
  InviteFriends: { zoneId: string };
  BlockedUsers: undefined;
};

const Stack = createNativeStackNavigator<RootStackParamList>();
const Tab = createBottomTabNavigator();
const navigationRef = createNavigationContainerRef<RootStackParamList>();

const linking = {
  prefixes: [Linking.createURL('/'), 'teamzonevn://'],
  config: {
    screens: {
      ResetPassword: {
        path: 'reset-password',
        parse: {
          token: (token: string) => token,
        },
      },
    },
  },
};

// Placeholder component for the center tab (does nothing, we handle navigation via custom button)
const DummyScreen = () => null;

// FAB tạo zone — màu phẳng (primary), viền mảnh
const AddZoneButton = ({ onPress }: { onPress: () => void }) => (
  <View style={styles.fabContainer}>
    <TouchableOpacity
      style={styles.fabWrapper}
      onPress={onPress}
      activeOpacity={0.88}
    >
      <View style={styles.fabCircle}>
        <Plus color="#FFFFFF" size={26} strokeWidth={2.5} />
      </View>
    </TouchableOpacity>
    <Text style={styles.fabLabel}>Tạo mới</Text>
  </View>
);

const TabNavigator = () => (
  <Tab.Navigator
    screenOptions={{
      headerShown: false,
      tabBarStyle: {
        backgroundColor: '#111827',
        borderTopWidth: 1,
        borderTopColor: 'rgba(255,255,255,0.06)',
        height: 80,
        paddingBottom: 20,
        paddingTop: 10,
        position: 'absolute',
        bottom: 0,
        left: 0,
        right: 0,
        shadowColor: '#000',
        shadowOffset: { width: 0, height: -6 },
        shadowOpacity: 0.3,
        shadowRadius: 12,
        elevation: 12,
      },
      tabBarActiveTintColor: theme.colors.primary,
      tabBarInactiveTintColor: '#475569',
      tabBarLabelStyle: {
        fontSize: 10,
        fontWeight: '700',
        marginTop: 4,
        textTransform: 'uppercase',
        letterSpacing: 0.5,
      },
      tabBarHideOnKeyboard: true,
    }}
  >
    <Tab.Screen
      name="Lobby"
      component={HomeScreen}
      options={{
        tabBarIcon: ({ color, size, focused }) => (
          <Home
            color={color}
            size={size}
            fill={focused ? color : 'transparent'}
            strokeWidth={focused ? 2.5 : 2}
          />
        ),
        tabBarLabel: 'Sảnh',
      }}
    />
    <Tab.Screen
      name="Discover"
      component={DiscoverScreen}
      options={{
        tabBarIcon: ({ color, size, focused }) => (
          <Compass
            color={color}
            size={size}
            fill={focused ? color : 'transparent'}
            strokeWidth={focused ? 2.5 : 2}
          />
        ),
        tabBarLabel: 'Khám phá',
      }}
    />
    <Tab.Screen
      name="AddZone"
      component={DummyScreen}
      listeners={({ navigation }) => ({
        tabPress: e => {
          e.preventDefault();
          navigation.getParent()?.navigate('CreateZone', {});
        },
      })}
      options={({ navigation }) => ({
        tabBarLabel: () => null,
        tabBarIcon: () => null,
        tabBarButton: () => (
          <AddZoneButton
            onPress={() => {
              navigation.getParent()?.navigate('CreateZone', {});
            }}
          />
        ),
      })}
    />
    <Tab.Screen
      name="Groups"
      component={GroupsScreen}
      options={{
        tabBarIcon: ({ color, size, focused }) => (
          <Users
            color={color}
            size={size}
            fill={focused ? color : 'transparent'}
            strokeWidth={focused ? 2.5 : 2}
          />
        ),
        tabBarLabel: 'Đội',
      }}
    />
    <Tab.Screen
      name="Profile"
      component={ProfileScreen}
      options={{
        tabBarIcon: ({ color, size, focused }) => (
          <User
            color={color}
            size={size}
            fill={focused ? color : 'transparent'}
            strokeWidth={focused ? 2.5 : 2}
          />
        ),
        tabBarLabel: 'Hồ sơ',
      }}
    />
  </Tab.Navigator>
);

const AuthNavigator = () => (
  <Stack.Navigator screenOptions={{
    headerShown: false,
    animation: 'slide_from_right',
    contentStyle: { backgroundColor: theme.colors.background },
  }}>
    <Stack.Screen name="Login" component={LoginScreen} />
    <Stack.Screen name="Register" component={RegisterScreen} />
    <Stack.Screen name="ForgotPassword" component={ForgotPasswordScreen} />
  </Stack.Navigator>
);

const MainNavigator = () => (
  <>
    <RealtimeSocketBridge />
    <Stack.Navigator
      screenOptions={{
        headerShown: false,
        contentStyle: { backgroundColor: theme.colors.background },
      }}
    >
      <Stack.Screen name="MainTabs" component={TabNavigator} />
      <Stack.Screen name="ZoneDetails" component={ZoneDetailsScreen} />
      <Stack.Screen name="CreateZone" component={CreateZoneScreen} options={{ animation: 'slide_from_bottom' }} />
      <Stack.Screen name="EditProfile" component={EditProfileScreen} />
      <Stack.Screen name="AddGameProfile" component={AddGameProfileScreen} />
      <Stack.Screen name="TeamZoneVNs" component={TeamZoneVNsScreen} />
      <Stack.Screen name="MyZones" component={MyZonesScreen} />
      <Stack.Screen name="Notifications" component={NotificationsScreen} />
      <Stack.Screen name="ChatRoom" component={ChatRoomScreen} />
      <Stack.Screen name="Leaderboard" component={LeaderboardScreen} />
      <Stack.Screen name="Friends" component={FriendsScreen} />
      <Stack.Screen name="PublicProfile" component={PublicProfileScreen} />
      <Stack.Screen name="InviteFriends" component={InviteFriendsScreen} />
      <Stack.Screen name="BlockedUsers" component={BlockedUsersScreen} />
      <Stack.Screen name="QuickMatch" component={QuickMatchScreen} />
    </Stack.Navigator>
  </>
);

export const AppNavigator = () => {
  const isAuthenticated = useAuthStore(state => state.isAuthenticated);
  const [showOnboarding, setShowOnboarding] = React.useState<boolean>(false);
  const [isReady] = React.useState(true); // Force ready to true immediately

  React.useEffect(() => {
    const checkOnboarding = async () => {
      console.log('AppNavigator: Starting onboarding check...');
      try {
        const value = await AsyncStorage.getItem('@onboarding_completed');
        console.log('AppNavigator: Onboarding value is:', value);
        if (value === null) {
          setShowOnboarding(true);
        }
      } catch (err) {
        console.error('AppNavigator: Onboarding check error:', err);
      }
    };
    checkOnboarding();
  }, []);

  React.useEffect(() => {
    if (!isAuthenticated) return;
    void registerPushTokenWithBackend();

    const sub = Notifications.addNotificationResponseReceivedListener(
      response => {
        const data = response.notification.request.content.data as
          | { type?: string; groupId?: string }
          | undefined;
        if (
          data?.type === 'QUICK_MATCH_FOUND' &&
          data.groupId &&
          navigationRef.isReady()
        ) {
          (navigationRef as any).navigate('App', {
            screen: 'ChatRoom',
            params: {
              groupId: data.groupId,
              groupName: 'Phòng Quick Match',
            },
          });
        }
      },
    );

    return () => {
      sub.remove();
    };
  }, [isAuthenticated]);

  if (!isReady) {
    return (
      <View
        style={{
          flex: 1,
          backgroundColor: '#0F172A',
          justifyContent: 'center',
          alignItems: 'center',
        }}
      >
        <Text style={{ color: '#FFFFFF' }}>Loading...</Text>
      </View>
    );
  }

  return (
    <NavigationContainer
      ref={navigationRef}
      linking={linking}
      theme={{
      ...DarkTheme,
      colors: {
        ...DarkTheme.colors,
        background: theme.colors.background,
        card: theme.colors.background,
        primary: theme.colors.primary,
        text: theme.colors.text,
        border: theme.colors.border,
      },
      }}
    >
      <Stack.Navigator screenOptions={{
        headerShown: false,
        contentStyle: { backgroundColor: theme.colors.background },
      }}>
        {showOnboarding ? (
          <Stack.Screen name="Onboarding" component={OnboardingScreen} />
        ) : null}
        <Stack.Screen
          name="App"
          component={isAuthenticated ? MainNavigator : AuthNavigator}
        />
        <Stack.Screen name="ResetPassword" component={ResetPasswordScreen} />
      </Stack.Navigator>
    </NavigationContainer>
  );
};

const styles = StyleSheet.create({
  fabContainer: {
    position: 'absolute',
    top: -28,
    alignSelf: 'center',
    alignItems: 'center',
    justifyContent: 'center',
    width: 64,
  },
  fabWrapper: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  fabCircle: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: theme.colors.buttonSolidPrimary,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.14)',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.35,
    shadowRadius: 10,
    elevation: 10,
  },
  fabLabel: {
    marginTop: 6,
    fontSize: 10,
    fontWeight: '700',
    color: '#475569',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
});
