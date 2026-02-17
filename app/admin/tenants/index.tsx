
import React, { useEffect, useState } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, ActivityIndicator, Platform, TextInput } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { useAdminAuth } from '@/contexts/AdminAuthContext';
import { colors } from '@/styles/commonStyles';
import { IconSymbol } from '@/components/IconSymbol';
import { CustomModal } from '@/components/LoadingButton';

interface Tenant {
  id: string;
  referenceCode: string;
  name: string;
  email: string;
  phone: string;
  propertyName: string;
  unitNumber: string;
  status: string;
  isActive: boolean;
  createdAt: string;
}

export default function TenantsScreen() {
  const [tenants, setTenants] = useState<Tenant[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [filterStatus, setFilterStatus] = useState<'all' | 'active' | 'suspended' | 'terminated'>('all');
  const [showAddModal, setShowAddModal] = useState(false);
  const [newTenant, setNewTenant] = useState({
    name: '',
    email: '',
    phoneNumber: '',
  });
  const [modalVisible, setModalVisible] = useState(false);
  const [modalTitle, setModalTitle] = useState('');
  const [modalMessage, setModalMessage] = useState('');
  const [showCredentialsModal, setShowCredentialsModal] = useState(false);
  const [tenantCredentials, setTenantCredentials] = useState({ referenceCode: '', password: '' });

  const { token } = useAdminAuth();
  const router = useRouter();

  useEffect(() => {
    loadTenants();
  }, [filterStatus]);

  const loadTenants = async () => {
    console.log('[Tenants] Loading tenants with filter:', filterStatus);
    setLoading(true);
    
    try {
      const { authenticatedApi } = await import('@/utils/errorLogger');
      
      if (!token) {
        console.error('[Tenants] No auth token available');
        setLoading(false);
        return;
      }

      const statusParam = filterStatus !== 'all' ? `?status=${filterStatus}` : '';
      const result = await authenticatedApi.get<Tenant[]>(`/api/admin/tenants${statusParam}`);
      
      if (result.error) {
        console.error('[Tenants] Error loading tenants:', result.error);
        setModalTitle('Error');
        setModalMessage('Failed to load tenants: ' + result.error);
        setModalVisible(true);
        setTenants([]);
      } else {
        console.log('[Tenants] Loaded tenants:', result.data?.length || 0);
        setTenants(result.data || []);
      }
    } catch (error) {
      console.error('[Tenants] Exception loading tenants:', error);
      setTenants([]);
    } finally {
      setLoading(false);
    }
  };

  const handleAddTenant = async () => {
    console.log('[Tenants] Adding new tenant:', newTenant);
    
    if (!newTenant.name || !newTenant.email) {
      setModalTitle('Validation Error');
      setModalMessage('Please fill in name and email');
      setModalVisible(true);
      return;
    }

    try {
      const { authenticatedApi } = await import('@/utils/errorLogger');
      
      if (!token) {
        console.error('[Tenants] No auth token available');
        return;
      }

      const result = await authenticatedApi.post<{ tenant: Tenant; referenceCode: string; password: string; message: string }>(
        '/api/admin/tenants',
        {
          name: newTenant.name,
          email: newTenant.email,
          phoneNumber: newTenant.phoneNumber,
        }
      );

      if (result.error) {
        console.error('[Tenants] Error adding tenant:', result.error);
        setModalTitle('Error');
        setModalMessage('Failed to add tenant: ' + result.error);
        setModalVisible(true);
      } else {
        console.log('[Tenants] Tenant added successfully:', result.data);
        // Show credentials modal with reference code and password
        if (result.data?.referenceCode && result.data?.password) {
          setTenantCredentials({
            referenceCode: result.data.referenceCode,
            password: result.data.password,
          });
          setShowCredentialsModal(true);
        }
        setShowAddModal(false);
        setNewTenant({ name: '', email: '', phoneNumber: '' });
        loadTenants();
      }
    } catch (error) {
      console.error('[Tenants] Exception adding tenant:', error);
      setModalTitle('Error');
      setModalMessage('An unexpected error occurred');
      setModalVisible(true);
    }
  };

  const getStatusColor = (status: string) => {
    const statusLower = status.toLowerCase();
    if (statusLower === 'active') return colors.success;
    if (statusLower === 'suspended') return colors.warning;
    if (statusLower === 'terminated') return colors.error;
    return colors.textSecondary;
  };

  const getStatusText = (status: string) => {
    return status.charAt(0).toUpperCase() + status.slice(1);
  };

  const filteredTenants = tenants.filter(tenant => {
    const matchesSearch = tenant.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
                         tenant.email.toLowerCase().includes(searchQuery.toLowerCase()) ||
                         tenant.referenceCode.toLowerCase().includes(searchQuery.toLowerCase());
    return matchesSearch;
  });

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()} style={styles.backButton}>
          <IconSymbol ios_icon_name="chevron.left" android_material_icon_name="arrow-back" size={24} color={colors.text} />
        </TouchableOpacity>
        <Text style={styles.title}>Tenants</Text>
        <TouchableOpacity onPress={() => setShowAddModal(true)} style={styles.addButton}>
          <IconSymbol ios_icon_name="plus" android_material_icon_name="add" size={24} color="#FFFFFF" />
        </TouchableOpacity>
      </View>

      <View style={styles.searchContainer}>
        <IconSymbol ios_icon_name="magnifyingglass" android_material_icon_name="search" size={20} color={colors.textSecondary} />
        <TextInput
          style={styles.searchInput}
          placeholder="Search tenants..."
          placeholderTextColor={colors.textSecondary}
          value={searchQuery}
          onChangeText={setSearchQuery}
        />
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
            style={[styles.filterChip, filterStatus === 'suspended' && styles.filterChipActive]}
            onPress={() => setFilterStatus('suspended')}
          >
            <Text style={[styles.filterChipText, filterStatus === 'suspended' && styles.filterChipTextActive]}>Suspended</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.filterChip, filterStatus === 'terminated' && styles.filterChipActive]}
            onPress={() => setFilterStatus('terminated')}
          >
            <Text style={[styles.filterChipText, filterStatus === 'terminated' && styles.filterChipTextActive]}>Terminated</Text>
          </TouchableOpacity>
        </ScrollView>
      </View>

      {loading ? (
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color={colors.primary} />
        </View>
      ) : (
        <ScrollView style={styles.content} showsVerticalScrollIndicator={false}>
          {filteredTenants.length === 0 ? (
            <View style={styles.emptyState}>
              <IconSymbol ios_icon_name="person.2" android_material_icon_name="people" size={64} color={colors.textSecondary} />
              <Text style={styles.emptyText}>No tenants found</Text>
              <Text style={styles.emptySubtext}>Add your first tenant to get started</Text>
            </View>
          ) : (
            <React.Fragment>
              {filteredTenants.map((tenant, index) => (
                <TouchableOpacity
                  key={index}
                  style={styles.tenantCard}
                  onPress={() => router.push(`/admin/tenants/${tenant.id}`)}
                >
                  <View style={styles.tenantHeader}>
                    <View style={styles.tenantIcon}>
                      <IconSymbol ios_icon_name="person.circle" android_material_icon_name="account-circle" size={24} color={colors.primary} />
                    </View>
                    <View style={styles.tenantInfo}>
                      <Text style={styles.tenantName}>{tenant.name}</Text>
                      <Text style={styles.tenantEmail}>{tenant.email}</Text>
                      <Text style={styles.tenantReference}>Ref: {tenant.referenceCode}</Text>
                    </View>
                    <View style={[styles.statusBadge, { backgroundColor: `${getStatusColor(tenant.status)}20` }]}>
                      <Text style={[styles.statusText, { color: getStatusColor(tenant.status) }]}>
                        {getStatusText(tenant.status)}
                      </Text>
                    </View>
                  </View>
                  
                  {tenant.propertyName && (
                    <View style={styles.tenantDetails}>
                      <IconSymbol ios_icon_name="building.2" android_material_icon_name="apartment" size={16} color={colors.textSecondary} />
                      <Text style={styles.tenantDetailText}>{tenant.propertyName}</Text>
                      {tenant.unitNumber && (
                        <React.Fragment>
                          <Text style={styles.tenantDetailSeparator}>•</Text>
                          <Text style={styles.tenantDetailText}>Unit {tenant.unitNumber}</Text>
                        </React.Fragment>
                      )}
                    </View>
                  )}
                </TouchableOpacity>
              ))}
            </React.Fragment>
          )}
        </ScrollView>
      )}

      {showAddModal && (
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <Text style={styles.modalTitle}>Add New Tenant</Text>
            
            <TextInput
              style={styles.input}
              placeholder="Full Name *"
              placeholderTextColor={colors.textSecondary}
              value={newTenant.name}
              onChangeText={(text) => setNewTenant({ ...newTenant, name: text })}
            />
            
            <TextInput
              style={styles.input}
              placeholder="Email *"
              placeholderTextColor={colors.textSecondary}
              value={newTenant.email}
              onChangeText={(text) => setNewTenant({ ...newTenant, email: text })}
              keyboardType="email-address"
              autoCapitalize="none"
            />
            
            <TextInput
              style={styles.input}
              placeholder="Phone Number"
              placeholderTextColor={colors.textSecondary}
              value={newTenant.phoneNumber}
              onChangeText={(text) => setNewTenant({ ...newTenant, phoneNumber: text })}
              keyboardType="phone-pad"
            />
            
            <View style={styles.modalButtons}>
              <TouchableOpacity
                style={styles.modalButtonCancel}
                onPress={() => {
                  setShowAddModal(false);
                  setNewTenant({ name: '', email: '', phoneNumber: '' });
                }}
              >
                <Text style={styles.modalButtonTextCancel}>Cancel</Text>
              </TouchableOpacity>
              
              <TouchableOpacity
                style={styles.modalButtonConfirm}
                onPress={handleAddTenant}
              >
                <Text style={styles.modalButtonTextConfirm}>Add Tenant</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      )}

      <CustomModal
        visible={modalVisible}
        title={modalTitle}
        message={modalMessage}
        type="error"
        onClose={() => setModalVisible(false)}
      />

      {/* Tenant Credentials Modal */}
      {showCredentialsModal && (
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <View style={styles.credentialsHeader}>
              <IconSymbol ios_icon_name="checkmark.circle.fill" android_material_icon_name="check-circle" size={48} color={colors.success} />
              <Text style={styles.credentialsTitle}>Tenant Created Successfully!</Text>
              <Text style={styles.credentialsSubtitle}>Save these login credentials</Text>
            </View>
            
            <View style={styles.credentialsBox}>
              <View style={styles.credentialRow}>
                <Text style={styles.credentialLabel}>Reference Code:</Text>
                <Text style={styles.credentialValue}>{tenantCredentials.referenceCode}</Text>
              </View>
              
              <View style={styles.credentialRow}>
                <Text style={styles.credentialLabel}>Password:</Text>
                <Text style={styles.credentialValue}>{tenantCredentials.password}</Text>
              </View>
            </View>

            <View style={styles.credentialsWarning}>
              <IconSymbol ios_icon_name="exclamationmark.triangle" android_material_icon_name="warning" size={20} color={colors.warning} />
              <Text style={styles.credentialsWarningText}>
                Please save these credentials. The password will not be shown again.
              </Text>
            </View>
            
            <TouchableOpacity
              style={styles.credentialsButton}
              onPress={() => {
                setShowCredentialsModal(false);
                setTenantCredentials({ referenceCode: '', password: '' });
              }}
            >
              <Text style={styles.credentialsButtonText}>I&apos;ve Saved the Credentials</Text>
            </TouchableOpacity>
          </View>
        </View>
      )}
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
  searchContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.card,
    borderRadius: 12,
    paddingHorizontal: 16,
    marginHorizontal: Platform.OS === 'web' ? 40 : 24,
    marginTop: 16,
  },
  searchInput: {
    flex: 1,
    padding: 12,
    fontSize: 16,
    color: colors.text,
    marginLeft: 8,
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
  },
  tenantCard: {
    backgroundColor: colors.card,
    borderRadius: 16,
    padding: 20,
    marginBottom: 12,
  },
  tenantHeader: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  tenantIcon: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: `${colors.primary}20`,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },
  tenantInfo: {
    flex: 1,
  },
  tenantName: {
    fontSize: 16,
    fontWeight: '600',
    color: colors.text,
    marginBottom: 4,
  },
  tenantEmail: {
    fontSize: 14,
    color: colors.textSecondary,
    marginBottom: 2,
  },
  tenantReference: {
    fontSize: 12,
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
  tenantDetails: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 12,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  tenantDetailText: {
    fontSize: 14,
    color: colors.textSecondary,
    marginLeft: 6,
  },
  tenantDetailSeparator: {
    fontSize: 14,
    color: colors.textSecondary,
    marginHorizontal: 8,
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
  credentialsHeader: {
    alignItems: 'center',
    marginBottom: 24,
  },
  credentialsTitle: {
    fontSize: 22,
    fontWeight: 'bold',
    color: colors.text,
    marginTop: 16,
  },
  credentialsSubtitle: {
    fontSize: 14,
    color: colors.textSecondary,
    marginTop: 4,
  },
  credentialsBox: {
    backgroundColor: colors.background,
    borderRadius: 12,
    padding: 20,
    marginBottom: 20,
    borderWidth: 2,
    borderColor: colors.success,
  },
  credentialRow: {
    marginBottom: 16,
  },
  credentialLabel: {
    fontSize: 12,
    color: colors.textSecondary,
    marginBottom: 4,
    textTransform: 'uppercase',
    fontWeight: '600',
  },
  credentialValue: {
    fontSize: 20,
    fontWeight: 'bold',
    color: colors.text,
    fontFamily: Platform.OS === 'ios' ? 'Courier' : 'monospace',
  },
  credentialsWarning: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: `${colors.warning}20`,
    borderRadius: 8,
    padding: 12,
    marginBottom: 20,
  },
  credentialsWarningText: {
    flex: 1,
    fontSize: 13,
    color: colors.text,
    marginLeft: 8,
  },
  credentialsButton: {
    backgroundColor: colors.primary,
    borderRadius: 12,
    padding: 16,
    alignItems: 'center',
  },
  credentialsButtonText: {
    fontSize: 16,
    fontWeight: '600',
    color: '#FFFFFF',
  },
});
