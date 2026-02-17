
import React, { createContext, useContext, useState, useEffect } from 'react';
import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';
import { api } from '@/utils/errorLogger';

export interface Tenant {
  id: string;
  referenceCode: string;
  email: string;
  name: string;
  phoneNumber?: string;
  propertyUnit?: string;
  isActive: boolean;
}

interface TenantAuthContextType {
  tenant: Tenant | null;
  token: string | null;
  isLoading: boolean;
  isAuthenticated: boolean;
  login: (referenceCode: string, password: string) => Promise<{ success: boolean; message?: string }>;
  logout: () => Promise<void>;
  refreshTenant: () => Promise<void>;
}

const TenantAuthContext = createContext<TenantAuthContextType | undefined>(undefined);

export function TenantAuthProvider({ children }: { children: React.ReactNode }) {
  const [tenant, setTenant] = useState<Tenant | null>(null);
  const [token, setToken] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  // Load saved auth on mount
  useEffect(() => {
    loadSavedAuth();
  }, []);

  const loadSavedAuth = async () => {
    console.log('Loading saved authentication...');
    try {
      let savedLoggedIn: string | null = null;
      let savedTenant: string | null = null;

      if (Platform.OS === 'web') {
        savedLoggedIn = localStorage.getItem('tenant_logged_in');
        savedTenant = localStorage.getItem('tenant_data');
      } else {
        savedLoggedIn = await SecureStore.getItemAsync('tenant_logged_in');
        savedTenant = await SecureStore.getItemAsync('tenant_data');
      }
      
      if (savedLoggedIn === 'true' && savedTenant) {
        console.log('Found saved auth, verifying session with backend');
        setToken('session');
        setTenant(JSON.parse(savedTenant));
        
        // Verify session is still valid
        const meResult = await api.get<Tenant>('/api/auth/tenant/me');
        
        if (meResult.error) {
          console.log('Session expired, clearing saved auth');
          if (Platform.OS === 'web') {
            localStorage.removeItem('tenant_logged_in');
            localStorage.removeItem('tenant_data');
          } else {
            await SecureStore.deleteItemAsync('tenant_logged_in');
            await SecureStore.deleteItemAsync('tenant_data');
          }
          setToken(null);
          setTenant(null);
        } else {
          console.log('Session verified successfully');
          setTenant(meResult.data!);
          if (Platform.OS === 'web') {
            localStorage.setItem('tenant_data', JSON.stringify(meResult.data));
          } else {
            await SecureStore.setItemAsync('tenant_data', JSON.stringify(meResult.data));
          }
        }
      } else {
        console.log('No saved auth found');
      }
    } catch (error) {
      console.error('Error loading saved auth:', error);
    } finally {
      setIsLoading(false);
    }
  };

  const login = async (referenceCode: string, password: string): Promise<{ success: boolean; message?: string }> => {
    console.log('Tenant login attempt:', { referenceCode });
    
    const result = await api.post<{ success: boolean; tenant: Tenant }>(
      '/api/auth/tenant/login',
      { referenceCode, password }
    );
    
    if (result.error) {
      console.error('Login failed:', result.error);
      
      // Provide user-friendly error messages
      let errorMessage = result.error;
      if (result.status === 401) {
        errorMessage = 'Invalid reference code or password';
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
    
    if (!result.data?.tenant || !result.data?.success) {
      return {
        success: false,
        message: 'Invalid response from server'
      };
    }
    
    try {
      // Session-based auth - cookies handle it
      if (Platform.OS === 'web') {
        localStorage.setItem('tenant_data', JSON.stringify(result.data.tenant));
        localStorage.setItem('tenant_logged_in', 'true');
      } else {
        await SecureStore.setItemAsync('tenant_data', JSON.stringify(result.data.tenant));
        await SecureStore.setItemAsync('tenant_logged_in', 'true');
      }
      
      setToken('session');
      setTenant(result.data.tenant);
      
      console.log('Login successful, tenant authenticated');
      return { success: true };
    } catch (error) {
      console.error('Error saving auth:', error);
      return { success: false, message: 'Failed to save authentication' };
    }
  };

  const logout = async () => {
    console.log('Tenant logging out');
    try {
      // Call backend logout to destroy session
      await api.post('/api/auth/tenant/logout', {});
      
      if (Platform.OS === 'web') {
        localStorage.removeItem('tenant_logged_in');
        localStorage.removeItem('tenant_data');
      } else {
        await SecureStore.deleteItemAsync('tenant_logged_in');
        await SecureStore.deleteItemAsync('tenant_data');
      }
    } catch (error) {
      console.error('Error during logout:', error);
    } finally {
      setToken(null);
      setTenant(null);
      console.log('Logout successful - state cleared');
    }
  };

  const refreshTenant = async () => {
    if (!token) {
      console.log('No token available for refresh');
      return;
    }
    
    console.log('Refreshing tenant data');
    
    const result = await api.get<Tenant>('/api/auth/tenant/me');
    
    if (result.error) {
      console.error('Failed to refresh tenant data:', result.error);
      if (result.status === 401 || result.status === 403) {
        await logout();
      }
      return;
    }
    
    if (result.data) {
      setTenant(result.data);
      if (Platform.OS === 'web') {
        localStorage.setItem('tenant_data', JSON.stringify(result.data));
      } else {
        await SecureStore.setItemAsync('tenant_data', JSON.stringify(result.data));
      }
      console.log('Tenant data refreshed successfully');
    }
  };

  const isAuthenticated = tenant !== null && token !== null;

  return (
    <TenantAuthContext.Provider
      value={{
        tenant,
        token,
        isLoading,
        isAuthenticated,
        login,
        logout,
        refreshTenant,
      }}
    >
      {children}
    </TenantAuthContext.Provider>
  );
}

export function useTenantAuth() {
  const context = useContext(TenantAuthContext);
  if (context === undefined) {
    throw new Error('useTenantAuth must be used within a TenantAuthProvider');
  }
  return context;
}
