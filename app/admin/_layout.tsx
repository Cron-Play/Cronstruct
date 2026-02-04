
import React, { useEffect } from 'react';
import { Stack, useRouter, useSegments } from 'expo-router';
import { AdminAuthProvider, useAdminAuth } from '@/contexts/AdminAuthContext';
import { View, ActivityIndicator } from 'react-native';
import { colors } from '@/styles/commonStyles';

function AdminNavigator() {
  const { admin, isLoading } = useAdminAuth();
  const router = useRouter();
  const segments = useSegments();

  useEffect(() => {
    if (isLoading) return;

    const inAdminGroup = segments[0] === 'admin';
    const onLoginScreen = segments[1] === 'login';

    console.log('[AdminNavigator] Auth state:', { 
      admin: !!admin, 
      inAdminGroup, 
      onLoginScreen, 
      segments: segments.join('/') 
    });

    // Only redirect if not authenticated AND trying to access protected routes (not login)
    if (!admin && inAdminGroup && !onLoginScreen) {
      console.log('[AdminNavigator] Not authenticated, redirecting to login');
      router.replace('/admin/login');
    } 
    // Only redirect to dashboard if authenticated AND on login screen
    else if (admin && inAdminGroup && onLoginScreen) {
      console.log('[AdminNavigator] Already authenticated, redirecting to dashboard');
      router.replace('/admin/dashboard');
    }
  }, [admin, isLoading, segments]);

  if (isLoading) {
    return (
      <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: colors.background }}>
        <ActivityIndicator size="large" color={colors.primary} />
      </View>
    );
  }

  return (
    <Stack screenOptions={{ headerShown: false }}>
      <Stack.Screen name="login" />
      <Stack.Screen name="dashboard" />
      <Stack.Screen name="properties/index" />
      <Stack.Screen name="properties/[id]" />
      <Stack.Screen name="tenants/index" />
      <Stack.Screen name="tenants/[id]" />
      <Stack.Screen name="leases/index" />
      <Stack.Screen name="invoices/index" />
      <Stack.Screen name="payments/index" />
      <Stack.Screen name="users/index" />
      <Stack.Screen name="documents/index" />
      <Stack.Screen name="reports/index" />
    </Stack>
  );
}

export default function AdminLayout() {
  return (
    <AdminAuthProvider>
      <AdminNavigator />
    </AdminAuthProvider>
  );
}
