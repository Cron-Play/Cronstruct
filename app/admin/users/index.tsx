
import React, { useEffect, useState } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, ActivityIndicator, Platform, TextInput, Modal } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { useAdminAuth } from '@/contexts/AdminAuthContext';
import { colors } from '@/styles/commonStyles';
import { IconSymbol } from '@/components/IconSymbol';
import { CustomModal } from '@/components/LoadingButton';

interface AdminUserData {
  id: string;
  code: string;
  name: string;
  email?: string;
  role: string;
  isActive: boolean;
  createdAt: string;
}

export default function AdminUsersScreen() {
  const [users, setUsers] = useState<AdminUserData[]>([]);
  const [loading, setLoading] = useState(true);
  const [showAddModal, setShowAddModal] = useState(false);
  const [showErrorModal, setShowErrorModal] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [showSuccessModal, setShowSuccessModal] = useState(false);
  const [successMessage, setSuccessMessage] = useState('');
  
  // Form state
  const [newCode, setNewCode] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [newName, setNewName] = useState('');
  const [newEmail, setNewEmail] = useState('');
  const [newRole, setNewRole] = useState('staff');
  const [submitting, setSubmitting] = useState(false);

  const { admin, token } = useAdminAuth();
  const router = useRouter();

  useEffect(() => {
    if (admin?.role !== 'super_admin') {
      router.replace('/admin/dashboard');
      return;
    }
    loadUsers();
  }, []);

  const loadUsers = async () => {
    console.log('[AdminUsers] Loading admin users');
    setLoading(true);
    
    try {
      const { authenticatedApi } = await import('@/utils/errorLogger');
      
      if (!token) {
        console.error('[AdminUsers] No auth token available');
        setLoading(false);
        return;
      }

      const result = await authenticatedApi.get<AdminUserData[]>('/api/admin/users', token);
      
      if (result.error) {
        console.error('[AdminUsers] Error loading users:', result.error);
        setErrorMessage(result.error);
        setShowErrorModal(true);
      } else {
        setUsers(result.data || []);
      }
    } catch (error) {
      console.error('[AdminUsers] Error loading users:', error);
      setErrorMessage('Failed to load admin users');
      setShowErrorModal(true);
    } finally {
      setLoading(false);
    }
  };

  const handleAddUser = () => {
    setNewCode('');
    setNewPassword('');
    setNewName('');
    setNewEmail('');
    setNewRole('staff');
    setShowAddModal(true);
  };

  const handleSubmitNewUser = async () => {
    console.log('[AdminUsers] Creating new admin user');
    
    if (!newCode.trim() || !newPassword.trim() || !newName.trim()) {
      setErrorMessage('Please fill in all required fields (Code, Password, Name)');
      setShowErrorModal(true);
      return;
    }

    if (newPassword.length < 8) {
      setErrorMessage('Password must be at least 8 characters long');
      setShowErrorModal(true);
      return;
    }

    setSubmitting(true);
    
    try {
      const { authenticatedApi } = await import('@/utils/errorLogger');
      
      if (!token) {
        console.error('[AdminUsers] No auth token available');
        setSubmitting(false);
        return;
      }

      const result = await authenticatedApi.post<AdminUserData>(
        '/api/admin/users',
        token,
        {
          code: newCode.trim(),
          password: newPassword.trim(),
          name: newName.trim(),
          email: newEmail.trim() || undefined,
          role: newRole,
        }
      );
      
      if (result.error) {
        console.error('[AdminUsers] Error creating user:', result.error);
        setErrorMessage(result.error);
        setShowErrorModal(true);
      } else {
        console.log('[AdminUsers] User created successfully');
        setSuccessMessage(`Admin user ${newCode} created successfully`);
        setShowSuccessModal(true);
        setShowAddModal(false);
        loadUsers();
      }
    } catch (error) {
      console.error('[AdminUsers] Error creating user:', error);
      setErrorMessage('Failed to create admin user');
      setShowErrorModal(true);
    } finally {
      setSubmitting(false);
    }
  };

  const getRoleBadgeColor = (role: string) => {
    const roleValue = role || '';
    if (roleValue === 'super_admin') return colors.error;
    if (roleValue === 'finance') return colors.success;
    if (roleValue === 'property') return colors.primary;
    return colors.textSecondary;
  };

  const getRoleLabel = (role: string) => {
    const roleValue = role || '';
    if (roleValue === 'super_admin') return 'Super Admin';
    if (roleValue === 'finance') return 'Finance';
    if (roleValue === 'property') return 'Property';
    if (roleValue === 'read_only') return 'Read Only';
    return 'Staff';
  };

  const formatDate = (dateString: string) => {
    const date = new Date(dateString);
    const day = date.getDate();
    const month = date.toLocaleString('default', { month: 'short' });
    const year = date.getFullYear();
    return `${day} ${month} ${year}`;
  };

  const activeUsersCount = users.filter(u => u.isActive).length;
  const inactiveUsersCount = users.filter(u => !u.isActive).length;

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <View>
          <Text style={styles.title}>Admin Users</Text>
          <Text style={styles.subtitle}>Manage admin accounts and permissions</Text>
        </View>
        <TouchableOpacity onPress={handleAddUser} style={styles.addButton}>
          <IconSymbol ios_icon_name="plus" android_material_icon_name="add" size={24} color="#FFFFFF" />
          <Text style={styles.addButtonText}>Add Admin</Text>
        </TouchableOpacity>
      </View>

      {loading ? (
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color={colors.primary} />
        </View>
      ) : (
        <ScrollView style={styles.content} showsVerticalScrollIndicator={false}>
          <View style={styles.statsRow}>
            <View style={styles.statBox}>
              <Text style={styles.statValue}>{users.length}</Text>
              <Text style={styles.statLabel}>Total Admins</Text>
            </View>
            <View style={styles.statBox}>
              <Text style={styles.statValue}>{activeUsersCount}</Text>
              <Text style={styles.statLabel}>Active</Text>
            </View>
            <View style={styles.statBox}>
              <Text style={styles.statValue}>{inactiveUsersCount}</Text>
              <Text style={styles.statLabel}>Inactive</Text>
            </View>
          </View>

          <View style={styles.usersList}>
            {users.map((user) => {
              const roleBadgeColor = getRoleBadgeColor(user.role);
              const roleLabel = getRoleLabel(user.role);
              const createdDate = formatDate(user.createdAt);
              const statusText = user.isActive ? 'Active' : 'Inactive';
              const statusColor = user.isActive ? colors.success : colors.textSecondary;

              return (
                <View key={user.id} style={styles.userCard}>
                  <View style={styles.userHeader}>
                    <View style={styles.userIcon}>
                      <IconSymbol ios_icon_name="person.circle" android_material_icon_name="account-circle" size={40} color={colors.primary} />
                    </View>
                    <View style={styles.userInfo}>
                      <Text style={styles.userName}>{user.name}</Text>
                      <Text style={styles.userCode}>{user.code}</Text>
                    </View>
                    <View style={[styles.roleBadge, { backgroundColor: `${roleBadgeColor}20` }]}>
                      <Text style={[styles.roleBadgeText, { color: roleBadgeColor }]}>{roleLabel}</Text>
                    </View>
                  </View>
                  
                  <View style={styles.userDetails}>
                    {user.email && (
                      <View style={styles.detailRow}>
                        <IconSymbol ios_icon_name="envelope" android_material_icon_name="email" size={16} color={colors.textSecondary} />
                        <Text style={styles.detailText}>{user.email}</Text>
                      </View>
                    )}
                    <View style={styles.detailRow}>
                      <IconSymbol ios_icon_name="calendar" android_material_icon_name="calendar-today" size={16} color={colors.textSecondary} />
                      <Text style={styles.detailText}>Created: {createdDate}</Text>
                    </View>
                    <View style={styles.detailRow}>
                      <IconSymbol ios_icon_name="circle.fill" android_material_icon_name="circle" size={12} color={statusColor} />
                      <Text style={[styles.detailText, { color: statusColor }]}>{statusText}</Text>
                    </View>
                  </View>
                </View>
              );
            })}
          </View>
        </ScrollView>
      )}

      {/* Add User Modal */}
      <Modal
        visible={showAddModal}
        animationType="slide"
        transparent={true}
        onRequestClose={() => setShowAddModal(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Add New Admin User</Text>
              <TouchableOpacity onPress={() => setShowAddModal(false)}>
                <IconSymbol ios_icon_name="xmark" android_material_icon_name="close" size={24} color={colors.text} />
              </TouchableOpacity>
            </View>

            <ScrollView style={styles.modalForm} showsVerticalScrollIndicator={false}>
              <Text style={styles.formLabel}>Admin Code *</Text>
              <TextInput
                style={styles.formInput}
                placeholder="e.g., Cron02"
                placeholderTextColor={colors.textSecondary}
                value={newCode}
                onChangeText={setNewCode}
                autoCapitalize="characters"
                editable={!submitting}
              />

              <Text style={styles.formLabel}>Password *</Text>
              <TextInput
                style={styles.formInput}
                placeholder="Minimum 8 characters"
                placeholderTextColor={colors.textSecondary}
                value={newPassword}
                onChangeText={setNewPassword}
                secureTextEntry
                editable={!submitting}
              />

              <Text style={styles.formLabel}>Full Name *</Text>
              <TextInput
                style={styles.formInput}
                placeholder="Enter full name"
                placeholderTextColor={colors.textSecondary}
                value={newName}
                onChangeText={setNewName}
                editable={!submitting}
              />

              <Text style={styles.formLabel}>Email (Optional)</Text>
              <TextInput
                style={styles.formInput}
                placeholder="admin@cronstruct.com"
                placeholderTextColor={colors.textSecondary}
                value={newEmail}
                onChangeText={setNewEmail}
                keyboardType="email-address"
                autoCapitalize="none"
                editable={!submitting}
              />

              <Text style={styles.formLabel}>Role *</Text>
              <View style={styles.roleSelector}>
                <TouchableOpacity
                  style={[styles.roleOption, newRole === 'staff' && styles.roleOptionSelected]}
                  onPress={() => setNewRole('staff')}
                  disabled={submitting}
                >
                  <Text style={[styles.roleOptionText, newRole === 'staff' && styles.roleOptionTextSelected]}>Staff</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[styles.roleOption, newRole === 'finance' && styles.roleOptionSelected]}
                  onPress={() => setNewRole('finance')}
                  disabled={submitting}
                >
                  <Text style={[styles.roleOptionText, newRole === 'finance' && styles.roleOptionTextSelected]}>Finance</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[styles.roleOption, newRole === 'property' && styles.roleOptionSelected]}
                  onPress={() => setNewRole('property')}
                  disabled={submitting}
                >
                  <Text style={[styles.roleOptionText, newRole === 'property' && styles.roleOptionTextSelected]}>Property</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[styles.roleOption, newRole === 'read_only' && styles.roleOptionSelected]}
                  onPress={() => setNewRole('read_only')}
                  disabled={submitting}
                >
                  <Text style={[styles.roleOptionText, newRole === 'read_only' && styles.roleOptionTextSelected]}>Read Only</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[styles.roleOption, newRole === 'super_admin' && styles.roleOptionSelected]}
                  onPress={() => setNewRole('super_admin')}
                  disabled={submitting}
                >
                  <Text style={[styles.roleOptionText, newRole === 'super_admin' && styles.roleOptionTextSelected]}>Super Admin</Text>
                </TouchableOpacity>
              </View>

              <TouchableOpacity
                style={[styles.submitButton, submitting && styles.submitButtonDisabled]}
                onPress={handleSubmitNewUser}
                disabled={submitting}
              >
                {submitting ? (
                  <ActivityIndicator color="#FFFFFF" />
                ) : (
                  <Text style={styles.submitButtonText}>Create Admin User</Text>
                )}
              </TouchableOpacity>
            </ScrollView>
          </View>
        </View>
      </Modal>

      {/* Error Modal */}
      <CustomModal
        visible={showErrorModal}
        title="Error"
        message={errorMessage}
        type="error"
        onClose={() => setShowErrorModal(false)}
      />

      {/* Success Modal */}
      <CustomModal
        visible={showSuccessModal}
        title="Success"
        message={successMessage}
        type="success"
        onClose={() => setShowSuccessModal(false)}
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
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: Platform.OS === 'web' ? 40 : 24,
    paddingVertical: 20,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  title: {
    fontSize: 28,
    fontWeight: 'bold',
    color: colors.text,
  },
  subtitle: {
    fontSize: 14,
    color: colors.textSecondary,
    marginTop: 4,
  },
  addButton: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.primary,
    paddingHorizontal: 20,
    paddingVertical: 12,
    borderRadius: 12,
    gap: 8,
  },
  addButtonText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '600',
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
  statsRow: {
    flexDirection: 'row',
    marginTop: 24,
    marginBottom: 24,
    gap: 16,
  },
  statBox: {
    flex: 1,
    backgroundColor: colors.card,
    borderRadius: 12,
    padding: 20,
    alignItems: 'center',
  },
  statValue: {
    fontSize: 32,
    fontWeight: 'bold',
    color: colors.text,
  },
  statLabel: {
    fontSize: 14,
    color: colors.textSecondary,
    marginTop: 4,
  },
  usersList: {
    paddingBottom: 24,
  },
  userCard: {
    backgroundColor: colors.card,
    borderRadius: 16,
    padding: 20,
    marginBottom: 16,
  },
  userHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 16,
  },
  userIcon: {
    marginRight: 12,
  },
  userInfo: {
    flex: 1,
  },
  userName: {
    fontSize: 18,
    fontWeight: '600',
    color: colors.text,
  },
  userCode: {
    fontSize: 14,
    color: colors.textSecondary,
    marginTop: 2,
  },
  roleBadge: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 8,
  },
  roleBadgeText: {
    fontSize: 12,
    fontWeight: '600',
  },
  userDetails: {
    gap: 8,
  },
  detailRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  detailText: {
    fontSize: 14,
    color: colors.textSecondary,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  modalContent: {
    backgroundColor: colors.background,
    borderRadius: 20,
    width: '100%',
    maxWidth: 500,
    maxHeight: '90%',
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 24,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  modalTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    color: colors.text,
  },
  modalForm: {
    padding: 24,
  },
  formLabel: {
    fontSize: 14,
    fontWeight: '600',
    color: colors.text,
    marginBottom: 8,
    marginTop: 16,
  },
  formInput: {
    backgroundColor: colors.card,
    borderRadius: 12,
    padding: 16,
    fontSize: 16,
    color: colors.text,
    borderWidth: 1,
    borderColor: colors.border,
  },
  roleSelector: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  roleOption: {
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.card,
  },
  roleOptionSelected: {
    backgroundColor: colors.primary,
    borderColor: colors.primary,
  },
  roleOptionText: {
    fontSize: 14,
    color: colors.text,
  },
  roleOptionTextSelected: {
    color: '#FFFFFF',
    fontWeight: '600',
  },
  submitButton: {
    backgroundColor: colors.primary,
    borderRadius: 12,
    padding: 16,
    alignItems: 'center',
    marginTop: 24,
  },
  submitButtonDisabled: {
    opacity: 0.6,
  },
  submitButtonText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '600',
  },
});
