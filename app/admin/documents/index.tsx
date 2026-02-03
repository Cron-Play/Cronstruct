
import React, { useEffect, useState } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, Platform, ScrollView, ActivityIndicator, Linking } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { useAdminAuth } from '@/contexts/AdminAuthContext';
import { colors } from '@/styles/commonStyles';
import { IconSymbol } from '@/components/IconSymbol';
import { CustomModal } from '@/components/LoadingButton';

interface ProofOfResidence {
  id: string;
  tenantName: string;
  tenantEmail: string;
  documentUrl: string;
  status: string;
  uploadedAt: string;
  reviewedAt?: string;
  rejectionReason?: string;
}

export default function DocumentsScreen() {
  const router = useRouter();
  const { token } = useAdminAuth();
  
  const [documents, setDocuments] = useState<ProofOfResidence[]>([]);
  const [loading, setLoading] = useState(true);
  const [filterStatus, setFilterStatus] = useState<'all' | 'pending' | 'approved' | 'rejected'>('pending');
  const [modalVisible, setModalVisible] = useState(false);
  const [modalTitle, setModalTitle] = useState('');
  const [modalMessage, setModalMessage] = useState('');
  const [modalType, setModalType] = useState<'error' | 'success'>('error');

  useEffect(() => {
    loadDocuments();
  }, [filterStatus]);

  const loadDocuments = async () => {
    console.log('[Documents] Loading documents with filter:', filterStatus);
    setLoading(true);
    
    try {
      const { authenticatedApi } = await import('@/utils/errorLogger');
      
      if (!token) {
        console.error('[Documents] No auth token available');
        setLoading(false);
        return;
      }

      const statusParam = filterStatus !== 'all' ? `?status=${filterStatus}` : '';
      const result = await authenticatedApi.get<ProofOfResidence[]>(`/api/admin/proof-of-residence${statusParam}`, token);
      
      if (result.error) {
        console.error('[Documents] Error loading documents:', result.error);
        setModalTitle('Error');
        setModalMessage('Failed to load documents: ' + result.error);
        setModalType('error');
        setModalVisible(true);
        setDocuments([]);
      } else {
        console.log('[Documents] Loaded documents:', result.data?.length || 0);
        setDocuments(result.data || []);
      }
    } catch (error) {
      console.error('[Documents] Exception loading documents:', error);
      setDocuments([]);
    } finally {
      setLoading(false);
    }
  };

  const handleApprove = async (documentId: string) => {
    try {
      const { authenticatedApi } = await import('@/utils/errorLogger');
      
      if (!token) {
        console.error('[Documents] No auth token available');
        return;
      }

      const result = await authenticatedApi.patch<any>(
        `/api/admin/proof-of-residence/${documentId}`,
        token,
        { status: 'approved' }
      );

      if (result.error) {
        console.error('[Documents] Error approving document:', result.error);
        setModalTitle('Error');
        setModalMessage('Failed to approve document: ' + result.error);
        setModalType('error');
        setModalVisible(true);
      } else {
        console.log('[Documents] Document approved successfully');
        setModalTitle('Success');
        setModalMessage('Document has been approved');
        setModalType('success');
        setModalVisible(true);
        loadDocuments();
      }
    } catch (error) {
      console.error('[Documents] Exception approving document:', error);
      setModalTitle('Error');
      setModalMessage('An unexpected error occurred');
      setModalType('error');
      setModalVisible(true);
    }
  };

  const handleReject = async (documentId: string) => {
    try {
      const { authenticatedApi } = await import('@/utils/errorLogger');
      
      if (!token) {
        console.error('[Documents] No auth token available');
        return;
      }

      const result = await authenticatedApi.patch<any>(
        `/api/admin/proof-of-residence/${documentId}`,
        token,
        { 
          status: 'rejected',
          rejectionReason: 'Document does not meet requirements'
        }
      );

      if (result.error) {
        console.error('[Documents] Error rejecting document:', result.error);
        setModalTitle('Error');
        setModalMessage('Failed to reject document: ' + result.error);
        setModalType('error');
        setModalVisible(true);
      } else {
        console.log('[Documents] Document rejected successfully');
        setModalTitle('Success');
        setModalMessage('Document has been rejected');
        setModalType('success');
        setModalVisible(true);
        loadDocuments();
      }
    } catch (error) {
      console.error('[Documents] Exception rejecting document:', error);
      setModalTitle('Error');
      setModalMessage('An unexpected error occurred');
      setModalType('error');
      setModalVisible(true);
    }
  };

  const openDocument = (url: string) => {
    console.log('[Documents] Opening document:', url);
    Linking.openURL(url).catch(err => {
      console.error('[Documents] Error opening document:', err);
      setModalTitle('Error');
      setModalMessage('Failed to open document');
      setModalType('error');
      setModalVisible(true);
    });
  };

  const getStatusColor = (status: string) => {
    const statusLower = status.toLowerCase();
    if (statusLower === 'approved') return colors.success;
    if (statusLower === 'pending') return colors.warning;
    if (statusLower === 'rejected') return colors.error;
    return colors.textSecondary;
  };

  const filteredDocuments = documents;

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()} style={styles.backButton}>
          <IconSymbol ios_icon_name="chevron.left" android_material_icon_name="arrow-back" size={24} color={colors.text} />
        </TouchableOpacity>
        <Text style={styles.title}>Documents</Text>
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
            style={[styles.filterChip, filterStatus === 'pending' && styles.filterChipActive]}
            onPress={() => setFilterStatus('pending')}
          >
            <Text style={[styles.filterChipText, filterStatus === 'pending' && styles.filterChipTextActive]}>Pending</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.filterChip, filterStatus === 'approved' && styles.filterChipActive]}
            onPress={() => setFilterStatus('approved')}
          >
            <Text style={[styles.filterChipText, filterStatus === 'approved' && styles.filterChipTextActive]}>Approved</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.filterChip, filterStatus === 'rejected' && styles.filterChipActive]}
            onPress={() => setFilterStatus('rejected')}
          >
            <Text style={[styles.filterChipText, filterStatus === 'rejected' && styles.filterChipTextActive]}>Rejected</Text>
          </TouchableOpacity>
        </ScrollView>
      </View>

      {loading ? (
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color={colors.primary} />
        </View>
      ) : (
        <ScrollView style={styles.content} showsVerticalScrollIndicator={false}>
          {filteredDocuments.length === 0 ? (
            <View style={styles.emptyState}>
              <IconSymbol ios_icon_name="folder" android_material_icon_name="folder" size={64} color={colors.textSecondary} />
              <Text style={styles.emptyText}>No documents found</Text>
              <Text style={styles.emptySubtext}>Documents will appear here when tenants upload them</Text>
            </View>
          ) : (
            <React.Fragment>
              {filteredDocuments.map((doc, index) => (
                <View key={index} style={styles.documentCard}>
                  <View style={styles.documentHeader}>
                    <View style={styles.documentIcon}>
                      <IconSymbol ios_icon_name="doc.text" android_material_icon_name="description" size={24} color={colors.primary} />
                    </View>
                    <View style={styles.documentInfo}>
                      <Text style={styles.documentTenant}>{doc.tenantName}</Text>
                      <Text style={styles.documentEmail}>{doc.tenantEmail}</Text>
                      <Text style={styles.documentDate}>
                        Uploaded: {new Date(doc.uploadedAt).toLocaleDateString()}
                      </Text>
                    </View>
                    <View style={[styles.statusBadge, { backgroundColor: `${getStatusColor(doc.status)}20` }]}>
                      <Text style={[styles.statusText, { color: getStatusColor(doc.status) }]}>
                        {doc.status.charAt(0).toUpperCase() + doc.status.slice(1)}
                      </Text>
                    </View>
                  </View>

                  <View style={styles.documentActions}>
                    <TouchableOpacity
                      style={styles.viewButton}
                      onPress={() => openDocument(doc.documentUrl)}
                    >
                      <IconSymbol ios_icon_name="eye" android_material_icon_name="visibility" size={20} color={colors.primary} />
                      <Text style={styles.viewButtonText}>View</Text>
                    </TouchableOpacity>

                    {doc.status === 'pending' && (
                      <React.Fragment>
                        <TouchableOpacity
                          style={styles.approveButton}
                          onPress={() => handleApprove(doc.id)}
                        >
                          <IconSymbol ios_icon_name="checkmark.circle" android_material_icon_name="check-circle" size={20} color="#FFFFFF" />
                          <Text style={styles.approveButtonText}>Approve</Text>
                        </TouchableOpacity>

                        <TouchableOpacity
                          style={styles.rejectButton}
                          onPress={() => handleReject(doc.id)}
                        >
                          <IconSymbol ios_icon_name="xmark.circle" android_material_icon_name="cancel" size={20} color="#FFFFFF" />
                          <Text style={styles.rejectButtonText}>Reject</Text>
                        </TouchableOpacity>
                      </React.Fragment>
                    )}
                  </View>

                  {doc.rejectionReason && (
                    <View style={styles.rejectionReason}>
                      <Text style={styles.rejectionReasonLabel}>Rejection Reason:</Text>
                      <Text style={styles.rejectionReasonText}>{doc.rejectionReason}</Text>
                    </View>
                  )}
                </View>
              ))}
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
  documentCard: {
    backgroundColor: colors.card,
    borderRadius: 16,
    padding: 20,
    marginBottom: 12,
  },
  documentHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 16,
  },
  documentIcon: {
    width: 48,
    height: 48,
    borderRadius: 12,
    backgroundColor: `${colors.primary}20`,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },
  documentInfo: {
    flex: 1,
  },
  documentTenant: {
    fontSize: 16,
    fontWeight: '600',
    color: colors.text,
    marginBottom: 4,
  },
  documentEmail: {
    fontSize: 14,
    color: colors.textSecondary,
    marginBottom: 2,
  },
  documentDate: {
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
  documentActions: {
    flexDirection: 'row',
    gap: 8,
  },
  viewButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: `${colors.primary}20`,
    borderRadius: 8,
    padding: 12,
  },
  viewButtonText: {
    fontSize: 14,
    fontWeight: '600',
    color: colors.primary,
    marginLeft: 6,
  },
  approveButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.success,
    borderRadius: 8,
    padding: 12,
  },
  approveButtonText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#FFFFFF',
    marginLeft: 6,
  },
  rejectButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.error,
    borderRadius: 8,
    padding: 12,
  },
  rejectButtonText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#FFFFFF',
    marginLeft: 6,
  },
  rejectionReason: {
    marginTop: 12,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  rejectionReasonLabel: {
    fontSize: 12,
    fontWeight: '600',
    color: colors.textSecondary,
    marginBottom: 4,
  },
  rejectionReasonText: {
    fontSize: 14,
    color: colors.error,
  },
});
