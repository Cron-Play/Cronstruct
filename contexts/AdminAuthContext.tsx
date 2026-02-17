
import React, { createContext, useContext, useState, useEffect } from 'react';
import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';
import { api, authenticatedApi, setAuthToken } from '@/utils/errorLogger';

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
        console.log('[AdminAuth] Found saved auth, verifying token with backend');
        
        // Set token in API client
        setAuthToken(savedToken);
        setToken(savedToken);
        setAdmin(JSON.parse(savedAdmin));
        
        // Verify token is still valid by calling /me endpoint
        const meResult = await authenticatedApi.get<{ admin: AdminUser }>('/api/auth/admin/me');
        
        if (meResult.error) {
          console.log('[AdminAuth] Token expired, clearing saved auth');
          // Token expired, clear saved data
          if (Platform.OS === 'web') {
            localStorage.removeItem('admin_token');
            localStorage.removeItem('admin_data');
          } else {
            await SecureStore.deleteItemAsync('admin_token');
            await SecureStore.deleteItemAsync('admin_data');
          }
          setAuthToken(null);
          setToken(null);
          setAdmin(null);
        } else {
          console.log('[AdminAuth] Token verified successfully');
          // Update admin data with fresh data from server
          if (meResult.data?.admin) {
            setAdmin(meResult.data.admin);
            if (Platform.OS === 'web') {
              localStorage.setItem('admin_data', JSON.stringify(meResult.data.admin));
            } else {
              await SecureStore.setItemAsync('admin_data', JSON.stringify(meResult.data.admin));
            }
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
    
    const result = await api.post<{ success: boolean; admin: AdminUser; token: string }>(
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
    
    if (!result.data?.admin || !result.data?.success || !result.data?.token) {
      return {
        success: false,
        message: 'Invalid response from server'
      };
    }
    
    try {
      // Save token and admin data
      if (Platform.OS === 'web') {
        localStorage.setItem('admin_token', result.data.token);
        localStorage.setItem('admin_data', JSON.stringify(result.data.admin));
      } else {
        await SecureStore.setItemAsync('admin_token', result.data.token);
        await SecureStore.setItemAsync('admin_data', JSON.stringify(result.data.admin));
      }
      
      // Set token in API client for subsequent requests
      setAuthToken(result.data.token);
      setToken(result.data.token);
      setAdmin(result.data.admin);
      
      console.log('[AdminAuth] Login successful, token saved');
      return { success: true };
    } catch (error) {
      console.error('[AdminAuth] Error saving auth:', error);
      return { success: false, message: 'Failed to save authentication' };
    }
  };

  const logout = async () => {
    console.log('[AdminAuth] Logging out');
    try {
      // Call backend logout (optional - tokens are stateless)
      await authenticatedApi.post('/api/auth/admin/logout', {});
      
      if (Platform.OS === 'web') {
        localStorage.removeItem('admin_token');
        localStorage.removeItem('admin_data');
      } else {
        await SecureStore.deleteItemAsync('admin_token');
        await SecureStore.deleteItemAsync('admin_data');
      }
    } catch (error) {
      console.error('[AdminAuth] Error during logout:', error);
    } finally {
      setAuthToken(null);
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
    
    const result = await authenticatedApi.get<{ admin: AdminUser }>('/api/auth/admin/me');
    
    if (result.error) {
      console.error('[AdminAuth] Failed to refresh admin data:', result.error);
      if (result.status === 401 || result.status === 403) {
        await logout();
      }
      return;
    }
    
    if (result.data?.admin) {
      setAdmin(result.data.admin);
      if (Platform.OS === 'web') {
        localStorage.setItem('admin_data', JSON.stringify(result.data.admin));
      } else {
        await SecureStore.setItemAsync('admin_data', JSON.stringify(result.data.admin));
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
