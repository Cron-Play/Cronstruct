import React, { useEffect, useState, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
  Platform,
  TextInput,
  RefreshControl,
  Linking,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { useAdminAuth } from '@/contexts/AdminAuthContext';
import { colors } from '@/styles/commonStyles';
import { IconSymbol } from '@/components/IconSymbol';
import { CustomModal } from '@/components/LoadingButton';
import UploadDocumentModal from './upload';

export interface AdminDocument {
  id: string;
  tenantId: string;
  tenantName: string;
  tenantEmail: string;
  propertyId?: string;
  propertyName?: string;
  unit?: string;
  category: 'lease_agreement' | 'invoice' | 'proof_of_residence' | 'other';
  title: string;
  description?: string;
  fileName: string;
  mimeType?: string;
  fileSizeBytes?: number;
  storagePath: string;
  periodMonth?: number;
  periodYear?: number;
  createdAt: string;
  signedUrl?: string;
}

type CategoryFilter = 'all' | 'lease_agreement' | 'invoice' | 'other';

const CATEGORY_LABELS: Record<string, string> = {
  lease_agreement: 'Lease',
  invoice: 'Invoice',
  proof_of_residence: 'Proof of Residence',
  other: 'Other',
};

const CATEGORY_COLORS: Record<string, string> = {
  lease_agreement: colors.primary,
  invoice: colors.warning,
  proof_of_residence: colors.success,
  other: colors.textSecondary,
};

const MONTHS = [
  'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun',
  'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec',
];

export default function ManageDocumentsScreen() {
  const router = useRouter();
  const { token } = useAdminAuth();

  const [documents, setDocuments] = useState<AdminDocument[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<CategoryFilter>('all');
  const [showUploadModal, setShowUploadModal] = useState(false);
  const [viewingDocId, setViewingDocId] = useState<string | null>(null);

  // Confirm delete modal
  const [deleteDocId, setDeleteDocId] = useState<string | null>(null);
  const [deleteDocTitle, setDeleteDocTitle] = useState('');

  // Generic feedback modal
  const [modalVisible, setModalVisible] = useState(false);
  const [modalTitle, setModalTitle] = useState('');
  const [modalMessage, setModalMessage] = useState('');
  const [modalType, setModalType] = useState<'error' | 'success' | 'info'>('info');

  useEffect(() => {
    loadDocuments();
  }, [categoryFilter, loadDocuments]);

  const loadDocuments = useCallback(async () => {
    console.log('[ManageDocs] Loading documents, category:', categoryFilter);
    setLoading(true);
    try {
      const { authenticatedApi } = await import('@/utils/errorLogger');
      if (!token) {
        console.error('[ManageDocs] No auth token');
        setLoading(false);
        return;
      }
      const params = new URLSearchParams();
      if (categoryFilter !== 'all') params.set('category', categoryFilter);
      if (searchQuery.trim()) params.set('q', searchQuery.trim());
      params.set('limit', '100');
      const qs = params.toString() ? `?${params.toString()}` : '';
      const result = await authenticatedApi.get<AdminDocument[]>(`/api/admin/documents${qs}`);
      if (result.error) {
        console.error('[ManageDocs] Error loading documents:', result.error);
        setDocuments([]);
      } else {
        console.log('[ManageDocs] Loaded', result.data?.length ?? 0, 'documents');
        setDocuments(result.data ?? []);
      }
    } catch (err) {
      console.error('[ManageDocs] Exception loading documents:', err);
      setDocuments([]);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [categoryFilter, searchQuery, token]);

  const handleSearch = () => {
    console.log('[ManageDocs] Search triggered:', searchQuery);
    loadDocuments();
  };

  const handleViewDocument = async (docId: string) => {
    console.log('[ManageDocs] View document pressed, id:', docId);
    setViewingDocId(docId);
    try {
      const { authenticatedApi } = await import('@/utils/errorLogger');
      const result = await authenticatedApi.get<AdminDocument>(`/api/admin/documents/${docId}`);
      if (result.error || !result.data?.signedUrl) {
        console.error('[ManageDocs] Failed to get signed URL:', result.error);
        setModalTitle('Error');
        setModalMessage('Could not retrieve document URL. Please try again.');
        setModalType('error');
        setModalVisible(true);
      } else {
        console.log('[ManageDocs] Opening signed URL for doc:', docId);
        await Linking.openURL(result.data.signedUrl);
      }
    } catch (err) {
      console.error('[ManageDocs] Exception viewing document:', err);
      setModalTitle('Error');
      setModalMessage('An unexpected error occurred while opening the document.');
      setModalType('error');
      setModalVisible(true);
    } finally {
      setViewingDocId(null);
    }
  };

  const confirmDelete = (doc: AdminDocument) => {
    console.log('[ManageDocs] Delete pressed for doc:', doc.id, doc.title);
    setDeleteDocId(doc.id);
    setDeleteDocTitle(doc.title);
  };

  const handleDeleteDocument = async () => {
    if (!deleteDocId) return;
    console.log('[ManageDocs] Confirming delete for doc:', deleteDocId);
    setDeleteDocId(null);
    try {
      const { authenticatedApi } = await import('@/utils/errorLogger');
      const result = await authenticatedApi.delete<void>(`/api/admin/documents/${deleteDocId}`);
      if (result.error && result.status !== 204) {
        console.error('[ManageDocs] Delete failed:', result.error);
        setModalTitle('Error');
        setModalMessage('Failed to delete document: ' + result.error);
        setModalType('error');
        setModalVisible(true);
      } else {
        console.log('[ManageDocs] Document deleted successfully:', deleteDocId);
        setDocuments(prev => prev.filter(d => d.id !== deleteDocId));
      }
    } catch (err) {
      console.error('[ManageDocs] Exception deleting document:', err);
      setModalTitle('Error');
      setModalMessage('An unexpected error occurred.');
      setModalType('error');
      setModalVisible(true);
    }
  };

  const onRefresh = () => {
    console.log('[ManageDocs] Pull-to-refresh triggered');
    setRefreshing(true);
    loadDocuments();
  };

  const formatDate = (dateStr: string) => {
    const d = new Date(dateStr);
    return d.toLocaleDateString('en-ZA', { day: 'numeric', month: 'short', year: 'numeric' });
  };

  const formatFileSize = (bytes?: number) => {
    if (!bytes) return '';
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  };

  const getPeriodLabel = (doc: AdminDocument) => {
    if (doc.category !== 'invoice' || !doc.periodMonth || !doc.periodYear) return null;
    const monthName = MONTHS[(doc.periodMonth - 1)] ?? '';
    return `${monthName} ${doc.periodYear}`;
  };

  const filteredDocuments = documents.filter(doc => {
    if (!searchQuery.trim()) return true;
    const q = searchQuery.toLowerCase();
    return (
      doc.title.toLowerCase().includes(q) ||
      (doc.tenantName ?? '').toLowerCase().includes(q) ||
      (doc.fileName ?? '').toLowerCase().includes(q)
    );
  });

  return (
    <SafeAreaView style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity onPress={() => {
          console.log('[ManageDocs] Back button pressed');
          router.back();
        }} style={styles.backButton}>
          <IconSymbol ios_icon_name="chevron.left" android_material_icon_name="arrow-back" size={24} color={colors.text} />
        </TouchableOpacity>
        <Text style={styles.title}>Manage Documents</Text>
        <View style={styles.headerSpacer} />
      </View>

      {/* Search */}
      <View style={styles.searchContainer}>
        <IconSymbol ios_icon_name="magnifyingglass" android_material_icon_name="search" size={20} color={colors.textSecondary} />
        <TextInput
          style={styles.searchInput}
          placeholder="Search by title, tenant, file..."
          placeholderTextColor={colors.textSecondary}
          value={searchQuery}
          onChangeText={setSearchQuery}
          onSubmitEditing={handleSearch}
          returnKeyType="search"
        />
        {searchQuery.length > 0 && (
          <TouchableOpacity onPress={() => {
            console.log('[ManageDocs] Search cleared');
            setSearchQuery('');
          }}>
            <IconSymbol ios_icon_name="xmark.circle.fill" android_material_icon_name="cancel" size={18} color={colors.textSecondary} />
          </TouchableOpacity>
        )}
      </View>

      {/* Category filter chips */}
      <View style={styles.filterContainer}>
        <ScrollView horizontal showsHorizontalScrollIndicator={false}>
          {(['all', 'lease_agreement', 'invoice', 'other'] as CategoryFilter[]).map(cat => {
            const isActive = categoryFilter === cat;
            const label = cat === 'all' ? 'All' : cat === 'lease_agreement' ? 'Leases' : cat === 'invoice' ? 'Invoices' : 'Other';
            return (
              <TouchableOpacity
                key={cat}
                style={[styles.filterChip, isActive && styles.filterChipActive]}
                onPress={() => {
                  console.log('[ManageDocs] Category filter changed to:', cat);
                  setCategoryFilter(cat);
                }}
              >
                <Text style={[styles.filterChipText, isActive && styles.filterChipTextActive]}>{label}</Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>
      </View>

      {/* Document list */}
      {loading ? (
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color={colors.primary} />
        </View>
      ) : (
        <ScrollView
          style={styles.content}
          showsVerticalScrollIndicator={false}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.primary} />}
          contentContainerStyle={styles.contentContainer}
        >
          {filteredDocuments.length === 0 ? (
            <View style={styles.emptyState}>
              <IconSymbol ios_icon_name="folder.badge.questionmark" android_material_icon_name="folder-off" size={64} color={colors.textSecondary} />
              <Text style={styles.emptyText}>No documents found</Text>
              <Text style={styles.emptySubtext}>Upload a document using the + button below</Text>
            </View>
          ) : (
            filteredDocuments.map(doc => {
              const catColor = CATEGORY_COLORS[doc.category] ?? colors.textSecondary;
              const catLabel = CATEGORY_LABELS[doc.category] ?? doc.category;
              const periodLabel = getPeriodLabel(doc);
              const fileSizeLabel = formatFileSize(doc.fileSizeBytes);
              const uploadedDate = formatDate(doc.createdAt);
              const isViewing = viewingDocId === doc.id;

              return (
                <View key={doc.id} style={styles.docCard}>
                  {/* Card header */}
                  <View style={styles.docCardHeader}>
                    <View style={[styles.docIconContainer, { backgroundColor: `${catColor}20` }]}>
                      <IconSymbol ios_icon_name="doc.text" android_material_icon_name="description" size={22} color={catColor} />
                    </View>
                    <View style={styles.docInfo}>
                      <Text style={styles.docTitle} numberOfLines={1}>{doc.title}</Text>
                      <Text style={styles.docTenant} numberOfLines={1}>{doc.tenantName ?? '—'}</Text>
                    </View>
                    <View style={[styles.categoryBadge, { backgroundColor: `${catColor}20` }]}>
                      <Text style={[styles.categoryBadgeText, { color: catColor }]}>{catLabel}</Text>
                    </View>
                  </View>

                  {/* Meta row */}
                  <View style={styles.docMeta}>
                    {doc.unit ? (
                      <View style={styles.metaItem}>
                        <IconSymbol ios_icon_name="door.left.hand.open" android_material_icon_name="meeting-room" size={14} color={colors.textSecondary} />
                        <Text style={styles.metaText}>Unit {doc.unit}</Text>
                      </View>
                    ) : null}
                    {periodLabel ? (
                      <View style={styles.metaItem}>
                        <IconSymbol ios_icon_name="calendar" android_material_icon_name="calendar-today" size={14} color={colors.textSecondary} />
                        <Text style={styles.metaText}>{periodLabel}</Text>
                      </View>
                    ) : null}
                    <View style={styles.metaItem}>
                      <IconSymbol ios_icon_name="clock" android_material_icon_name="schedule" size={14} color={colors.textSecondary} />
                      <Text style={styles.metaText}>{uploadedDate}</Text>
                    </View>
                  </View>

                  {/* File name row */}
                  <View style={styles.fileNameRow}>
                    <IconSymbol ios_icon_name="paperclip" android_material_icon_name="attach-file" size={14} color={colors.textSecondary} />
                    <Text style={styles.fileName} numberOfLines={1}>{doc.fileName}</Text>
                    {fileSizeLabel ? <Text style={styles.fileSize}>{fileSizeLabel}</Text> : null}
                  </View>

                  {/* Actions */}
                  <View style={styles.docActions}>
                    <TouchableOpacity
                      style={[styles.actionBtn, styles.viewBtn]}
                      onPress={() => handleViewDocument(doc.id)}
                      disabled={isViewing}
                    >
                      {isViewing ? (
                        <ActivityIndicator size="small" color={colors.primary} />
                      ) : (
                        <IconSymbol ios_icon_name="eye" android_material_icon_name="visibility" size={18} color={colors.primary} />
                      )}
                      <Text style={styles.viewBtnText}>{isViewing ? 'Opening...' : 'View'}</Text>
                    </TouchableOpacity>

                    <TouchableOpacity
                      style={[styles.actionBtn, styles.deleteBtn]}
                      onPress={() => confirmDelete(doc)}
                    >
                      <IconSymbol ios_icon_name="trash" android_material_icon_name="delete" size={18} color={colors.error} />
                      <Text style={styles.deleteBtnText}>Delete</Text>
                    </TouchableOpacity>
                  </View>
                </View>
              );
            })
          )}
        </ScrollView>
      )}

      {/* Floating + button */}
      <TouchableOpacity
        style={styles.fab}
        onPress={() => {
          console.log('[ManageDocs] Upload FAB pressed');
          setShowUploadModal(true);
        }}
      >
        <IconSymbol ios_icon_name="plus" android_material_icon_name="add" size={28} color="#FFFFFF" />
      </TouchableOpacity>

      {/* Upload modal */}
      {showUploadModal && (
        <UploadDocumentModal
          onClose={() => setShowUploadModal(false)}
          onSuccess={() => {
            setShowUploadModal(false);
            loadDocuments();
          }}
        />
      )}

      {/* Delete confirm modal */}
      <CustomModal
        visible={deleteDocId !== null}
        title="Delete document?"
        message={`"${deleteDocTitle}" will be permanently deleted. This cannot be undone.`}
        type="warning"
        confirmText="Delete document"
        cancelText="Cancel"
        onClose={() => setDeleteDocId(null)}
        onConfirm={handleDeleteDocument}
      />

      {/* Feedback modal */}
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
    flex: 1,
    marginLeft: 12,
  },
  headerSpacer: {
    width: 40,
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
    paddingVertical: 12,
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
  contentContainer: {
    paddingBottom: 100,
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
  docCard: {
    backgroundColor: colors.card,
    borderRadius: 16,
    padding: 16,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: colors.border,
  },
  docCardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 12,
  },
  docIconContainer: {
    width: 44,
    height: 44,
    borderRadius: 12,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },
  docInfo: {
    flex: 1,
  },
  docTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: colors.text,
    marginBottom: 2,
  },
  docTenant: {
    fontSize: 13,
    color: colors.textSecondary,
  },
  categoryBadge: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 8,
    marginLeft: 8,
  },
  categoryBadgeText: {
    fontSize: 11,
    fontWeight: '600',
  },
  docMeta: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
    marginBottom: 8,
  },
  metaItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  metaText: {
    fontSize: 13,
    color: colors.textSecondary,
  },
  fileNameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 12,
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  fileName: {
    flex: 1,
    fontSize: 13,
    color: colors.textSecondary,
  },
  fileSize: {
    fontSize: 12,
    color: colors.textSecondary,
  },
  docActions: {
    flexDirection: 'row',
    gap: 8,
  },
  actionBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 8,
    paddingVertical: 10,
    gap: 6,
  },
  viewBtn: {
    backgroundColor: `${colors.primary}20`,
  },
  viewBtnText: {
    fontSize: 14,
    fontWeight: '600',
    color: colors.primary,
  },
  deleteBtn: {
    backgroundColor: `${colors.error}15`,
  },
  deleteBtnText: {
    fontSize: 14,
    fontWeight: '600',
    color: colors.error,
  },
  fab: {
    position: 'absolute',
    bottom: 32,
    right: 24,
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: colors.primary,
    justifyContent: 'center',
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 8,
  },
});
