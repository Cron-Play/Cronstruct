
import React, { createContext, useContext, useState, useEffect } from 'react';
import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';
import { api } from '@/utils/errorLogger';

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
  isAuthenticated: boolean;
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
      let savedLoggedIn: string | null = null;
      let savedAdmin: string | null = null;

      if (Platform.OS === 'web') {
        savedLoggedIn = localStorage.getItem('admin_logged_in');
        savedAdmin = localStorage.getItem('admin_data');
      } else {
        savedLoggedIn = await SecureStore.getItemAsync('admin_logged_in');
        savedAdmin = await SecureStore.getItemAsync('admin_data');
      }
      
      if (savedLoggedIn === 'true' && savedAdmin) {
        console.log('[AdminAuth] Found saved auth, verifying session with backend');
        setToken('session');
        setAdmin(JSON.parse(savedAdmin));
        
        // Verify session is still valid by calling /me endpoint
        const meResult = await api.get<AdminUser>('/api/auth/admin/me');
        
        if (meResult.error) {
          console.log('[AdminAuth] Session expired, clearing saved auth');
          // Session expired, clear saved data
          if (Platform.OS === 'web') {
            localStorage.removeItem('admin_logged_in');
            localStorage.removeItem('admin_data');
          } else {
            await SecureStore.deleteItemAsync('admin_logged_in');
            await SecureStore.deleteItemAsync('admin_data');
          }
          setToken(null);
          setAdmin(null);
        } else {
          console.log('[AdminAuth] Session verified successfully');
          // Update admin data with fresh data from server
          setAdmin(meResult.data!);
          if (Platform.OS === 'web') {
            localStorage.setItem('admin_data', JSON.stringify(meResult.data));
          } else {
            await SecureStore.setItemAsync('admin_data', JSON.stringify(meResult.data));
          }
        }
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
    
    const result = await api.post<{ success: boolean; admin: AdminUser }>(
      '/api/auth/admin/login',
      { code, password }
    );
    
    if (result.error) {
      console.error('[AdminAuth] Login failed:', result.error);
      
      // Provide user-friendly error messages
      let errorMessage = result.error;
      if (result.status === 401) {
        errorMessage = 'Invalid admin code or password';
      } else if (result.status === 403) {
        errorMessage = 'Access denied. Your account may be inactive.';
      } else if (result.status === 0 || errorMessage.includes('Network')) {
        errorMessage = 'Unable to connect to server. Please check your internet connection.';
      }
      
      return {
        success: false,
        message: errorMessage
      };
    }
    
    if (!result.data?.admin || !result.data?.success) {
      return {
        success: false,
        message: 'Invalid response from server'
      };
    }
    
    try {
      // Session-based auth - no token needed, cookies handle it
      // Just save admin data for local state
      if (Platform.OS === 'web') {
        localStorage.setItem('admin_data', JSON.stringify(result.data.admin));
        localStorage.setItem('admin_logged_in', 'true');
      } else {
        await SecureStore.setItemAsync('admin_data', JSON.stringify(result.data.admin));
        await SecureStore.setItemAsync('admin_logged_in', 'true');
      }
      
      setToken('session'); // Placeholder - actual auth is via cookies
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
      // Call backend logout to destroy session
      await api.post('/api/auth/admin/logout', {});
      
      if (Platform.OS === 'web') {
        localStorage.removeItem('admin_logged_in');
        localStorage.removeItem('admin_data');
      } else {
        await SecureStore.deleteItemAsync('admin_logged_in');
        await SecureStore.deleteItemAsync('admin_data');
      }
    } catch (error) {
      console.error('[AdminAuth] Error during logout:', error);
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
    
    const result = await api.get<AdminUser>('/api/auth/admin/me');
    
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

  const isAuthenticated = admin !== null && token !== null;

  return (
    <AdminAuthContext.Provider
      value={{
        admin,
        token,
        isLoading,
        isAuthenticated,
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
