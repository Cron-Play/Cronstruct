
import React, { useEffect, useState } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, Platform, ScrollView, ActivityIndicator, TextInput } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { useAdminAuth } from '@/contexts/AdminAuthContext';
import { colors } from '@/styles/commonStyles';
import { IconSymbol } from '@/components/IconSymbol';
import { CustomModal } from '@/components/LoadingButton';

interface Invoice {
  id: string;
  invoiceNumber: string;
  tenantName: string;
  amount: number;
  dueDate: string;
  status: string;
  type: string;
  createdAt: string;
}

export default function InvoicesScreen() {
  const router = useRouter();
  const { token } = useAdminAuth();
  
  const [invoices, setInvoices] = useState<Invoice[]>([]);
  const [loading, setLoading] = useState(true);
  const [filterStatus, setFilterStatus] = useState<'all' | 'paid' | 'unpaid' | 'overdue'>('all');
  const [showAddModal, setShowAddModal] = useState(false);
  const [newInvoice, setNewInvoice] = useState({
    tenantId: '',
    amount: '',
    dueDate: '',
    type: 'rent',
    description: '',
  });
  const [modalVisible, setModalVisible] = useState(false);
  const [modalTitle, setModalTitle] = useState('');
  const [modalMessage, setModalMessage] = useState('');
  const [modalType, setModalType] = useState<'error' | 'success'>('error');

  useEffect(() => {
    loadInvoices();
  }, [filterStatus]);

  const loadInvoices = async () => {
    console.log('[Invoices] Loading invoices with filter:', filterStatus);
    setLoading(true);
    
    try {
      const { authenticatedApi } = await import('@/utils/errorLogger');
      
      if (!token) {
        console.error('[Invoices] No auth token available');
        setLoading(false);
        return;
      }

      const statusParam = filterStatus !== 'all' ? `?status=${filterStatus}` : '';
      const result = await authenticatedApi.get<Invoice[]>(`/api/admin/invoices${statusParam}`, token);
      
      if (result.error) {
        console.error('[Invoices] Error loading invoices:', result.error);
        setModalTitle('Error');
        setModalMessage('Failed to load invoices: ' + result.error);
        setModalType('error');
        setModalVisible(true);
        setInvoices([]);
      } else {
        console.log('[Invoices] Loaded invoices:', result.data?.length || 0);
        setInvoices(result.data || []);
      }
    } catch (error) {
      console.error('[Invoices] Exception loading invoices:', error);
      setInvoices([]);
    } finally {
      setLoading(false);
    }
  };

  const handleAddInvoice = async () => {
    if (!newInvoice.tenantId || !newInvoice.amount || !newInvoice.dueDate) {
      setModalTitle('Validation Error');
      setModalMessage('Please fill in all required fields');
      setModalType('error');
      setModalVisible(true);
      return;
    }

    try {
      const { authenticatedApi } = await import('@/utils/errorLogger');
      
      if (!token) {
        console.error('[Invoices] No auth token available');
        return;
      }

      const result = await authenticatedApi.post<Invoice>(
        '/api/admin/invoices',
        token,
        {
          tenantId: newInvoice.tenantId,
          amount: parseFloat(newInvoice.amount),
          dueDate: newInvoice.dueDate,
          type: newInvoice.type,
          description: newInvoice.description,
        }
      );

      if (result.error) {
        console.error('[Invoices] Error adding invoice:', result.error);
        setModalTitle('Error');
        setModalMessage('Failed to add invoice: ' + result.error);
        setModalType('error');
        setModalVisible(true);
      } else {
        console.log('[Invoices] Invoice added successfully');
        setModalTitle('Success');
        setModalMessage('Invoice created successfully');
        setModalType('success');
        setModalVisible(true);
        setShowAddModal(false);
        setNewInvoice({ tenantId: '', amount: '', dueDate: '', type: 'rent', description: '' });
        loadInvoices();
      }
    } catch (error) {
      console.error('[Invoices] Exception adding invoice:', error);
      setModalTitle('Error');
      setModalMessage('An unexpected error occurred');
      setModalType('error');
      setModalVisible(true);
    }
  };

  const getStatusColor = (status: string) => {
    const statusLower = status.toLowerCase();
    if (statusLower === 'paid') return colors.success;
    if (statusLower === 'unpaid') return colors.warning;
    if (statusLower === 'overdue') return colors.error;
    return colors.textSecondary;
  };

  const getTypeIcon = (type: string) => {
    const typeLower = type.toLowerCase();
    if (typeLower === 'rent') return { ios: 'house', android: 'home' };
    if (typeLower === 'utility') return { ios: 'bolt', android: 'flash-on' };
    if (typeLower === 'penalty') return { ios: 'exclamationmark.triangle', android: 'warning' };
    return { ios: 'dollarsign.circle', android: 'receipt' };
  };

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()} style={styles.backButton}>
          <IconSymbol ios_icon_name="chevron.left" android_material_icon_name="arrow-back" size={24} color={colors.text} />
        </TouchableOpacity>
        <Text style={styles.title}>Invoices</Text>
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
            style={[styles.filterChip, filterStatus === 'paid' && styles.filterChipActive]}
            onPress={() => setFilterStatus('paid')}
          >
            <Text style={[styles.filterChipText, filterStatus === 'paid' && styles.filterChipTextActive]}>Paid</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.filterChip, filterStatus === 'unpaid' && styles.filterChipActive]}
            onPress={() => setFilterStatus('unpaid')}
          >
            <Text style={[styles.filterChipText, filterStatus === 'unpaid' && styles.filterChipTextActive]}>Unpaid</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.filterChip, filterStatus === 'overdue' && styles.filterChipActive]}
            onPress={() => setFilterStatus('overdue')}
          >
            <Text style={[styles.filterChipText, filterStatus === 'overdue' && styles.filterChipTextActive]}>Overdue</Text>
          </TouchableOpacity>
        </ScrollView>
      </View>

      {loading ? (
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color={colors.primary} />
        </View>
      ) : (
        <ScrollView style={styles.content} showsVerticalScrollIndicator={false}>
          {invoices.length === 0 ? (
            <View style={styles.emptyState}>
              <IconSymbol ios_icon_name="dollarsign.circle" android_material_icon_name="receipt" size={64} color={colors.textSecondary} />
              <Text style={styles.emptyText}>No invoices found</Text>
              <Text style={styles.emptySubtext}>Create your first invoice to get started</Text>
            </View>
          ) : (
            <React.Fragment>
              {invoices.map((invoice, index) => {
                const typeIcon = getTypeIcon(invoice.type);
                return (
                  <View key={index} style={styles.invoiceCard}>
                    <View style={styles.invoiceHeader}>
                      <View style={styles.invoiceIcon}>
                        <IconSymbol 
                          ios_icon_name={typeIcon.ios} 
                          android_material_icon_name={typeIcon.android} 
                          size={24} 
                          color={colors.primary} 
                        />
                      </View>
                      <View style={styles.invoiceInfo}>
                        <Text style={styles.invoiceNumber}>{invoice.invoiceNumber}</Text>
                        <Text style={styles.invoiceTenant}>{invoice.tenantName}</Text>
                        <Text style={styles.invoiceType}>{invoice.type.charAt(0).toUpperCase() + invoice.type.slice(1)}</Text>
                        <Text style={styles.invoiceDate}>Due: {new Date(invoice.dueDate).toLocaleDateString()}</Text>
                      </View>
                      <View style={styles.invoiceRight}>
                        <Text style={styles.invoiceAmount}>R {invoice.amount.toFixed(2)}</Text>
                        <View style={[styles.statusBadge, { backgroundColor: `${getStatusColor(invoice.status)}20` }]}>
                          <Text style={[styles.statusText, { color: getStatusColor(invoice.status) }]}>
                            {invoice.status.charAt(0).toUpperCase() + invoice.status.slice(1)}
                          </Text>
                        </View>
                      </View>
                    </View>
                  </View>
                );
              })}
            </React.Fragment>
          )}
        </ScrollView>
      )}

      {showAddModal && (
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <Text style={styles.modalTitle}>Create New Invoice</Text>
            
            <TextInput
              style={styles.input}
              placeholder="Tenant ID *"
              placeholderTextColor={colors.textSecondary}
              value={newInvoice.tenantId}
              onChangeText={(text) => setNewInvoice({ ...newInvoice, tenantId: text })}
            />
            
            <TextInput
              style={styles.input}
              placeholder="Amount *"
              placeholderTextColor={colors.textSecondary}
              value={newInvoice.amount}
              onChangeText={(text) => setNewInvoice({ ...newInvoice, amount: text })}
              keyboardType="decimal-pad"
            />
            
            <TextInput
              style={styles.input}
              placeholder="Due Date (YYYY-MM-DD) *"
              placeholderTextColor={colors.textSecondary}
              value={newInvoice.dueDate}
              onChangeText={(text) => setNewInvoice({ ...newInvoice, dueDate: text })}
            />
            
            <TextInput
              style={styles.input}
              placeholder="Description"
              placeholderTextColor={colors.textSecondary}
              value={newInvoice.description}
              onChangeText={(text) => setNewInvoice({ ...newInvoice, description: text })}
              multiline
            />
            
            <View style={styles.modalButtons}>
              <TouchableOpacity
                style={styles.modalButtonCancel}
                onPress={() => {
                  setShowAddModal(false);
                  setNewInvoice({ tenantId: '', amount: '', dueDate: '', type: 'rent', description: '' });
                }}
              >
                <Text style={styles.modalButtonTextCancel}>Cancel</Text>
              </TouchableOpacity>
              
              <TouchableOpacity
                style={styles.modalButtonConfirm}
                onPress={handleAddInvoice}
              >
                <Text style={styles.modalButtonTextConfirm}>Create Invoice</Text>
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
  invoiceCard: {
    backgroundColor: colors.card,
    borderRadius: 16,
    padding: 20,
    marginBottom: 12,
  },
  invoiceHeader: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  invoiceIcon: {
    width: 48,
    height: 48,
    borderRadius: 12,
    backgroundColor: `${colors.primary}20`,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },
  invoiceInfo: {
    flex: 1,
  },
  invoiceNumber: {
    fontSize: 16,
    fontWeight: '600',
    color: colors.text,
    marginBottom: 4,
  },
  invoiceTenant: {
    fontSize: 14,
    color: colors.textSecondary,
    marginBottom: 2,
  },
  invoiceType: {
    fontSize: 12,
    color: colors.textSecondary,
    marginBottom: 2,
  },
  invoiceDate: {
    fontSize: 12,
    color: colors.textSecondary,
  },
  invoiceRight: {
    alignItems: 'flex-end',
  },
  invoiceAmount: {
    fontSize: 20,
    fontWeight: 'bold',
    color: colors.text,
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
