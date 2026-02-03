
import React, { createContext, useContext, useState, useEffect } from 'react';
import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';

export interface AdminUser {
  id: string;
  code: string;
  name: string;
  email?: string;
  role: string;
}

interface AdminAuthContextType {
  admin: AdminUser | null;
  token: string | null;
  isLoading: boolean;
  login: (code: string, password: string) => Promise<{ success: boolean; message?: string }>;
  logout: () => Promise<void>;
  refreshAdmin: () => Promise<void>;
}

const AdminAuthContext = createContext<AdminAuthContextType | undefined>(undefined);

export function AdminAuthProvider({ children }: { children: React.ReactNode }) {
  const [admin, setAdmin] = useState<AdminUser | null>(null);
  const [token, setToken] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    loadSavedAuth();
  }, []);

  const loadSavedAuth = async () => {
    console.log('[AdminAuth] Loading saved authentication...');
    try {
      let savedToken: string | null = null;
      let savedAdmin: string | null = null;

      if (Platform.OS === 'web') {
        savedToken = localStorage.getItem('admin_token');
        savedAdmin = localStorage.getItem('admin_data');
      } else {
        savedToken = await SecureStore.getItemAsync('admin_token');
        savedAdmin = await SecureStore.getItemAsync('admin_data');
      }
      
      if (savedToken && savedAdmin) {
        console.log('[AdminAuth] Found saved auth, restoring session');
        setToken(savedToken);
        setAdmin(JSON.parse(savedAdmin));
      } else {
        console.log('[AdminAuth] No saved auth found');
      }
    } catch (error) {
      console.error('[AdminAuth] Error loading saved auth:', error);
    } finally {
      setIsLoading(false);
    }
  };

  const login = async (code: string, password: string): Promise<{ success: boolean; message?: string }> => {
    console.log('[AdminAuth] Login attempt:', { code });
    
    const { api } = await import('@/utils/errorLogger');
    
    const result = await api.post<{ token: string; admin: AdminUser }>(
      '/api/auth/admin/login',
      { code, password }
    );
    
    if (result.error) {
      console.error('[AdminAuth] Login failed:', result.error);
      return {
        success: false,
        message: result.error
      };
    }
    
    if (!result.data?.admin || !result.data?.token) {
      return {
        success: false,
        message: 'Invalid response from server'
      };
    }
    
    try {
      if (Platform.OS === 'web') {
        localStorage.setItem('admin_token', result.data.token);
        localStorage.setItem('admin_data', JSON.stringify(result.data.admin));
      } else {
        await SecureStore.setItemAsync('admin_token', result.data.token);
        await SecureStore.setItemAsync('admin_data', JSON.stringify(result.data.admin));
      }
      
      setToken(result.data.token);
      setAdmin(result.data.admin);
      
      console.log('[AdminAuth] Login successful');
      return { success: true };
    } catch (error) {
      console.error('[AdminAuth] Error saving auth:', error);
      return { success: false, message: 'Failed to save authentication' };
    }
  };

  const logout = async () => {
    console.log('[AdminAuth] Logging out');
    try {
      if (Platform.OS === 'web') {
        localStorage.removeItem('admin_token');
        localStorage.removeItem('admin_data');
      } else {
        await SecureStore.deleteItemAsync('admin_token');
        await SecureStore.deleteItemAsync('admin_data');
      }
    } catch (error) {
      console.error('[AdminAuth] Error clearing storage during logout:', error);
    } finally {
      setToken(null);
      setAdmin(null);
      console.log('[AdminAuth] Logout successful');
    }
  };

  const refreshAdmin = async () => {
    if (!token) {
      console.log('[AdminAuth] No token available for refresh');
      return;
    }
    
    console.log('[AdminAuth] Refreshing admin data');
    
    const { authenticatedApi } = await import('@/utils/errorLogger');
    const result = await authenticatedApi.get<AdminUser>('/api/auth/admin/me', token);
    
    if (result.error) {
      console.error('[AdminAuth] Failed to refresh admin data:', result.error);
      if (result.status === 401 || result.status === 403) {
        await logout();
      }
      return;
    }
    
    if (result.data) {
      setAdmin(result.data);
      if (Platform.OS === 'web') {
        localStorage.setItem('admin_data', JSON.stringify(result.data));
      } else {
        await SecureStore.setItemAsync('admin_data', JSON.stringify(result.data));
      }
      console.log('[AdminAuth] Admin data refreshed successfully');
    }
  };

  return (
    <AdminAuthContext.Provider
      value={{
        admin,
        token,
        isLoading,
        login,
        logout,
        refreshAdmin,
      }}
    >
      {children}
    </AdminAuthContext.Provider>
  );
}

export function useAdminAuth() {
  const context = useContext(AdminAuthContext);
  if (context === undefined) {
    throw new Error('useAdminAuth must be used within an AdminAuthProvider');
  }
  return context;
}
