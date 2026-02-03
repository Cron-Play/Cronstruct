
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
  initialRouteName: "(tabs)", // Ensure any route can link back to `/`
};

// Auth-aware navigation component
function RootNavigator() {
  const { tenant, isLoading } = useTenantAuth();
  const segments = useSegments();
  const router = useRouter();

  useEffect(() => {
    if (isLoading) return;

    const inAuthGroup = segments[0] === 'login';

    if (!tenant && !inAuthGroup) {
      // Redirect to login if not authenticated
      console.log('[Navigation] Not authenticated, redirecting to login');
      router.replace('/login');
    } else if (tenant && inAuthGroup) {
      // Redirect to app if authenticated
      console.log('[Navigation] Authenticated, redirecting to app');
      router.replace('/(tabs)/(home)/');
    }
  }, [tenant, isLoading, segments]);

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
    <Stack>
      <Stack.Screen name="login" options={{ headerShown: false }} />
      <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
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
