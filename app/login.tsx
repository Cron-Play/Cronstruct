
import React, { useState } from 'react';
import { View, Text, TextInput, StyleSheet, TouchableOpacity, ActivityIndicator, Platform } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { useTenantAuth } from '@/contexts/TenantAuthContext';
import { colors } from '@/styles/commonStyles';
import { CustomModal } from '@/components/LoadingButton';
import { IconSymbol } from '@/components/IconSymbol';

export default function LoginScreen() {
  const [referenceCode, setReferenceCode] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [modalVisible, setModalVisible] = useState(false);
  const [modalTitle, setModalTitle] = useState('');
  const [modalMessage, setModalMessage] = useState('');
  const [modalType, setModalType] = useState<'error' | 'success'>('error');

  const { login } = useTenantAuth();
  const router = useRouter();

  const showModal = (title: string, message: string, type: 'error' | 'success' = 'error') => {
    setModalTitle(title);
    setModalMessage(message);
    setModalType(type);
    setModalVisible(true);
  };

  const handleLogin = async () => {
    console.log('User tapped Login button');
    
    if (!referenceCode.trim() || !password.trim()) {
      showModal('Validation Error', 'Please enter both reference code and password');
      return;
    }

    setLoading(true);
    console.log('Attempting tenant login with reference code:', referenceCode);

    try {
      const result = await login(referenceCode.trim(), password.trim());
      
      if (result.success) {
        console.log('Login successful, navigating to home');
        router.replace('/(tabs)/(home)');
      } else {
        console.error('Login failed:', result.message);
        
        // Provide more helpful error messages
        let errorMessage = result.message || 'Invalid credentials';
        if (errorMessage.includes('Network request failed') || errorMessage.includes('Failed to fetch')) {
          errorMessage = 'Unable to connect to the server. Please check your internet connection and try again.';
        } else if (errorMessage.includes('CORS')) {
          errorMessage = 'Server configuration error. Please contact support.';
        }
        
        showModal('Login Failed', errorMessage);
      }
    } catch (error: any) {
      console.error('Login error:', error);
      
      // Provide helpful error message for network issues
      let errorMessage = 'An unexpected error occurred. Please try again.';
      if (error.message && (error.message.includes('Network') || error.message.includes('fetch'))) {
        errorMessage = 'Unable to connect to the server. Please check your internet connection and try again.';
      }
      
      showModal('Error', errorMessage);
    } finally {
      setLoading(false);
    }
  };

  const navigateToAdminLogin = () => {
    console.log('User tapped Admin Login button');
    router.push('/admin/login');
  };

  return (
    <SafeAreaView style={styles.container}>
      {/* Admin Login Button - Top Right */}
      <View style={styles.topBar}>
        <TouchableOpacity
          style={styles.adminButton}
          onPress={navigateToAdminLogin}
        >
          <IconSymbol
            ios_icon_name="shield.fill"
            android_material_icon_name="admin-panel-settings"
            size={20}
            color={colors.primary}
          />
          <Text style={styles.adminButtonText}>Admin Login</Text>
        </TouchableOpacity>
      </View>

      <View style={styles.content}>
        <View style={styles.header}>
          <View style={styles.logoContainer}>
            <IconSymbol
              ios_icon_name="house.fill"
              android_material_icon_name="home"
              size={64}
              color={colors.primary}
            />
          </View>
          <Text style={styles.title}>CronStruct</Text>
          <Text style={styles.subtitle}>Tenant Portal</Text>
        </View>

        <View style={styles.form}>
          <View style={styles.inputContainer}>
            <Text style={styles.label}>Reference Code</Text>
            <TextInput
              style={styles.input}
              placeholder="Enter your reference code"
              placeholderTextColor={colors.textSecondary}
              value={referenceCode}
              onChangeText={setReferenceCode}
              autoCapitalize="characters"
              autoCorrect={false}
              editable={!loading}
            />
          </View>

          <View style={styles.inputContainer}>
            <Text style={styles.label}>Password</Text>
            <TextInput
              style={styles.input}
              placeholder="Enter your password"
              placeholderTextColor={colors.textSecondary}
              value={password}
              onChangeText={setPassword}
              secureTextEntry
              editable={!loading}
            />
          </View>

          <TouchableOpacity
            style={[styles.loginButton, loading && styles.loginButtonDisabled]}
            onPress={handleLogin}
            disabled={loading}
          >
            {loading ? (
              <ActivityIndicator color="#FFFFFF" />
            ) : (
              <Text style={styles.loginButtonText}>Sign In</Text>
            )}
          </TouchableOpacity>
        </View>

        <View style={styles.footer}>
          <Text style={styles.footerText}>Welcome to your tenant portal</Text>
          <Text style={styles.footerText}>Access your lease, invoices, and more</Text>
        </View>
      </View>

      <CustomModal
        visible={modalVisible}
        title={modalTitle}
        message={modalMessage}
        type={modalType}
        onClose={() => setModalVisible(false)}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
  },
  topBar: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    paddingHorizontal: 24,
    paddingTop: Platform.OS === 'android' ? 16 : 8,
    paddingBottom: 8,
  },
  adminButton: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.card,
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: colors.border,
    gap: 8,
  },
  adminButtonText: {
    fontSize: 14,
    fontWeight: '600',
    color: colors.primary,
  },
  content: {
    flex: 1,
    justifyContent: 'center',
    paddingHorizontal: Platform.OS === 'web' ? 40 : 24,
    maxWidth: Platform.OS === 'web' ? 500 : undefined,
    alignSelf: 'center',
    width: '100%',
  },
  header: {
    alignItems: 'center',
    marginBottom: 48,
  },
  logoContainer: {
    width: 100,
    height: 100,
    borderRadius: 20,
    backgroundColor: colors.highlight,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 16,
  },
  title: {
    fontSize: 32,
    fontWeight: 'bold',
    color: colors.text,
    marginBottom: 8,
  },
  subtitle: {
    fontSize: 18,
    color: colors.textSecondary,
  },
  form: {
    marginBottom: 32,
  },
  inputContainer: {
    marginBottom: 20,
  },
  label: {
    fontSize: 14,
    fontWeight: '600',
    color: colors.text,
    marginBottom: 8,
  },
  input: {
    backgroundColor: colors.card,
    borderRadius: 12,
    padding: 16,
    fontSize: 16,
    color: colors.text,
    borderWidth: 1,
    borderColor: colors.border,
  },
  loginButton: {
    backgroundColor: colors.primary,
    borderRadius: 12,
    padding: 16,
    alignItems: 'center',
    marginTop: 12,
  },
  loginButtonDisabled: {
    opacity: 0.6,
  },
  loginButtonText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '600',
  },
  footer: {
    alignItems: 'center',
    marginTop: 24,
  },
  footerText: {
    fontSize: 12,
    color: colors.textSecondary,
    marginBottom: 4,
  },
});
