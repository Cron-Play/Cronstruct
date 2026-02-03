
import React, { useEffect, useState } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, Platform, ScrollView, ActivityIndicator } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { useAdminAuth } from '@/contexts/AdminAuthContext';
import { colors } from '@/styles/commonStyles';
import { IconSymbol } from '@/components/IconSymbol';
import { CustomModal } from '@/components/LoadingButton';

interface Payment {
  id: string;
  tenantName: string;
  amount: number;
  paymentMethod: string;
  status: string;
  invoiceNumber?: string;
  transactionId?: string;
  createdAt: string;
}

export default function PaymentsScreen() {
  const router = useRouter();
  const { token } = useAdminAuth();
  
  const [payments, setPayments] = useState<Payment[]>([]);
  const [loading, setLoading] = useState(true);
  const [modalVisible, setModalVisible] = useState(false);
  const [modalTitle, setModalTitle] = useState('');
  const [modalMessage, setModalMessage] = useState('');
  const [modalType, setModalType] = useState<'error' | 'success'>('error');

  useEffect(() => {
    loadPayments();
  }, []);

  const loadPayments = async () => {
    console.log('[Payments] Loading payments');
    setLoading(true);
    
    try {
      const { authenticatedApi } = await import('@/utils/errorLogger');
      
      if (!token) {
        console.error('[Payments] No auth token available');
        setLoading(false);
        return;
      }

      const result = await authenticatedApi.get<Payment[]>('/api/admin/payments', token);
      
      if (result.error) {
        console.error('[Payments] Error loading payments:', result.error);
        setModalTitle('Error');
        setModalMessage('Failed to load payments: ' + result.error);
        setModalType('error');
        setModalVisible(true);
        setPayments([]);
      } else {
        console.log('[Payments] Loaded payments:', result.data?.length || 0);
        setPayments(result.data || []);
      }
    } catch (error) {
      console.error('[Payments] Exception loading payments:', error);
      setPayments([]);
    } finally {
      setLoading(false);
    }
  };

  const getStatusColor = (status: string) => {
    const statusLower = status.toLowerCase();
    if (statusLower === 'completed' || statusLower === 'success') return colors.success;
    if (statusLower === 'pending') return colors.warning;
    if (statusLower === 'failed') return colors.error;
    return colors.textSecondary;
  };

  const getPaymentMethodIcon = (method: string) => {
    const methodLower = method.toLowerCase();
    if (methodLower.includes('card') || methodLower.includes('credit')) {
      return { ios: 'creditcard', android: 'credit-card' };
    }
    if (methodLower.includes('bank') || methodLower.includes('eft')) {
      return { ios: 'building.columns', android: 'account-balance' };
    }
    return { ios: 'dollarsign.circle', android: 'payments' };
  };

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()} style={styles.backButton}>
          <IconSymbol ios_icon_name="chevron.left" android_material_icon_name="arrow-back" size={24} color={colors.text} />
        </TouchableOpacity>
        <Text style={styles.title}>Payments</Text>
      </View>

      {loading ? (
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color={colors.primary} />
        </View>
      ) : (
        <ScrollView style={styles.content} showsVerticalScrollIndicator={false}>
          {payments.length === 0 ? (
            <View style={styles.emptyState}>
              <IconSymbol ios_icon_name="creditcard" android_material_icon_name="payment" size={64} color={colors.textSecondary} />
              <Text style={styles.emptyText}>No payments yet</Text>
              <Text style={styles.emptySubtext}>Payments will appear here when tenants make them</Text>
            </View>
          ) : (
            <React.Fragment>
              {payments.map((payment, index) => {
                const methodIcon = getPaymentMethodIcon(payment.paymentMethod);
                return (
                  <View key={index} style={styles.paymentCard}>
                    <View style={styles.paymentHeader}>
                      <View style={styles.paymentIcon}>
                        <IconSymbol 
                          ios_icon_name={methodIcon.ios} 
                          android_material_icon_name={methodIcon.android} 
                          size={24} 
                          color={colors.primary} 
                        />
                      </View>
                      <View style={styles.paymentInfo}>
                        <Text style={styles.paymentTenant}>{payment.tenantName}</Text>
                        <Text style={styles.paymentMethod}>{payment.paymentMethod}</Text>
                        {payment.invoiceNumber && (
                          <Text style={styles.paymentInvoice}>Invoice: {payment.invoiceNumber}</Text>
                        )}
                        <Text style={styles.paymentDate}>
                          {new Date(payment.createdAt).toLocaleDateString()} at {new Date(payment.createdAt).toLocaleTimeString()}
                        </Text>
                      </View>
                      <View style={styles.paymentRight}>
                        <Text style={styles.paymentAmount}>R {payment.amount.toFixed(2)}</Text>
                        <View style={[styles.statusBadge, { backgroundColor: `${getStatusColor(payment.status)}20` }]}>
                          <Text style={[styles.statusText, { color: getStatusColor(payment.status) }]}>
                            {payment.status.charAt(0).toUpperCase() + payment.status.slice(1)}
                          </Text>
                        </View>
                      </View>
                    </View>
                    {payment.transactionId && (
                      <View style={styles.paymentFooter}>
                        <Text style={styles.transactionId}>Transaction ID: {payment.transactionId}</Text>
                      </View>
                    )}
                  </View>
                );
              })}
            </React.Fragment>
          )}
        </ScrollView>
      )}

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
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: Platform.OS === 'web' ? 40 : 24,
    paddingVertical: 16,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  backButton: {
    padding: 8,
  },
  title: {
    fontSize: 24,
    fontWeight: 'bold',
    color: colors.text,
    marginLeft: 12,
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  content: {
    flex: 1,
    paddingHorizontal: Platform.OS === 'web' ? 40 : 24,
    paddingTop: 24,
  },
  emptyState: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 80,
  },
  emptyText: {
    fontSize: 20,
    fontWeight: '600',
    color: colors.text,
    marginTop: 16,
  },
  emptySubtext: {
    fontSize: 14,
    color: colors.textSecondary,
    marginTop: 8,
    textAlign: 'center',
  },
  paymentCard: {
    backgroundColor: colors.card,
    borderRadius: 16,
    padding: 20,
    marginBottom: 12,
  },
  paymentHeader: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  paymentIcon: {
    width: 48,
    height: 48,
    borderRadius: 12,
    backgroundColor: `${colors.primary}20`,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },
  paymentInfo: {
    flex: 1,
  },
  paymentTenant: {
    fontSize: 16,
    fontWeight: '600',
    color: colors.text,
    marginBottom: 4,
  },
  paymentMethod: {
    fontSize: 14,
    color: colors.textSecondary,
    marginBottom: 2,
  },
  paymentInvoice: {
    fontSize: 12,
    color: colors.textSecondary,
    marginBottom: 2,
  },
  paymentDate: {
    fontSize: 12,
    color: colors.textSecondary,
  },
  paymentRight: {
    alignItems: 'flex-end',
  },
  paymentAmount: {
    fontSize: 20,
    fontWeight: 'bold',
    color: colors.success,
    marginBottom: 8,
  },
  statusBadge: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 12,
  },
  statusText: {
    fontSize: 12,
    fontWeight: '600',
  },
  paymentFooter: {
    marginTop: 12,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  transactionId: {
    fontSize: 12,
    color: colors.textSecondary,
    fontFamily: Platform.OS === 'ios' ? 'Courier' : 'monospace',
  },
});
