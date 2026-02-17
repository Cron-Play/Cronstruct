
import "react-native-reanimated";
import React, { useEffect, useState } from "react";
import { useFonts } from "expo-font";
import { Stack, useRouter, useSegments } from "expo-router";
import * as SplashScreen from "expo-splash-screen";
import { SystemBars } from "react-native-edge-to-edge";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import { useColorScheme, View, ActivityIndicator, Text } from "react-native";
import { useNetworkState } from "expo-network";
import {
  DarkTheme,
  DefaultTheme,
  Theme,
  ThemeProvider,
} from "@react-navigation/native";
import { StatusBar } from "expo-status-bar";
import { WidgetProvider } from "@/contexts/WidgetContext";
import { TenantAuthProvider, useTenantAuth } from "@/contexts/TenantAuthContext";
import { colors } from "@/styles/commonStyles";
// Note: Error logging is auto-initialized via index.ts import

// Prevent the splash screen from auto-hiding before asset loading is complete.
SplashScreen.preventAutoHideAsync();

export const unstable_settings = {
  initialRouteName: "index", // Ensure any route can link back to `/`
};

// Auth-aware navigation component
function RootNavigator() {
  const { tenant, isLoading } = useTenantAuth();
  const segments = useSegments();
  const router = useRouter();
  const [hasNavigated, setHasNavigated] = React.useState(false);

  useEffect(() => {
    if (isLoading) return;

    const inAuthGroup = segments[0] === 'login';
    const inAdminGroup = segments[0] === 'admin';
    const inTabsGroup = segments[0] === '(tabs)';
    const onIndexScreen = segments.length === 0 || segments[0] === 'index';

    console.log('[Navigation] Segments:', segments, 'Tenant:', !!tenant, 'Loading:', isLoading);

    // Don't redirect if navigating to admin routes
    if (inAdminGroup) {
      console.log('[Navigation] Admin route detected, skipping tenant auth guard');
      return;
    }

    // Don't redirect if on index/welcome screen
    if (onIndexScreen) {
      console.log('[Navigation] On index screen, no redirect needed');
      return;
    }

    // Redirect to login if not authenticated and trying to access protected tenant routes
    if (!tenant && inTabsGroup && !hasNavigated) {
      console.log('[Navigation] Not authenticated, redirecting to login');
      setHasNavigated(true);
      router.replace('/login');
    } 
    // Redirect to app if authenticated and on login screen
    else if (tenant && inAuthGroup && !hasNavigated) {
      console.log('[Navigation] Authenticated, redirecting to app');
      setHasNavigated(true);
      router.replace('/(tabs)/(home)/');
    }
    
    // Reset navigation flag when segments change
    if (hasNavigated) {
      const timer = setTimeout(() => setHasNavigated(false), 100);
      return () => clearTimeout(timer);
    }
  }, [tenant, isLoading, segments, hasNavigated]);

  if (isLoading) {
    return (
      <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: colors.background }}>
        <ActivityIndicator size="large" color={colors.primary} />
        <Text style={{ marginTop: 16, fontSize: 16, color: colors.textSecondary }}>
          Loading...
        </Text>
      </View>
    );
  }

  return (
    <Stack screenOptions={{ headerShown: false }}>
      <Stack.Screen name="index" />
      <Stack.Screen name="login" />
      <Stack.Screen name="(tabs)" />
      <Stack.Screen name="admin" />
    </Stack>
  );
}

export default function RootLayout() {
  const colorScheme = useColorScheme();
  const networkState = useNetworkState();
  const [loaded] = useFonts({
    SpaceMono: require("../assets/fonts/SpaceMono-Regular.ttf"),
  });

  useEffect(() => {
    if (loaded) {
      SplashScreen.hideAsync();
    }
  }, [loaded]);

  React.useEffect(() => {
    if (
      !networkState.isConnected &&
      networkState.isInternetReachable === false
    ) {
      console.log('🔌 You are offline - changes will be synced when back online');
    }
  }, [networkState.isConnected, networkState.isInternetReachable]);

  if (!loaded) {
    return null;
  }

  const CustomDefaultTheme: Theme = {
    ...DefaultTheme,
    dark: false,
    colors: {
      primary: "rgb(30, 58, 138)", // CronStruct Blue
      background: "rgb(249, 250, 251)", // Light Grey
      card: "rgb(255, 255, 255)", // White
      text: "rgb(17, 24, 39)", // Dark Grey
      border: "rgb(229, 231, 235)", // Light Border
      notification: "rgb(239, 68, 68)", // Red
    },
  };

  const CustomDarkTheme: Theme = {
    ...DarkTheme,
    colors: {
      primary: "rgb(59, 130, 246)", // Bright Blue
      background: "rgb(17, 24, 39)", // Dark Grey
      card: "rgb(31, 41, 55)", // Dark Card
      text: "rgb(243, 244, 246)", // Light Grey
      border: "rgb(55, 65, 81)", // Dark Border
      notification: "rgb(248, 113, 113)", // Light Red
    },
  };
  
  return (
    <>
      <StatusBar style="auto" animated />
        <ThemeProvider
          value={colorScheme === "dark" ? CustomDarkTheme : CustomDefaultTheme}
        >
          <TenantAuthProvider>
            <WidgetProvider>
              <GestureHandlerRootView>
                <RootNavigator />
                <SystemBars style={"auto"} />
              </GestureHandlerRootView>
            </WidgetProvider>
          </TenantAuthProvider>
        </ThemeProvider>
    </>
  );
}
