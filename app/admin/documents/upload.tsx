import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  TextInput,
  ActivityIndicator,
  Modal,
  Platform,
} from 'react-native';
import * as DocumentPicker from 'expo-document-picker';
import { colors } from '@/styles/commonStyles';
import { IconSymbol } from '@/components/IconSymbol';
import { CustomModal } from '@/components/LoadingButton';

const MAX_FILE_SIZE = 25 * 1024 * 1024; // 25 MB

const CATEGORIES = [
  { value: 'lease_agreement', label: 'Lease Agreement' },
  { value: 'invoice', label: 'Invoice' },
  { value: 'other', label: 'Other' },
] as const;

type Category = 'lease_agreement' | 'invoice' | 'other';

interface Tenant {
  id: string;
  name: string;
  email: string;
  propertyId?: string;
  unitNumber?: string;
}

interface UploadDocumentModalProps {
  onClose: () => void;
  onSuccess: () => void;
}

export default function UploadDocumentModal({ onClose, onSuccess }: UploadDocumentModalProps) {
  const [tenants, setTenants] = useState<Tenant[]>([]);
  const [tenantsLoading, setTenantsLoading] = useState(true);

  // Form state
  const [selectedTenantId, setSelectedTenantId] = useState('');
  const [category, setCategory] = useState<Category>('lease_agreement');
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [periodMonth, setPeriodMonth] = useState('');
  const [periodYear, setPeriodYear] = useState(String(new Date().getFullYear()));
  const [pickedFile, setPickedFile] = useState<DocumentPicker.DocumentPickerAsset | null>(null);

  // UI state
  const [uploading, setUploading] = useState(false);
  const [uploadStep, setUploadStep] = useState('');
  const [showTenantPicker, setShowTenantPicker] = useState(false);
  const [showCategoryPicker, setShowCategoryPicker] = useState(false);
  const [showMonthPicker, setShowMonthPicker] = useState(false);

  // Feedback modal
  const [feedbackVisible, setFeedbackVisible] = useState(false);
  const [feedbackTitle, setFeedbackTitle] = useState('');
  const [feedbackMessage, setFeedbackMessage] = useState('');
  const [feedbackType, setFeedbackType] = useState<'error' | 'success'>('error');

  useEffect(() => {
    loadTenants();
  }, []);

  const loadTenants = async () => {
    console.log('[UploadDoc] Loading tenants list');
    setTenantsLoading(true);
    try {
      const { authenticatedApi } = await import('@/utils/errorLogger');
      const result = await authenticatedApi.get<Tenant[]>('/api/admin/tenants');
      if (result.error) {
        console.error('[UploadDoc] Failed to load tenants:', result.error);
        setTenants([]);
      } else {
        console.log('[UploadDoc] Loaded', result.data?.length ?? 0, 'tenants');
        setTenants(result.data ?? []);
      }
    } catch (err) {
      console.error('[UploadDoc] Exception loading tenants:', err);
      setTenants([]);
    } finally {
      setTenantsLoading(false);
    }
  };

  const handlePickFile = async () => {
    console.log('[UploadDoc] File picker opened');
    try {
      const result = await DocumentPicker.getDocumentAsync({
        type: [
          'application/pdf',
          'image/png',
          'image/jpeg',
          'image/webp',
          'application/msword',
          'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
          'application/vnd.ms-excel',
          'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        ],
        copyToCacheDirectory: true,
      });

      if (result.canceled) {
        console.log('[UploadDoc] File picker cancelled');
        return;
      }

      const asset = result.assets[0];
      console.log('[UploadDoc] File picked:', asset.name, 'size:', asset.size);

      if (asset.size && asset.size > MAX_FILE_SIZE) {
        setFeedbackTitle('File too large');
        setFeedbackMessage('Maximum file size is 25 MB. Please choose a smaller file.');
        setFeedbackType('error');
        setFeedbackVisible(true);
        return;
      }

      setPickedFile(asset);
    } catch (err) {
      console.error('[UploadDoc] File picker error:', err);
    }
  };

  const validate = (): string | null => {
    if (!selectedTenantId) return 'Please select a tenant.';
    if (!title.trim()) return 'Please enter a document title.';
    if (!pickedFile) return 'Please select a file to upload.';
    if (category === 'invoice') {
      const month = parseInt(periodMonth, 10);
      if (!periodMonth || isNaN(month) || month < 1 || month > 12) return 'Please select a valid month for the invoice.';
      const year = parseInt(periodYear, 10);
      if (!periodYear || isNaN(year) || year < 2000 || year > 2100) return 'Please enter a valid year for the invoice.';
    }
    return null;
  };

  const handleUpload = async () => {
    const validationError = validate();
    if (validationError) {
      console.log('[UploadDoc] Validation failed:', validationError);
      setFeedbackTitle('Missing information');
      setFeedbackMessage(validationError);
      setFeedbackType('error');
      setFeedbackVisible(true);
      return;
    }

    console.log('[UploadDoc] Starting upload for tenant:', selectedTenantId, 'category:', category);
    setUploading(true);

    try {
      const { authenticatedApi } = await import('@/utils/errorLogger');
      const file = pickedFile!;
      const mimeType = file.mimeType ?? 'application/octet-stream';
      const fileName = file.name;

      // Step 1: Get signed upload URL
      setUploadStep('Preparing upload...');
      console.log('[UploadDoc] Requesting upload URL for:', fileName, mimeType);
      const urlResult = await authenticatedApi.post<{ uploadUrl: string; token: string; storagePath: string }>(
        '/api/admin/documents/upload-url',
        { tenantId: selectedTenantId, category, fileName, mimeType }
      );

      if (urlResult.error || !urlResult.data?.uploadUrl) {
        throw new Error(urlResult.error ?? 'Failed to get upload URL');
      }

      const { uploadUrl, storagePath } = urlResult.data;
      console.log('[UploadDoc] Got upload URL, storagePath:', storagePath);

      // Step 2: Upload file bytes to Supabase signed URL
      setUploadStep('Uploading file...');
      console.log('[UploadDoc] Uploading file bytes to signed URL');

      let fileBlob: Blob;
      if (Platform.OS === 'web' && (file as any).file instanceof File) {
        fileBlob = (file as any).file as File;
      } else {
        const fetchRes = await fetch(file.uri);
        fileBlob = await fetchRes.blob();
      }

      const uploadRes = await fetch(uploadUrl, {
        method: 'PUT',
        headers: {
          'Content-Type': mimeType,
          'x-upsert': 'true',
        },
        body: fileBlob,
      });

      if (!uploadRes.ok) {
        const errText = await uploadRes.text();
        throw new Error(`File upload failed (${uploadRes.status}): ${errText}`);
      }

      console.log('[UploadDoc] File uploaded successfully');

      // Step 3: Create document record
      setUploadStep('Saving document record...');
      const selectedTenant = tenants.find(t => t.id === selectedTenantId);
      const body: Record<string, unknown> = {
        tenantId: selectedTenantId,
        category,
        title: title.trim(),
        description: description.trim() || undefined,
        storagePath,
        fileName,
        mimeType,
        fileSizeBytes: file.size ?? undefined,
      };

      if (selectedTenant?.propertyId) body.propertyId = selectedTenant.propertyId;
      if (selectedTenant?.unitNumber) body.unit = selectedTenant.unitNumber;

      if (category === 'invoice') {
        body.periodMonth = parseInt(periodMonth, 10);
        body.periodYear = parseInt(periodYear, 10);
      }

      console.log('[UploadDoc] Creating document record:', body);
      const docResult = await authenticatedApi.post<{ id: string }>('/api/admin/documents', body);

      if (docResult.error) {
        throw new Error(docResult.error);
      }

      console.log('[UploadDoc] Document record created, id:', docResult.data?.id);
      setFeedbackTitle('Upload successful');
      setFeedbackMessage(`"${title}" has been uploaded successfully.`);
      setFeedbackType('success');
      setFeedbackVisible(true);
    } catch (err: any) {
      console.error('[UploadDoc] Upload failed:', err);
      setFeedbackTitle('Upload failed');
      setFeedbackMessage(err?.message ?? 'An unexpected error occurred. Please try again.');
      setFeedbackType('error');
      setFeedbackVisible(true);
    } finally {
      setUploading(false);
      setUploadStep('');
    }
  };

  const selectedTenant = tenants.find(t => t.id === selectedTenantId);
  const selectedCategoryLabel = CATEGORIES.find(c => c.value === category)?.label ?? '';
  const MONTHS_FULL = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  const selectedMonthLabel = periodMonth ? MONTHS_FULL[parseInt(periodMonth, 10) - 1] : 'Select month';

  return (
    <Modal visible animationType="slide" transparent onRequestClose={onClose}>
      <View style={styles.overlay}>
        <View style={styles.sheet}>
          {/* Sheet header */}
          <View style={styles.sheetHeader}>
            <Text style={styles.sheetTitle}>Upload Document</Text>
            <TouchableOpacity onPress={() => {
              console.log('[UploadDoc] Modal closed');
              onClose();
            }} style={styles.closeBtn}>
              <IconSymbol ios_icon_name="xmark" android_material_icon_name="close" size={22} color={colors.text} />
            </TouchableOpacity>
          </View>

          <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.formContent}>
            {/* Tenant picker */}
            <Text style={styles.label}>Tenant <Text style={styles.required}>*</Text></Text>
            <TouchableOpacity
              style={styles.pickerButton}
              onPress={() => {
                console.log('[UploadDoc] Tenant picker opened');
                setShowTenantPicker(true);
              }}
            >
              {tenantsLoading ? (
                <ActivityIndicator size="small" color={colors.primary} />
              ) : (
                <Text style={[styles.pickerButtonText, !selectedTenant && styles.pickerPlaceholder]}>
                  {selectedTenant ? `${selectedTenant.name} (${selectedTenant.email})` : 'Select tenant...'}
                </Text>
              )}
              <IconSymbol ios_icon_name="chevron.down" android_material_icon_name="expand-more" size={18} color={colors.textSecondary} />
            </TouchableOpacity>

            {/* Category picker */}
            <Text style={styles.label}>Category <Text style={styles.required}>*</Text></Text>
            <TouchableOpacity
              style={styles.pickerButton}
              onPress={() => {
                console.log('[UploadDoc] Category picker opened');
                setShowCategoryPicker(true);
              }}
            >
              <Text style={styles.pickerButtonText}>{selectedCategoryLabel}</Text>
              <IconSymbol ios_icon_name="chevron.down" android_material_icon_name="expand-more" size={18} color={colors.textSecondary} />
            </TouchableOpacity>

            {/* Title */}
            <Text style={styles.label}>Title <Text style={styles.required}>*</Text></Text>
            <TextInput
              style={styles.input}
              placeholder="e.g. Lease Agreement 2025"
              placeholderTextColor={colors.textSecondary}
              value={title}
              onChangeText={setTitle}
            />

            {/* Description */}
            <Text style={styles.label}>Description</Text>
            <TextInput
              style={[styles.input, styles.textArea]}
              placeholder="Optional notes about this document..."
              placeholderTextColor={colors.textSecondary}
              value={description}
              onChangeText={setDescription}
              multiline
              numberOfLines={3}
            />

            {/* Invoice period fields */}
            {category === 'invoice' && (
              <View>
                <Text style={styles.label}>Invoice Period <Text style={styles.required}>*</Text></Text>
                <View style={styles.periodRow}>
                  <TouchableOpacity
                    style={[styles.pickerButton, styles.periodMonthBtn]}
                    onPress={() => {
                      console.log('[UploadDoc] Month picker opened');
                      setShowMonthPicker(true);
                    }}
                  >
                    <Text style={[styles.pickerButtonText, !periodMonth && styles.pickerPlaceholder]}>
                      {selectedMonthLabel}
                    </Text>
                    <IconSymbol ios_icon_name="chevron.down" android_material_icon_name="expand-more" size={18} color={colors.textSecondary} />
                  </TouchableOpacity>
                  <TextInput
                    style={[styles.input, styles.yearInput]}
                    placeholder="Year"
                    placeholderTextColor={colors.textSecondary}
                    value={periodYear}
                    onChangeText={setPeriodYear}
                    keyboardType="numeric"
                    maxLength={4}
                  />
                </View>
              </View>
            )}

            {/* File picker */}
            <Text style={styles.label}>File <Text style={styles.required}>*</Text></Text>
            <TouchableOpacity style={styles.filePicker} onPress={handlePickFile}>
              {pickedFile ? (
                <View style={styles.filePickedRow}>
                  <IconSymbol ios_icon_name="doc.fill" android_material_icon_name="insert-drive-file" size={22} color={colors.primary} />
                  <View style={styles.filePickedInfo}>
                    <Text style={styles.filePickedName} numberOfLines={1}>{pickedFile.name}</Text>
                    {pickedFile.size ? (
                      <Text style={styles.filePickedSize}>
                        {pickedFile.size < 1024 * 1024
                          ? `${(pickedFile.size / 1024).toFixed(1)} KB`
                          : `${(pickedFile.size / (1024 * 1024)).toFixed(1)} MB`}
                      </Text>
                    ) : null}
                  </View>
                  <TouchableOpacity onPress={() => {
                    console.log('[UploadDoc] File cleared');
                    setPickedFile(null);
                  }}>
                    <IconSymbol ios_icon_name="xmark.circle.fill" android_material_icon_name="cancel" size={20} color={colors.textSecondary} />
                  </TouchableOpacity>
                </View>
              ) : (
                <View style={styles.filePickerEmpty}>
                  <IconSymbol ios_icon_name="arrow.up.doc" android_material_icon_name="upload-file" size={28} color={colors.primary} />
                  <Text style={styles.filePickerText}>Tap to select a file</Text>
                  <Text style={styles.filePickerHint}>PDF, images, Word, Excel — max 25 MB</Text>
                </View>
              )}
            </TouchableOpacity>

            {/* Upload button */}
            <TouchableOpacity
              style={[styles.uploadBtn, uploading && styles.uploadBtnDisabled]}
              onPress={() => {
                console.log('[UploadDoc] Upload button pressed');
                handleUpload();
              }}
              disabled={uploading}
            >
              {uploading ? (
                <View style={styles.uploadingRow}>
                  <ActivityIndicator size="small" color="#FFFFFF" />
                  <Text style={styles.uploadBtnText}>{uploadStep || 'Uploading...'}</Text>
                </View>
              ) : (
                <Text style={styles.uploadBtnText}>Upload document</Text>
              )}
            </TouchableOpacity>
          </ScrollView>
        </View>
      </View>

      {/* Tenant picker modal */}
      {showTenantPicker && (
        <Modal visible animationType="fade" transparent onRequestClose={() => setShowTenantPicker(false)}>
          <View style={styles.pickerOverlay}>
            <View style={styles.pickerSheet}>
              <Text style={styles.pickerSheetTitle}>Select Tenant</Text>
              <ScrollView style={styles.pickerList}>
                {tenants.map(t => (
                  <TouchableOpacity
                    key={t.id}
                    style={[styles.pickerItem, selectedTenantId === t.id && styles.pickerItemActive]}
                    onPress={() => {
                      console.log('[UploadDoc] Tenant selected:', t.id, t.name);
                      setSelectedTenantId(t.id);
                      setShowTenantPicker(false);
                    }}
                  >
                    <Text style={[styles.pickerItemText, selectedTenantId === t.id && styles.pickerItemTextActive]}>
                      {t.name}
                    </Text>
                    <Text style={styles.pickerItemSub}>{t.email}</Text>
                  </TouchableOpacity>
                ))}
              </ScrollView>
              <TouchableOpacity style={styles.pickerCancel} onPress={() => setShowTenantPicker(false)}>
                <Text style={styles.pickerCancelText}>Cancel</Text>
              </TouchableOpacity>
            </View>
          </View>
        </Modal>
      )}

      {/* Category picker modal */}
      {showCategoryPicker && (
        <Modal visible animationType="fade" transparent onRequestClose={() => setShowCategoryPicker(false)}>
          <View style={styles.pickerOverlay}>
            <View style={styles.pickerSheet}>
              <Text style={styles.pickerSheetTitle}>Select Category</Text>
              <ScrollView style={styles.pickerList}>
                {CATEGORIES.map(cat => (
                  <TouchableOpacity
                    key={cat.value}
                    style={[styles.pickerItem, category === cat.value && styles.pickerItemActive]}
                    onPress={() => {
                      console.log('[UploadDoc] Category selected:', cat.value);
                      setCategory(cat.value);
                      setShowCategoryPicker(false);
                    }}
                  >
                    <Text style={[styles.pickerItemText, category === cat.value && styles.pickerItemTextActive]}>
                      {cat.label}
                    </Text>
                  </TouchableOpacity>
                ))}
              </ScrollView>
              <TouchableOpacity style={styles.pickerCancel} onPress={() => setShowCategoryPicker(false)}>
                <Text style={styles.pickerCancelText}>Cancel</Text>
              </TouchableOpacity>
            </View>
          </View>
        </Modal>
      )}

      {/* Month picker modal */}
      {showMonthPicker && (
        <Modal visible animationType="fade" transparent onRequestClose={() => setShowMonthPicker(false)}>
          <View style={styles.pickerOverlay}>
            <View style={styles.pickerSheet}>
              <Text style={styles.pickerSheetTitle}>Select Month</Text>
              <ScrollView style={styles.pickerList}>
                {MONTHS_FULL.map((m, idx) => {
                  const val = String(idx + 1);
                  return (
                    <TouchableOpacity
                      key={val}
                      style={[styles.pickerItem, periodMonth === val && styles.pickerItemActive]}
                      onPress={() => {
                        console.log('[UploadDoc] Month selected:', val, m);
                        setPeriodMonth(val);
                        setShowMonthPicker(false);
                      }}
                    >
                      <Text style={[styles.pickerItemText, periodMonth === val && styles.pickerItemTextActive]}>{m}</Text>
                    </TouchableOpacity>
                  );
                })}
              </ScrollView>
              <TouchableOpacity style={styles.pickerCancel} onPress={() => setShowMonthPicker(false)}>
                <Text style={styles.pickerCancelText}>Cancel</Text>
              </TouchableOpacity>
            </View>
          </View>
        </Modal>
      )}

      {/* Feedback modal */}
      <CustomModal
        visible={feedbackVisible}
        title={feedbackTitle}
        message={feedbackMessage}
        type={feedbackType}
        onClose={() => {
          setFeedbackVisible(false);
          if (feedbackType === 'success') {
            onSuccess();
          }
        }}
      />
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.6)',
    justifyContent: 'flex-end',
  },
  sheet: {
    backgroundColor: colors.backgroundAlt,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    maxHeight: '92%',
  },
  sheetHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 24,
    paddingTop: 20,
    paddingBottom: 16,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  sheetTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    color: colors.text,
  },
  closeBtn: {
    padding: 4,
  },
  formContent: {
    paddingHorizontal: 24,
    paddingTop: 20,
    paddingBottom: 40,
  },
  label: {
    fontSize: 14,
    fontWeight: '600',
    color: colors.textSecondary,
    marginBottom: 8,
    marginTop: 16,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  required: {
    color: colors.error,
  },
  input: {
    backgroundColor: colors.card,
    borderRadius: 12,
    padding: 14,
    fontSize: 16,
    color: colors.text,
    borderWidth: 1,
    borderColor: colors.border,
  },
  textArea: {
    minHeight: 80,
    textAlignVertical: 'top',
  },
  pickerButton: {
    backgroundColor: colors.card,
    borderRadius: 12,
    padding: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderWidth: 1,
    borderColor: colors.border,
  },
  pickerButtonText: {
    fontSize: 16,
    color: colors.text,
    flex: 1,
  },
  pickerPlaceholder: {
    color: colors.textSecondary,
  },
  periodRow: {
    flexDirection: 'row',
    gap: 12,
  },
  periodMonthBtn: {
    flex: 2,
  },
  yearInput: {
    flex: 1,
  },
  filePicker: {
    backgroundColor: colors.card,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.border,
    borderStyle: 'dashed',
    overflow: 'hidden',
  },
  filePickerEmpty: {
    alignItems: 'center',
    paddingVertical: 28,
    gap: 8,
  },
  filePickerText: {
    fontSize: 16,
    fontWeight: '600',
    color: colors.primary,
  },
  filePickerHint: {
    fontSize: 13,
    color: colors.textSecondary,
  },
  filePickedRow: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 16,
    gap: 12,
  },
  filePickedInfo: {
    flex: 1,
  },
  filePickedName: {
    fontSize: 15,
    fontWeight: '600',
    color: colors.text,
  },
  filePickedSize: {
    fontSize: 13,
    color: colors.textSecondary,
    marginTop: 2,
  },
  uploadBtn: {
    backgroundColor: colors.primary,
    borderRadius: 12,
    paddingVertical: 16,
    alignItems: 'center',
    marginTop: 28,
  },
  uploadBtnDisabled: {
    opacity: 0.7,
  },
  uploadBtnText: {
    fontSize: 16,
    fontWeight: '600',
    color: '#FFFFFF',
  },
  uploadingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  // Picker modals
  pickerOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 24,
  },
  pickerSheet: {
    backgroundColor: colors.backgroundAlt,
    borderRadius: 16,
    width: '100%',
    maxWidth: 480,
    maxHeight: '70%',
  },
  pickerSheetTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: colors.text,
    padding: 20,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  pickerList: {
    maxHeight: 320,
  },
  pickerItem: {
    paddingHorizontal: 20,
    paddingVertical: 14,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  pickerItemActive: {
    backgroundColor: `${colors.primary}20`,
  },
  pickerItemText: {
    fontSize: 16,
    color: colors.text,
  },
  pickerItemTextActive: {
    color: colors.primary,
    fontWeight: '600',
  },
  pickerItemSub: {
    fontSize: 13,
    color: colors.textSecondary,
    marginTop: 2,
  },
  pickerCancel: {
    padding: 16,
    alignItems: 'center',
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  pickerCancelText: {
    fontSize: 16,
    fontWeight: '600',
    color: colors.error,
  },
});
