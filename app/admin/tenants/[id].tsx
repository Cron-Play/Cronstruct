
import React, { useEffect, useState } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, Platform, ScrollView, ActivityIndicator } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter, useLocalSearchParams } from 'expo-router';
import { useAdminAuth } from '@/contexts/AdminAuthContext';
import { colors } from '@/styles/commonStyles';
import { IconSymbol } from '@/components/IconSymbol';
import { CustomModal } from '@/components/LoadingButton';

interface TenantDetails {
  tenant: {
    id: string;
    referenceCode: string;
    name: string;
    email: string;
    phoneNumber?: string;
    propertyName?: string;
    unitNumber?: string;
    status: string;
    isActive: boolean;
    createdAt: string;
  };
  lease?: {
    id: string;
    startDate: string;
    endDate: string;
    monthlyRent: number;
    status: string;
  };
  outstandingBalance: number;
  recentPayments: any[];
  recentInvoices: any[];
}

export default function TenantDetailScreen() {
  const router = useRouter();
  const { id } = useLocalSearchParams();
  const { token } = useAdminAuth();
  
  const [tenantDetails, setTenantDetails] = useState<TenantDetails | null>(null);
  const [loading, setLoading] = useState(true);
  const [modalVisible, setModalVisible] = useState(false);
  const [modalTitle, setModalTitle] = useState('');
  const [modalMessage, setModalMessage] = useState('');
  const [modalType, setModalType] = useState<'error' | 'success' | 'confirm'>('error');
  const [confirmAction, setConfirmAction] = useState<(() => void) | null>(null);

  useEffect(() => {
    loadTenantDetails();
  }, [id]);

  const loadTenantDetails = async () => {
    console.log('[TenantDetail] Loading tenant:', id);
    setLoading(true);
    
    try {
      const { authenticatedApi } = await import('@/utils/errorLogger');
      
      if (!token) {
        console.error('[TenantDetail] No auth token available');
        setLoading(false);
        return;
      }

      const result = await authenticatedApi.get<TenantDetails>(`/api/admin/tenants/${id}`, token);

      if (result.error) {
        console.error('[TenantDetail] Error loading tenant:', result.error);
        setModalTitle('Error');
        setModalMessage('Failed to load tenant: ' + result.error);
        setModalType('error');
        setModalVisible(true);
      } else {
        setTenantDetails(result.data || null);
      }
    } catch (error) {
      console.error('[TenantDetail] Exception loading tenant:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleDeactivate = async () => {
    try {
      const { authenticatedApi } = await import('@/utils/errorLogger');
      
      if (!token) {
        console.error('[TenantDetail] No auth token available');
        return;
      }

      const result = await authenticatedApi.post<any>(
        `/api/admin/tenants/${id}/deactivate`,
        token,
        {}
      );

      if (result.error) {
        console.error('[TenantDetail] Error deactivating tenant:', result.error);
        setModalTitle('Error');
        setModalMessage('Failed to deactivate tenant: ' + result.error);
        setModalType('error');
        setModalVisible(true);
      } else {
        console.log('[TenantDetail] Tenant deactivated successfully');
        setModalTitle('Success');
        setModalMessage('Tenant has been deactivated');
        setModalType('success');
        setModalVisible(true);
        loadTenantDetails();
      }
    } catch (error) {
      console.error('[TenantDetail] Exception deactivating tenant:', error);
      setModalTitle('Error');
      setModalMessage('An unexpected error occurred');
      setModalType('error');
      setModalVisible(true);
    }
  };

  const confirmDeactivate = () => {
    setModalTitle('Confirm Deactivation');
    setModalMessage('Are you sure you want to deactivate this tenant? They will lose access to the portal.');
    setModalType('confirm');
    setConfirmAction(() => handleDeactivate);
    setModalVisible(true);
  };

  const getStatusColor = (status: string) => {
    const statusLower = status.toLowerCase();
    if (statusLower === 'active') return colors.success;
    if (statusLower === 'suspended') return colors.warning;
    if (statusLower === 'terminated') return colors.error;
    return colors.textSecondary;
  };

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()} style={styles.backButton}>
          <IconSymbol ios_icon_name="chevron.left" android_material_icon_name="arrow-back" size={24} color={colors.text} />
        </TouchableOpacity>
        <Text style={styles.title}>Tenant Details</Text>
      </View>

      {loading ? (
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color={colors.primary} />
        </View>
      ) : tenantDetails ? (
        <ScrollView style={styles.content} showsVerticalScrollIndicator={false}>
          <View style={styles.tenantCard}>
            <View style={styles.tenantHeader}>
              <View>
                <Text style={styles.tenantName}>{tenantDetails.tenant.name}</Text>
                <Text style={styles.tenantReference}>Ref: {tenantDetails.tenant.referenceCode}</Text>
              </View>
              <View style={[styles.statusBadge, { backgroundColor: `${getStatusColor(tenantDetails.tenant.status)}20` }]}>
                <Text style={[styles.statusText, { color: getStatusColor(tenantDetails.tenant.status) }]}>
                  {tenantDetails.tenant.status.charAt(0).toUpperCase() + tenantDetails.tenant.status.slice(1)}
                </Text>
              </View>
            </View>

            <View style={styles.infoRow}>
              <IconSymbol ios_icon_name="envelope" android_material_icon_name="email" size={20} color={colors.textSecondary} />
              <Text style={styles.infoText}>{tenantDetails.tenant.email}</Text>
            </View>

            {tenantDetails.tenant.phoneNumber && (
              <View style={styles.infoRow}>
                <IconSymbol ios_icon_name="phone" android_material_icon_name="phone" size={20} color={colors.textSecondary} />
                <Text style={styles.infoText}>{tenantDetails.tenant.phoneNumber}</Text>
              </View>
            )}

            {tenantDetails.tenant.propertyName && (
              <View style={styles.infoRow}>
                <IconSymbol ios_icon_name="building.2" android_material_icon_name="apartment" size={20} color={colors.textSecondary} />
                <Text style={styles.infoText}>
                  {tenantDetails.tenant.propertyName}
                  {tenantDetails.tenant.unitNumber && ` - Unit ${tenantDetails.tenant.unitNumber}`}
                </Text>
              </View>
            )}
          </View>

          {tenantDetails.lease && (
            <View style={styles.section}>
              <Text style={styles.sectionTitle}>Lease Information</Text>
              <View style={styles.leaseCard}>
                <View style={styles.leaseRow}>
                  <Text style={styles.leaseLabel}>Start Date</Text>
                  <Text style={styles.leaseValue}>{new Date(tenantDetails.lease.startDate).toLocaleDateString()}</Text>
                </View>
                <View style={styles.leaseRow}>
                  <Text style={styles.leaseLabel}>End Date</Text>
                  <Text style={styles.leaseValue}>{new Date(tenantDetails.lease.endDate).toLocaleDateString()}</Text>
                </View>
                <View style={styles.leaseRow}>
                  <Text style={styles.leaseLabel}>Monthly Rent</Text>
                  <Text style={styles.leaseValueAmount}>R {tenantDetails.lease.monthlyRent.toFixed(2)}</Text>
                </View>
              </View>
            </View>
          )}

          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Financial Summary</Text>
            <View style={styles.financialCard}>
              <Text style={styles.balanceLabel}>Outstanding Balance</Text>
              <Text style={[styles.balanceAmount, { color: tenantDetails.outstandingBalance > 0 ? colors.error : colors.success }]}>
                R {tenantDetails.outstandingBalance.toFixed(2)}
              </Text>
            </View>
          </View>

          {tenantDetails.tenant.status === 'active' && (
            <View style={styles.actionsSection}>
              <TouchableOpacity style={styles.deactivateButton} onPress={confirmDeactivate}>
                <Text style={styles.deactivateButtonText}>Deactivate Tenant</Text>
              </TouchableOpacity>
            </View>
          )}
        </ScrollView>
      ) : (
        <View style={styles.errorContainer}>
          <Text style={styles.errorText}>Tenant not found</Text>
        </View>
      )}

      <CustomModal
        visible={modalVisible}
        title={modalTitle}
        message={modalMessage}
        type={modalType}
        onClose={() => {
          setModalVisible(false);
          setConfirmAction(null);
        }}
        onConfirm={confirmAction || undefined}
        confirmText={modalType === 'confirm' ? 'Deactivate' : 'OK'}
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
  errorContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  errorText: {
    fontSize: 18,
    color: colors.error,
  },
  content: {
    flex: 1,
    paddingHorizontal: Platform.OS === 'web' ? 40 : 24,
    paddingTop: 24,
  },
  tenantCard: {
    backgroundColor: colors.card,
    borderRadius: 16,
    padding: 24,
    marginBottom: 24,
  },
  tenantHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 20,
  },
  tenantName: {
    fontSize: 24,
    fontWeight: 'bold',
    color: colors.text,
    marginBottom: 4,
  },
  tenantReference: {
    fontSize: 14,
    color: colors.textSecondary,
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
  infoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 12,
  },
  infoText: {
    fontSize: 16,
    color: colors.text,
    marginLeft: 12,
  },
  section: {
    marginBottom: 24,
  },
  sectionTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    color: colors.text,
    marginBottom: 16,
  },
  leaseCard: {
    backgroundColor: colors.card,
    borderRadius: 16,
    padding: 20,
  },
  leaseRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  leaseLabel: {
    fontSize: 16,
    color: colors.textSecondary,
  },
  leaseValue: {
    fontSize: 16,
    fontWeight: '600',
    color: colors.text,
  },
  leaseValueAmount: {
    fontSize: 16,
    fontWeight: '600',
    color: colors.primary,
  },
  financialCard: {
    backgroundColor: colors.card,
    borderRadius: 16,
    padding: 24,
    alignItems: 'center',
  },
  balanceLabel: {
    fontSize: 14,
    color: colors.textSecondary,
    marginBottom: 8,
  },
  balanceAmount: {
    fontSize: 32,
    fontWeight: 'bold',
  },
  actionsSection: {
    marginTop: 24,
    marginBottom: 40,
  },
  deactivateButton: {
    backgroundColor: colors.error,
    borderRadius: 12,
    padding: 16,
    alignItems: 'center',
  },
  deactivateButtonText: {
    fontSize: 16,
    fontWeight: '600',
    color: '#FFFFFF',
  },
});
