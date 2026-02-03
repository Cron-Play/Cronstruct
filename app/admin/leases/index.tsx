
import React, { useEffect, useState } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, Platform, ScrollView, ActivityIndicator, TextInput } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { useAdminAuth } from '@/contexts/AdminAuthContext';
import { colors } from '@/styles/commonStyles';
import { IconSymbol } from '@/components/IconSymbol';
import { CustomModal } from '@/components/LoadingButton';

interface Lease {
  id: string;
  tenantName: string;
  propertyAddress: string;
  unitNumber: string;
  startDate: string;
  endDate: string;
  monthlyRent: number;
  status: string;
}

export default function LeasesScreen() {
  const router = useRouter();
  const { token } = useAdminAuth();
  
  const [leases, setLeases] = useState<Lease[]>([]);
  const [loading, setLoading] = useState(true);
  const [filterStatus, setFilterStatus] = useState<'all' | 'active' | 'expiring' | 'expired'>('all');
  const [showAddModal, setShowAddModal] = useState(false);
  const [newLease, setNewLease] = useState({
    tenantId: '',
    propertyId: '',
    unitId: '',
    startDate: '',
    endDate: '',
    monthlyRent: '',
  });
  const [modalVisible, setModalVisible] = useState(false);
  const [modalTitle, setModalTitle] = useState('');
  const [modalMessage, setModalMessage] = useState('');
  const [modalType, setModalType] = useState<'error' | 'success'>('error');

  useEffect(() => {
    loadLeases();
  }, [filterStatus]);

  const loadLeases = async () => {
    console.log('[Leases] Loading leases with filter:', filterStatus);
    setLoading(true);
    
    try {
      const { authenticatedApi } = await import('@/utils/errorLogger');
      
      if (!token) {
        console.error('[Leases] No auth token available');
        setLoading(false);
        return;
      }

      const statusParam = filterStatus !== 'all' ? `?status=${filterStatus}` : '';
      const result = await authenticatedApi.get<Lease[]>(`/api/admin/leases${statusParam}`, token);
      
      if (result.error) {
        console.error('[Leases] Error loading leases:', result.error);
        setModalTitle('Error');
        setModalMessage('Failed to load leases: ' + result.error);
        setModalType('error');
        setModalVisible(true);
        setLeases([]);
      } else {
        console.log('[Leases] Loaded leases:', result.data?.length || 0);
        setLeases(result.data || []);
      }
    } catch (error) {
      console.error('[Leases] Exception loading leases:', error);
      setLeases([]);
    } finally {
      setLoading(false);
    }
  };

  const handleAddLease = async () => {
    if (!newLease.tenantId || !newLease.startDate || !newLease.endDate || !newLease.monthlyRent) {
      setModalTitle('Validation Error');
      setModalMessage('Please fill in all required fields');
      setModalType('error');
      setModalVisible(true);
      return;
    }

    try {
      const { authenticatedApi } = await import('@/utils/errorLogger');
      
      if (!token) {
        console.error('[Leases] No auth token available');
        return;
      }

      const result = await authenticatedApi.post<Lease>(
        '/api/admin/leases',
        token,
        {
          tenantId: newLease.tenantId,
          propertyId: newLease.propertyId || undefined,
          unitId: newLease.unitId || undefined,
          startDate: newLease.startDate,
          endDate: newLease.endDate,
          monthlyRent: parseFloat(newLease.monthlyRent),
        }
      );

      if (result.error) {
        console.error('[Leases] Error adding lease:', result.error);
        setModalTitle('Error');
        setModalMessage('Failed to add lease: ' + result.error);
        setModalType('error');
        setModalVisible(true);
      } else {
        console.log('[Leases] Lease added successfully');
        setModalTitle('Success');
        setModalMessage('Lease created successfully');
        setModalType('success');
        setModalVisible(true);
        setShowAddModal(false);
        setNewLease({ tenantId: '', propertyId: '', unitId: '', startDate: '', endDate: '', monthlyRent: '' });
        loadLeases();
      }
    } catch (error) {
      console.error('[Leases] Exception adding lease:', error);
      setModalTitle('Error');
      setModalMessage('An unexpected error occurred');
      setModalType('error');
      setModalVisible(true);
    }
  };

  const getStatusColor = (status: string) => {
    const statusLower = status.toLowerCase();
    if (statusLower === 'active') return colors.success;
    if (statusLower === 'expiring') return colors.warning;
    if (statusLower === 'expired') return colors.error;
    return colors.textSecondary;
  };

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()} style={styles.backButton}>
          <IconSymbol ios_icon_name="chevron.left" android_material_icon_name="arrow-back" size={24} color={colors.text} />
        </TouchableOpacity>
        <Text style={styles.title}>Leases</Text>
        <TouchableOpacity onPress={() => setShowAddModal(true)} style={styles.addButton}>
          <IconSymbol ios_icon_name="plus" android_material_icon_name="add" size={24} color="#FFFFFF" />
        </TouchableOpacity>
      </View>

      <View style={styles.filterContainer}>
        <ScrollView horizontal showsHorizontalScrollIndicator={false}>
          <TouchableOpacity
            style={[styles.filterChip, filterStatus === 'all' && styles.filterChipActive]}
            onPress={() => setFilterStatus('all')}
          >
            <Text style={[styles.filterChipText, filterStatus === 'all' && styles.filterChipTextActive]}>All</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.filterChip, filterStatus === 'active' && styles.filterChipActive]}
            onPress={() => setFilterStatus('active')}
          >
            <Text style={[styles.filterChipText, filterStatus === 'active' && styles.filterChipTextActive]}>Active</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.filterChip, filterStatus === 'expiring' && styles.filterChipActive]}
            onPress={() => setFilterStatus('expiring')}
          >
            <Text style={[styles.filterChipText, filterStatus === 'expiring' && styles.filterChipTextActive]}>Expiring</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.filterChip, filterStatus === 'expired' && styles.filterChipActive]}
            onPress={() => setFilterStatus('expired')}
          >
            <Text style={[styles.filterChipText, filterStatus === 'expired' && styles.filterChipTextActive]}>Expired</Text>
          </TouchableOpacity>
        </ScrollView>
      </View>

      {loading ? (
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color={colors.primary} />
        </View>
      ) : (
        <ScrollView style={styles.content} showsVerticalScrollIndicator={false}>
          {leases.length === 0 ? (
            <View style={styles.emptyState}>
              <IconSymbol ios_icon_name="doc.text" android_material_icon_name="description" size={64} color={colors.textSecondary} />
              <Text style={styles.emptyText}>No leases found</Text>
              <Text style={styles.emptySubtext}>Create your first lease to get started</Text>
            </View>
          ) : (
            <React.Fragment>
              {leases.map((lease, index) => (
                <View key={index} style={styles.leaseCard}>
                  <View style={styles.leaseHeader}>
                    <View style={styles.leaseIcon}>
                      <IconSymbol ios_icon_name="doc.text" android_material_icon_name="description" size={24} color={colors.primary} />
                    </View>
                    <View style={styles.leaseInfo}>
                      <Text style={styles.leaseTenant}>{lease.tenantName}</Text>
                      <Text style={styles.leaseProperty}>{lease.propertyAddress}</Text>
                      <Text style={styles.leaseUnit}>Unit {lease.unitNumber}</Text>
                      <Text style={styles.leaseDates}>
                        {new Date(lease.startDate).toLocaleDateString()} - {new Date(lease.endDate).toLocaleDateString()}
                      </Text>
                    </View>
                    <View style={styles.leaseRight}>
                      <Text style={styles.leaseRent}>R {lease.monthlyRent.toFixed(2)}</Text>
                      <View style={[styles.statusBadge, { backgroundColor: `${getStatusColor(lease.status)}20` }]}>
                        <Text style={[styles.statusText, { color: getStatusColor(lease.status) }]}>
                          {lease.status.charAt(0).toUpperCase() + lease.status.slice(1)}
                        </Text>
                      </View>
                    </View>
                  </View>
                </View>
              ))}
            </React.Fragment>
          )}
        </ScrollView>
      )}

      {showAddModal && (
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <Text style={styles.modalTitle}>Create New Lease</Text>
            
            <TextInput
              style={styles.input}
              placeholder="Tenant ID *"
              placeholderTextColor={colors.textSecondary}
              value={newLease.tenantId}
              onChangeText={(text) => setNewLease({ ...newLease, tenantId: text })}
            />
            
            <TextInput
              style={styles.input}
              placeholder="Property ID"
              placeholderTextColor={colors.textSecondary}
              value={newLease.propertyId}
              onChangeText={(text) => setNewLease({ ...newLease, propertyId: text })}
            />
            
            <TextInput
              style={styles.input}
              placeholder="Unit ID"
              placeholderTextColor={colors.textSecondary}
              value={newLease.unitId}
              onChangeText={(text) => setNewLease({ ...newLease, unitId: text })}
            />
            
            <TextInput
              style={styles.input}
              placeholder="Start Date (YYYY-MM-DD) *"
              placeholderTextColor={colors.textSecondary}
              value={newLease.startDate}
              onChangeText={(text) => setNewLease({ ...newLease, startDate: text })}
            />
            
            <TextInput
              style={styles.input}
              placeholder="End Date (YYYY-MM-DD) *"
              placeholderTextColor={colors.textSecondary}
              value={newLease.endDate}
              onChangeText={(text) => setNewLease({ ...newLease, endDate: text })}
            />
            
            <TextInput
              style={styles.input}
              placeholder="Monthly Rent *"
              placeholderTextColor={colors.textSecondary}
              value={newLease.monthlyRent}
              onChangeText={(text) => setNewLease({ ...newLease, monthlyRent: text })}
              keyboardType="decimal-pad"
            />
            
            <View style={styles.modalButtons}>
              <TouchableOpacity
                style={styles.modalButtonCancel}
                onPress={() => {
                  setShowAddModal(false);
                  setNewLease({ tenantId: '', propertyId: '', unitId: '', startDate: '', endDate: '', monthlyRent: '' });
                }}
              >
                <Text style={styles.modalButtonTextCancel}>Cancel</Text>
              </TouchableOpacity>
              
              <TouchableOpacity
                style={styles.modalButtonConfirm}
                onPress={handleAddLease}
              >
                <Text style={styles.modalButtonTextConfirm}>Create Lease</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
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
    justifyContent: 'space-between',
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
    flex: 1,
    marginLeft: 12,
  },
  addButton: {
    backgroundColor: colors.primary,
    borderRadius: 8,
    padding: 8,
  },
  filterContainer: {
    paddingHorizontal: Platform.OS === 'web' ? 40 : 24,
    paddingVertical: 16,
  },
  filterChip: {
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 20,
    backgroundColor: colors.card,
    marginRight: 8,
  },
  filterChipActive: {
    backgroundColor: colors.primary,
  },
  filterChipText: {
    fontSize: 14,
    color: colors.text,
  },
  filterChipTextActive: {
    color: '#FFFFFF',
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  content: {
    flex: 1,
    paddingHorizontal: Platform.OS === 'web' ? 40 : 24,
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
  leaseCard: {
    backgroundColor: colors.card,
    borderRadius: 16,
    padding: 20,
    marginBottom: 12,
  },
  leaseHeader: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  leaseIcon: {
    width: 48,
    height: 48,
    borderRadius: 12,
    backgroundColor: `${colors.primary}20`,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },
  leaseInfo: {
    flex: 1,
  },
  leaseTenant: {
    fontSize: 16,
    fontWeight: '600',
    color: colors.text,
    marginBottom: 4,
  },
  leaseProperty: {
    fontSize: 14,
    color: colors.textSecondary,
    marginBottom: 2,
  },
  leaseUnit: {
    fontSize: 12,
    color: colors.textSecondary,
    marginBottom: 4,
  },
  leaseDates: {
    fontSize: 12,
    color: colors.textSecondary,
  },
  leaseRight: {
    alignItems: 'flex-end',
  },
  leaseRent: {
    fontSize: 18,
    fontWeight: 'bold',
    color: colors.primary,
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
  modalOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  modalContent: {
    backgroundColor: colors.card,
    borderRadius: 16,
    padding: 24,
    width: '100%',
    maxWidth: 500,
    maxHeight: '80%',
  },
  modalTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    color: colors.text,
    marginBottom: 20,
  },
  input: {
    backgroundColor: colors.background,
    borderRadius: 12,
    padding: 16,
    fontSize: 16,
    color: colors.text,
    borderWidth: 1,
    borderColor: colors.border,
    marginBottom: 12,
  },
  modalButtons: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 12,
  },
  modalButtonCancel: {
    flex: 1,
    padding: 16,
    borderRadius: 12,
    backgroundColor: colors.background,
    marginRight: 8,
    alignItems: 'center',
  },
  modalButtonConfirm: {
    flex: 1,
    padding: 16,
    borderRadius: 12,
    backgroundColor: colors.primary,
    marginLeft: 8,
    alignItems: 'center',
  },
  modalButtonTextCancel: {
    fontSize: 16,
    fontWeight: '600',
    color: colors.text,
  },
  modalButtonTextConfirm: {
    fontSize: 16,
    fontWeight: '600',
    color: '#FFFFFF',
  },
});
