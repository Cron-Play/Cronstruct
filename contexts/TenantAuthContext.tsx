
import React, { createContext, useContext, useState, useEffect } from 'react';
import * as SecureStore from 'expo-secure-store';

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
  login: (referenceCode: string, email: string) => Promise<{ success: boolean; message: string }>;
  verifyOtp: (referenceCode: string, email: string, otp: string) => Promise<{ success: boolean; message?: string }>;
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
      const savedToken = await SecureStore.getItemAsync('tenant_token');
      const savedTenant = await SecureStore.getItemAsync('tenant_data');
      
      if (savedToken && savedTenant) {
        console.log('Found saved auth, restoring session');
        setToken(savedToken);
        setTenant(JSON.parse(savedTenant));
      } else {
        console.log('No saved auth found');
      }
    } catch (error) {
      console.error('Error loading saved auth:', error);
    } finally {
      setIsLoading(false);
    }
  };

  const login = async (referenceCode: string, email: string): Promise<{ success: boolean; message: string }> => {
    console.log('Tenant login attempt:', { referenceCode, email });
    
    const { api } = await import('@/utils/errorLogger');
    const result = await api.post<{ success: boolean; message: string }>(
      '/api/auth/tenant/login',
      { referenceCode, email }
    );
    
    if (result.error) {
      console.error('Login failed:', result.error);
      return {
        success: false,
        message: result.error
      };
    }
    
    return result.data || { success: false, message: 'Unknown error occurred' };
  };

  const verifyOtp = async (referenceCode: string, email: string, otp: string): Promise<{ success: boolean; message?: string }> => {
    console.log('Verifying OTP:', { referenceCode, email, otp });
    
    const { api } = await import('@/utils/errorLogger');
    const result = await api.post<{ user: Tenant; token: string }>(
      '/api/auth/tenant/verify-otp',
      { referenceCode, email, otp }
    );
    
    if (result.error) {
      console.error('OTP verification failed:', result.error);
      return {
        success: false,
        message: result.error
      };
    }
    
    if (!result.data?.user || !result.data?.token) {
      return {
        success: false,
        message: 'Invalid response from server'
      };
    }
    
    try {
      await SecureStore.setItemAsync('tenant_token', result.data.token);
      await SecureStore.setItemAsync('tenant_data', JSON.stringify(result.data.user));
      
      setToken(result.data.token);
      setTenant(result.data.user);
      
      console.log('OTP verified successfully, tenant logged in');
      return { success: true };
    } catch (error) {
      console.error('Error saving auth:', error);
      return { success: false, message: 'Failed to save authentication' };
    }
  };

  const logout = async () => {
    console.log('Tenant logging out');
    try {
      await SecureStore.deleteItemAsync('tenant_token');
      await SecureStore.deleteItemAsync('tenant_data');
    } catch (error) {
      console.error('Error clearing secure storage during logout:', error);
    } finally {
      // Always clear state, even if SecureStore fails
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
    
    const { authenticatedApi } = await import('@/utils/errorLogger');
    const result = await authenticatedApi.get<Tenant>('/api/auth/tenant/me', token);
    
    if (result.error) {
      console.error('Failed to refresh tenant data:', result.error);
      // If unauthorized, clear auth
      if (result.status === 401 || result.status === 403) {
        await logout();
      }
      return;
    }
    
    if (result.data) {
      setTenant(result.data);
      await SecureStore.setItemAsync('tenant_data', JSON.stringify(result.data));
      console.log('Tenant data refreshed successfully');
    }
  };

  return (
    <TenantAuthContext.Provider
      value={{
        tenant,
        token,
        isLoading,
        login,
        verifyOtp,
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
