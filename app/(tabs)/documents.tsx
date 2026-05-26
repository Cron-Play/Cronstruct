import React, { useEffect, useState, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
  RefreshControl,
  Linking,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useTenantAuth } from '@/contexts/TenantAuthContext';
import { colors } from '@/styles/commonStyles';
import { IconSymbol } from '@/components/IconSymbol';
import { CustomModal } from '@/components/LoadingButton';

interface TenantDocument {
  id: string;
  category: 'lease_agreement' | 'invoice' | 'proof_of_residence' | 'other';
  title: string;
  description?: string;
  fileName: string;
  mimeType?: string;
  fileSizeBytes?: number;
  periodMonth?: number;
  periodYear?: number;
  createdAt: string;
  signedUrl: string;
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

const MONTHS_SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

export default function TenantDocumentsScreen() {
  const { token } = useTenantAuth();

  const [documents, setDocuments] = useState<TenantDocument[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [categoryFilter, setCategoryFilter] = useState<CategoryFilter>('all');
  const [openingDocId, setOpeningDocId] = useState<string | null>(null);

  const [modalVisible, setModalVisible] = useState(false);
  const [modalTitle, setModalTitle] = useState('');
  const [modalMessage, setModalMessage] = useState('');

  useEffect(() => {
    if (token) {
      loadDocuments();
    }
  }, [categoryFilter, token, loadDocuments]);

  const loadDocuments = useCallback(async () => {
    console.log('[TenantDocs] Loading documents, category:', categoryFilter);
    setLoading(true);
    try {
      const { api } = await import('@/utils/errorLogger');
      const params = new URLSearchParams();
      if (categoryFilter !== 'all') params.set('category', categoryFilter);
      const qs = params.toString() ? `?${params.toString()}` : '';
      const result = await api.get<TenantDocument[]>(`/api/tenant/documents${qs}`);
      if (result.error) {
        console.error('[TenantDocs] Error loading documents:', result.error);
        setDocuments([]);
      } else {
        console.log('[TenantDocs] Loaded', result.data?.length ?? 0, 'documents');
        setDocuments(result.data ?? []);
      }
    } catch (err) {
      console.error('[TenantDocs] Exception loading documents:', err);
      setDocuments([]);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [categoryFilter]);

  const handleViewDocument = async (doc: TenantDocument) => {
    console.log('[TenantDocs] View document pressed, id:', doc.id, 'title:', doc.title);
    setOpeningDocId(doc.id);
    try {
      // Fetch fresh signed URL
      const { api } = await import('@/utils/errorLogger');
      const result = await api.get<TenantDocument>(`/api/tenant/documents/${doc.id}`);
      const url = result.data?.signedUrl ?? doc.signedUrl;
      if (!url) {
        throw new Error('No download URL available');
      }
      console.log('[TenantDocs] Opening document URL for:', doc.id);
      await Linking.openURL(url);
    } catch (err: any) {
      console.error('[TenantDocs] Failed to open document:', err);
      setModalTitle('Could not open document');
      setModalMessage(err?.message ?? 'Please try again later.');
      setModalVisible(true);
    } finally {
      setOpeningDocId(null);
    }
  };

  const onRefresh = () => {
    console.log('[TenantDocs] Pull-to-refresh triggered');
    setRefreshing(true);
    loadDocuments();
  };

  const formatDate = (dateStr: string) => {
    const d = new Date(dateStr);
    return d.toLocaleDateString('en-ZA', { day: 'numeric', month: 'short', year: 'numeric' });
  };

  const getPeriodLabel = (doc: TenantDocument) => {
    if (doc.category !== 'invoice' || !doc.periodMonth || !doc.periodYear) return null;
    const monthName = MONTHS_SHORT[(doc.periodMonth - 1)] ?? '';
    return `${monthName} ${doc.periodYear}`;
  };

  const filteredDocuments = documents;

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      {/* Header */}
      <View style={styles.header}>
        <Text style={styles.title}>My Documents</Text>
      </View>

      {/* Category filter chips */}
      <View style={styles.filterContainer}>
        <ScrollView horizontal showsHorizontalScrollIndicator={false}>
          {(['all', 'lease_agreement', 'invoice', 'other'] as CategoryFilter[]).map(cat => {
            const isActive = categoryFilter === cat;
            const label = cat === 'all' ? 'All' : cat === 'lease_agreement' ? 'Lease' : cat === 'invoice' ? 'Invoices' : 'Other';
            return (
              <TouchableOpacity
                key={cat}
                style={[styles.filterChip, isActive && styles.filterChipActive]}
                onPress={() => {
                  console.log('[TenantDocs] Category filter changed to:', cat);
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
              <View style={styles.emptyIconContainer}>
                <IconSymbol ios_icon_name="folder" android_material_icon_name="folder" size={40} color={colors.primary} />
              </View>
              <Text style={styles.emptyTitle}>No documents yet</Text>
              <Text style={styles.emptySubtitle}>
                Your landlord will upload lease agreements and invoices here. Pull down to refresh.
              </Text>
            </View>
          ) : (
            filteredDocuments.map(doc => {
              const catColor = CATEGORY_COLORS[doc.category] ?? colors.textSecondary;
              const catLabel = CATEGORY_LABELS[doc.category] ?? doc.category;
              const periodLabel = getPeriodLabel(doc);
              const uploadedDate = formatDate(doc.createdAt);
              const isOpening = openingDocId === doc.id;

              return (
                <View key={doc.id} style={styles.docCard}>
                  <View style={styles.docCardTop}>
                    <View style={[styles.docIconContainer, { backgroundColor: `${catColor}20` }]}>
                      <IconSymbol ios_icon_name="doc.text" android_material_icon_name="description" size={22} color={catColor} />
                    </View>
                    <View style={styles.docInfo}>
                      <Text style={styles.docTitle} numberOfLines={2}>{doc.title}</Text>
                      {periodLabel ? (
                        <Text style={styles.docPeriod}>{periodLabel}</Text>
                      ) : null}
                    </View>
                    <View style={[styles.categoryBadge, { backgroundColor: `${catColor}20` }]}>
                      <Text style={[styles.categoryBadgeText, { color: catColor }]}>{catLabel}</Text>
                    </View>
                  </View>

                  <View style={styles.docMeta}>
                    <View style={styles.metaItem}>
                      <IconSymbol ios_icon_name="clock" android_material_icon_name="schedule" size={13} color={colors.textSecondary} />
                      <Text style={styles.metaText}>{uploadedDate}</Text>
                    </View>
                    <View style={styles.metaItem}>
                      <IconSymbol ios_icon_name="paperclip" android_material_icon_name="attach-file" size={13} color={colors.textSecondary} />
                      <Text style={styles.metaText} numberOfLines={1}>{doc.fileName}</Text>
                    </View>
                  </View>

                  <TouchableOpacity
                    style={[styles.viewBtn, isOpening && styles.viewBtnLoading]}
                    onPress={() => handleViewDocument(doc)}
                    disabled={isOpening}
                  >
                    {isOpening ? (
                      <ActivityIndicator size="small" color="#FFFFFF" />
                    ) : (
                      <IconSymbol ios_icon_name="arrow.down.doc" android_material_icon_name="open-in-new" size={18} color="#FFFFFF" />
                    )}
                    <Text style={styles.viewBtnText}>{isOpening ? 'Opening...' : 'View document'}</Text>
                  </TouchableOpacity>
                </View>
              );
            })
          )}
        </ScrollView>
      )}

      <CustomModal
        visible={modalVisible}
        title={modalTitle}
        message={modalMessage}
        type="error"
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
    paddingHorizontal: 24,
    paddingTop: 8,
    paddingBottom: 16,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  title: {
    fontSize: 28,
    fontWeight: 'bold',
    color: colors.text,
  },
  filterContainer: {
    paddingHorizontal: 24,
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
    paddingHorizontal: 20,
  },
  contentContainer: {
    paddingBottom: 120,
    paddingTop: 4,
  },
  emptyState: {
    alignItems: 'center',
    paddingVertical: 80,
    paddingHorizontal: 32,
  },
  emptyIconContainer: {
    width: 80,
    height: 80,
    borderRadius: 24,
    backgroundColor: `${colors.primary}15`,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 20,
  },
  emptyTitle: {
    fontSize: 20,
    fontWeight: '600',
    color: colors.text,
    marginBottom: 8,
  },
  emptySubtitle: {
    fontSize: 15,
    color: colors.textSecondary,
    textAlign: 'center',
    lineHeight: 22,
  },
  docCard: {
    backgroundColor: colors.card,
    borderRadius: 16,
    padding: 16,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: colors.border,
  },
  docCardTop: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    marginBottom: 12,
  },
  docIconContainer: {
    width: 44,
    height: 44,
    borderRadius: 12,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
    flexShrink: 0,
  },
  docInfo: {
    flex: 1,
  },
  docTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: colors.text,
    lineHeight: 22,
  },
  docPeriod: {
    fontSize: 13,
    color: colors.textSecondary,
    marginTop: 2,
  },
  categoryBadge: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 8,
    marginLeft: 8,
    flexShrink: 0,
  },
  categoryBadgeText: {
    fontSize: 11,
    fontWeight: '600',
  },
  docMeta: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
    marginBottom: 12,
    paddingBottom: 12,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  metaItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    flex: 1,
    minWidth: 120,
  },
  metaText: {
    fontSize: 13,
    color: colors.textSecondary,
    flex: 1,
  },
  viewBtn: {
    backgroundColor: colors.primary,
    borderRadius: 10,
    paddingVertical: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  viewBtnLoading: {
    opacity: 0.7,
  },
  viewBtnText: {
    fontSize: 15,
    fontWeight: '600',
    color: '#FFFFFF',
  },
});
