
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
  const { login, verifyOtp } = useTenantAuth();
  
  const [step, setStep] = useState<'credentials' | 'otp'>('credentials');
  const [referenceCode, setReferenceCode] = useState('');
  const [email, setEmail] = useState('');
  const [otp, setOtp] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [successMessage, setSuccessMessage] = useState('');
  const [showErrorModal, setShowErrorModal] = useState(false);
  const [errorModalMessage, setErrorModalMessage] = useState('');

  const handleLogin = async () => {
    console.log('User tapped Login button');
    setError('');
    setSuccessMessage('');
    
    if (!referenceCode.trim() || !email.trim()) {
      setError('Please enter both reference code and email');
      setErrorModalMessage('Please enter both reference code and email');
      setShowErrorModal(true);
      return;
    }

    setLoading(true);
    try {
      const result = await login(referenceCode.trim(), email.trim());
      
      if (result.success) {
        console.log('Login successful, moving to OTP step');
        setSuccessMessage(result.message);
        setStep('otp');
      } else {
        setError(result.message || 'Login failed');
        setErrorModalMessage(result.message || 'Login failed. Please check your reference code and email.');
        setShowErrorModal(true);
      }
    } catch (err) {
      console.error('Login error:', err);
      const errorMsg = 'An error occurred. Please try again.';
      setError(errorMsg);
      setErrorModalMessage(errorMsg);
      setShowErrorModal(true);
    } finally {
      setLoading(false);
    }
  };

  const handleVerifyOtp = async () => {
    console.log('User tapped Verify OTP button');
    setError('');
    
    if (!otp.trim()) {
      setError('Please enter the OTP code');
      setErrorModalMessage('Please enter the OTP code');
      setShowErrorModal(true);
      return;
    }

    setLoading(true);
    try {
      const result = await verifyOtp(referenceCode.trim(), email.trim(), otp.trim());
      
      if (result.success) {
        console.log('OTP verified, navigating to dashboard');
        router.replace('/(tabs)/(home)/');
      } else {
        setError(result.message || 'Invalid OTP code');
        setErrorModalMessage(result.message || 'Invalid OTP code. Please try again.');
        setShowErrorModal(true);
      }
    } catch (err) {
      console.error('OTP verification error:', err);
      const errorMsg = 'An error occurred. Please try again.';
      setError(errorMsg);
      setErrorModalMessage(errorMsg);
      setShowErrorModal(true);
    } finally {
      setLoading(false);
    }
  };

  const handleBackToCredentials = () => {
    console.log('User tapped Back button');
    setStep('credentials');
    setOtp('');
    setError('');
    setSuccessMessage('');
  };

  const errorDisplay = error || '';
  const successDisplay = successMessage || '';

  return (
    <SafeAreaView style={styles.safeArea}>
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
            {step === 'credentials' ? (
              <>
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

                <Text style={styles.label}>Email Address</Text>
                <TextInput
                  style={styles.input}
                  placeholder="Enter your email"
                  placeholderTextColor={colors.textSecondary}
                  value={email}
                  onChangeText={setEmail}
                  keyboardType="email-address"
                  autoCapitalize="none"
                  autoCorrect={false}
                  editable={!loading}
                />

                {errorDisplay ? (
                  <View style={styles.errorContainer}>
                    <IconSymbol
                      ios_icon_name="exclamationmark.triangle"
                      android_material_icon_name="error"
                      size={20}
                      color={colors.error}
                    />
                    <Text style={styles.errorText}>{errorDisplay}</Text>
                  </View>
                ) : null}

                <TouchableOpacity
                  style={[styles.button, loading && styles.buttonDisabled]}
                  onPress={handleLogin}
                  disabled={loading}
                >
                  {loading ? (
                    <ActivityIndicator color="#FFFFFF" />
                  ) : (
                    <Text style={styles.buttonText}>Send OTP</Text>
                  )}
                </TouchableOpacity>
              </>
            ) : (
              <>
                <TouchableOpacity
                  style={styles.backButton}
                  onPress={handleBackToCredentials}
                  disabled={loading}
                >
                  <IconSymbol
                    ios_icon_name="chevron.left"
                    android_material_icon_name="arrow-back"
                    size={24}
                    color={colors.primary}
                  />
                  <Text style={styles.backButtonText}>Back</Text>
                </TouchableOpacity>

                {successDisplay ? (
                  <View style={styles.successContainer}>
                    <IconSymbol
                      ios_icon_name="checkmark.circle"
                      android_material_icon_name="check-circle"
                      size={20}
                      color={colors.success}
                    />
                    <Text style={styles.successText}>{successDisplay}</Text>
                  </View>
                ) : null}

                <Text style={styles.label}>Enter OTP Code</Text>
                <TextInput
                  style={styles.input}
                  placeholder="Enter 6-digit code"
                  placeholderTextColor={colors.textSecondary}
                  value={otp}
                  onChangeText={setOtp}
                  keyboardType="number-pad"
                  maxLength={6}
                  autoFocus
                  editable={!loading}
                />

                {errorDisplay ? (
                  <View style={styles.errorContainer}>
                    <IconSymbol
                      ios_icon_name="exclamationmark.triangle"
                      android_material_icon_name="error"
                      size={20}
                      color={colors.error}
                    />
                    <Text style={styles.errorText}>{errorDisplay}</Text>
                  </View>
                ) : null}

                <TouchableOpacity
                  style={[styles.button, loading && styles.buttonDisabled]}
                  onPress={handleVerifyOtp}
                  disabled={loading}
                >
                  {loading ? (
                    <ActivityIndicator color="#FFFFFF" />
                  ) : (
                    <Text style={styles.buttonText}>Verify & Login</Text>
                  )}
                </TouchableOpacity>

                <TouchableOpacity
                  style={styles.resendButton}
                  onPress={handleLogin}
                  disabled={loading}
                >
                  <Text style={styles.resendButtonText}>Resend OTP</Text>
                </TouchableOpacity>
              </>
            )}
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
  container: {
    flex: 1,
  },
  scrollContent: {
    flexGrow: 1,
    paddingHorizontal: 24,
    paddingTop: 40,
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
  backButton: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 16,
  },
  backButtonText: {
    fontSize: 16,
    color: colors.primary,
    fontWeight: '600',
    marginLeft: 4,
  },
  resendButton: {
    alignItems: 'center',
    marginTop: 16,
  },
  resendButtonText: {
    fontSize: 14,
    color: colors.secondary,
    fontWeight: '600',
  },
  errorContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FEE2E2',
    borderRadius: 8,
    padding: 12,
    marginTop: 16,
  },
  errorText: {
    color: colors.error,
    fontSize: 14,
    marginLeft: 8,
    flex: 1,
  },
  successContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#D1FAE5',
    borderRadius: 8,
    padding: 12,
    marginBottom: 16,
  },
  successText: {
    color: colors.success,
    fontSize: 14,
    marginLeft: 8,
    flex: 1,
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
