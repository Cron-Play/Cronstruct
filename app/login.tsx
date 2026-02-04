
import React, { useState } from 'react';
import {
  View,
  Text,
  TextInput,
  StyleSheet,
  TouchableOpacity,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  ActivityIndicator,
} from 'react-native';
import { useRouter } from 'expo-router';
import { useTenantAuth } from '@/contexts/TenantAuthContext';
import { colors } from '@/styles/commonStyles';
import { IconSymbol } from '@/components/IconSymbol';
import { SafeAreaView } from 'react-native-safe-area-context';
import { CustomModal } from '@/components/LoadingButton';

export default function LoginScreen() {
  const router = useRouter();
  const { login } = useTenantAuth();
  
  const [referenceCode, setReferenceCode] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [showErrorModal, setShowErrorModal] = useState(false);
  const [errorModalMessage, setErrorModalMessage] = useState('');

  const handleLogin = async () => {
    console.log('User tapped Login button');
    
    if (!referenceCode.trim() || !password.trim()) {
      setErrorModalMessage('Please enter both tenant code and password');
      setShowErrorModal(true);
      return;
    }

    setLoading(true);
    try {
      const result = await login(referenceCode.trim(), password.trim());
      
      if (result.success) {
        console.log('Login successful, navigating to dashboard');
        router.replace('/(tabs)/(home)/');
      } else {
        setErrorModalMessage(result.message || 'Invalid credentials. Please check your tenant code and password.');
        setShowErrorModal(true);
      }
    } catch (err) {
      console.error('Login error:', err);
      setErrorModalMessage('An error occurred. Please try again.');
      setShowErrorModal(true);
    } finally {
      setLoading(false);
    }
  };

  const navigateToAdminLogin = () => {
    console.log('[TenantLogin] User tapped Admin Login button');
    console.log('[TenantLogin] Navigating to /admin/login');
    try {
      router.push('/admin/login');
      console.log('[TenantLogin] Navigation command executed');
    } catch (error) {
      console.error('[TenantLogin] Navigation error:', error);
    }
  };

  return (
    <SafeAreaView style={styles.safeArea}>
      {/* Admin Login Button - Top Right */}
      <View style={styles.topBar}>
        <TouchableOpacity
          style={styles.adminButton}
          onPress={navigateToAdminLogin}
          activeOpacity={0.7}
        >
          <IconSymbol
            ios_icon_name="person.badge.key"
            android_material_icon_name="settings"
            size={20}
            color={colors.primary}
          />
          <Text style={styles.adminButtonText}>Admin Login</Text>
        </TouchableOpacity>
      </View>

      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        style={styles.container}
      >
        <ScrollView
          contentContainerStyle={styles.scrollContent}
          keyboardShouldPersistTaps="handled"
        >
          {/* Logo/Header */}
          <View style={styles.header}>
            <View style={styles.logoContainer}>
              <IconSymbol
                ios_icon_name="building.2"
                android_material_icon_name="business"
                size={64}
                color={colors.primary}
              />
            </View>
            <Text style={styles.title}>CronStruct</Text>
            <Text style={styles.subtitle}>Tenant Portal</Text>
          </View>

          {/* Form */}
          <View style={styles.formContainer}>
            <Text style={styles.label}>Tenant Code</Text>
            <TextInput
              style={styles.input}
              placeholder="Enter your tenant code"
              placeholderTextColor={colors.textSecondary}
              value={referenceCode}
              onChangeText={setReferenceCode}
              autoCapitalize="characters"
              autoCorrect={false}
              editable={!loading}
            />

            <Text style={styles.label}>Password</Text>
            <TextInput
              style={styles.input}
              placeholder="Enter your password"
              placeholderTextColor={colors.textSecondary}
              value={password}
              onChangeText={setPassword}
              secureTextEntry
              autoCapitalize="none"
              autoCorrect={false}
              editable={!loading}
            />

            <TouchableOpacity
              style={[styles.button, loading && styles.buttonDisabled]}
              onPress={handleLogin}
              disabled={loading}
            >
              {loading ? (
                <ActivityIndicator color="#FFFFFF" />
              ) : (
                <Text style={styles.buttonText}>Sign In</Text>
              )}
            </TouchableOpacity>
          </View>

          {/* Footer */}
          <View style={styles.footer}>
            <Text style={styles.footerText}>
              Secure tenant portal for CronStruct properties
            </Text>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>

      {/* Error Modal */}
      <CustomModal
        visible={showErrorModal}
        title="Error"
        message={errorModalMessage}
        onClose={() => setShowErrorModal(false)}
        type="error"
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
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
  container: {
    flex: 1,
  },
  scrollContent: {
    flexGrow: 1,
    paddingHorizontal: 24,
    paddingTop: 20,
    paddingBottom: 24,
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
    marginBottom: 4,
  },
  subtitle: {
    fontSize: 18,
    color: colors.textSecondary,
    fontWeight: '500',
  },
  formContainer: {
    width: '100%',
    marginBottom: 32,
  },
  label: {
    fontSize: 16,
    fontWeight: '600',
    color: colors.text,
    marginBottom: 8,
    marginTop: 16,
  },
  input: {
    backgroundColor: colors.backgroundAlt,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 12,
    paddingHorizontal: 16,
    paddingVertical: 14,
    fontSize: 16,
    color: colors.text,
  },
  button: {
    backgroundColor: colors.primary,
    borderRadius: 12,
    paddingVertical: 16,
    alignItems: 'center',
    marginTop: 24,
  },
  buttonDisabled: {
    opacity: 0.6,
  },
  buttonText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '600',
  },
  footer: {
    alignItems: 'center',
    marginTop: 'auto',
  },
  footerText: {
    fontSize: 12,
    color: colors.textSecondary,
    textAlign: 'center',
  },
});
