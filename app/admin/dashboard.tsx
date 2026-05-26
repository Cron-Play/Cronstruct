
import React, { useEffect, useState } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, ActivityIndicator, Platform } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { useAdminAuth } from '@/contexts/AdminAuthContext';
import { colors } from '@/styles/commonStyles';
import { IconSymbol } from '@/components/IconSymbol';

interface DashboardStats {
  totalProperties: number;
  totalUnits: number;
  occupiedUnits: number;
  totalTenants: number;
  activeTenants: number;
  outstandingInvoices: number;
  totalOutstanding: number;
  recentPayments: number;
  pendingDocuments: number;
}

export default function AdminDashboardScreen() {
  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [loading, setLoading] = useState(true);
  const { admin, logout, token } = useAdminAuth();
  const router = useRouter();

  useEffect(() => {
    loadDashboardStats();
  }, []);

  const loadDashboardStats = async () => {
    console.log('[AdminDashboard] Loading dashboard stats');
    setLoading(true);
    
    try {
      const { authenticatedApi } = await import('@/utils/errorLogger');

      // Fetch dashboard stats from multiple endpoints (Bearer token authentication)
      const [propertiesResult, tenantsResult, invoicesResult, paymentsResult, documentsResult] = await Promise.all([
        authenticatedApi.get<any[]>('/api/admin/properties'),
        authenticatedApi.get<any[]>('/api/admin/tenants'),
        authenticatedApi.get<any[]>('/api/admin/invoices'),
        authenticatedApi.get<any[]>('/api/admin/payments'),
        authenticatedApi.get<any[]>('/api/admin/proof-of-residence'),
      ]);

      // Calculate stats from the responses
      const properties = propertiesResult.data || [];
      const tenants = tenantsResult.data || [];
      const invoices = invoicesResult.data || [];
      const payments = paymentsResult.data || [];
      const documents = documentsResult.data || [];

      const totalUnits = properties.reduce((sum: number, p: any) => sum + (p.totalUnits || 0), 0);
      const occupiedUnits = properties.reduce((sum: number, p: any) => sum + (p.occupiedUnits || 0), 0);
      const activeTenants = tenants.filter((t: any) => t.status === 'active').length;
      const outstandingInvoices = invoices.filter((i: any) => i.status !== 'paid').length;
      const totalOutstanding = invoices
        .filter((i: any) => i.status !== 'paid')
        .reduce((sum: number, i: any) => sum + (i.amount || 0), 0);
      
      // Count payments from last 30 days
      const thirtyDaysAgo = new Date();
      thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);
      const recentPayments = payments.filter((p: any) => {
        const paymentDate = new Date(p.createdAt);
        return paymentDate >= thirtyDaysAgo;
      }).length;

      const pendingDocuments = documents.filter((d: any) => d.status === 'pending').length;

      setStats({
        totalProperties: properties.length,
        totalUnits,
        occupiedUnits,
        totalTenants: tenants.length,
        activeTenants,
        outstandingInvoices,
        totalOutstanding,
        recentPayments,
        pendingDocuments,
      });
    } catch (error) {
      console.error('[AdminDashboard] Error loading stats:', error);
      // Set empty stats on error
      setStats({
        totalProperties: 0,
        totalUnits: 0,
        occupiedUnits: 0,
        totalTenants: 0,
        activeTenants: 0,
        outstandingInvoices: 0,
        totalOutstanding: 0,
        recentPayments: 0,
        pendingDocuments: 0,
      });
    } finally {
      setLoading(false);
    }
  };

  const handleLogout = async () => {
    console.log('[AdminDashboard] Logout initiated');
    await logout();
    router.replace('/admin/login');
  };

  const occupancyRate = stats && stats.totalUnits > 0 
    ? ((stats.occupiedUnits / stats.totalUnits) * 100).toFixed(1)
    : '0.0';

  const adminName = admin?.name || 'Admin';

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <View>
          <Text style={styles.greeting}>Welcome back</Text>
          <Text style={styles.adminName}>{adminName}</Text>
        </View>
        <TouchableOpacity onPress={handleLogout} style={styles.logoutButton}>
          <IconSymbol ios_icon_name="rectangle.portrait.and.arrow.right" android_material_icon_name="logout" size={24} color={colors.text} />
        </TouchableOpacity>
      </View>

      {loading ? (
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color={colors.primary} />
        </View>
      ) : (
        <ScrollView style={styles.content} showsVerticalScrollIndicator={false}>
          <View style={styles.statsGrid}>
            <View style={styles.statCard}>
              <IconSymbol ios_icon_name="building.2" android_material_icon_name="apartment" size={32} color={colors.primary} />
              <Text style={styles.statValue}>{stats?.totalProperties || 0}</Text>
              <Text style={styles.statLabel}>Properties</Text>
            </View>

            <View style={styles.statCard}>
              <IconSymbol ios_icon_name="door.left.hand.open" android_material_icon_name="meeting-room" size={32} color={colors.primary} />
              <Text style={styles.statValue}>{stats?.totalUnits || 0}</Text>
              <Text style={styles.statLabel}>Total Units</Text>
            </View>

            <View style={styles.statCard}>
              <IconSymbol ios_icon_name="person.2" android_material_icon_name="people" size={32} color={colors.primary} />
              <Text style={styles.statValue}>{stats?.activeTenants || 0}</Text>
              <Text style={styles.statLabel}>Active Tenants</Text>
            </View>

            <View style={styles.statCard}>
              <IconSymbol ios_icon_name="chart.bar" android_material_icon_name="show-chart" size={32} color={colors.primary} />
              <Text style={styles.statValue}>{occupancyRate}%</Text>
              <Text style={styles.statLabel}>Occupancy</Text>
            </View>
          </View>

          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Quick Actions</Text>
            <View style={styles.actionsGrid}>
              <TouchableOpacity style={styles.actionCard} onPress={() => router.push('/admin/properties')}>
                <IconSymbol ios_icon_name="building.2" android_material_icon_name="apartment" size={28} color={colors.primary} />
                <Text style={styles.actionLabel}>Properties</Text>
              </TouchableOpacity>

              <TouchableOpacity style={styles.actionCard} onPress={() => router.push('/admin/tenants')}>
                <IconSymbol ios_icon_name="person.2" android_material_icon_name="people" size={28} color={colors.primary} />
                <Text style={styles.actionLabel}>Tenants</Text>
              </TouchableOpacity>

              <TouchableOpacity style={styles.actionCard} onPress={() => router.push('/admin/leases')}>
                <IconSymbol ios_icon_name="doc.text" android_material_icon_name="description" size={28} color={colors.primary} />
                <Text style={styles.actionLabel}>Leases</Text>
              </TouchableOpacity>

              <TouchableOpacity style={styles.actionCard} onPress={() => router.push('/admin/invoices')}>
                <IconSymbol ios_icon_name="dollarsign.circle" android_material_icon_name="receipt" size={28} color={colors.primary} />
                <Text style={styles.actionLabel}>Invoices</Text>
              </TouchableOpacity>

              <TouchableOpacity style={styles.actionCard} onPress={() => router.push('/admin/payments')}>
                <IconSymbol ios_icon_name="creditcard" android_material_icon_name="payment" size={28} color={colors.primary} />
                <Text style={styles.actionLabel}>Payments</Text>
              </TouchableOpacity>

              <TouchableOpacity style={styles.actionCard} onPress={() => router.push('/admin/documents')}>
                <IconSymbol ios_icon_name="folder" android_material_icon_name="folder" size={28} color={colors.primary} />
                <Text style={styles.actionLabel}>Documents</Text>
              </TouchableOpacity>

              <TouchableOpacity style={styles.actionCard} onPress={() => {
                console.log('[AdminDashboard] Manage Documents tile pressed');
                router.push('/admin/documents/manage');
              }}>
                <IconSymbol ios_icon_name="arrow.up.doc" android_material_icon_name="upload-file" size={28} color={colors.primary} />
                <Text style={styles.actionLabel}>Manage Documents</Text>
              </TouchableOpacity>

              <TouchableOpacity style={styles.actionCard} onPress={() => router.push('/admin/reports')}>
                <IconSymbol ios_icon_name="chart.bar.doc.horizontal" android_material_icon_name="assessment" size={28} color={colors.primary} />
                <Text style={styles.actionLabel}>Reports</Text>
              </TouchableOpacity>

              {admin?.role === 'super_admin' && (
                <TouchableOpacity style={styles.actionCard} onPress={() => router.push('/admin/users')}>
                  <IconSymbol ios_icon_name="person.3" android_material_icon_name="group" size={28} color={colors.primary} />
                  <Text style={styles.actionLabel}>Admin Users</Text>
                </TouchableOpacity>
              )}
            </View>
          </View>

          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Financial Overview</Text>
            <View style={styles.financialCard}>
              <View style={styles.financialRow}>
                <Text style={styles.financialLabel}>Outstanding Invoices</Text>
                <Text style={styles.financialValue}>{stats?.outstandingInvoices || 0}</Text>
              </View>
              <View style={styles.financialRow}>
                <Text style={styles.financialLabel}>Total Outstanding</Text>
                <Text style={styles.financialValueAmount}>R {(stats?.totalOutstanding || 0).toFixed(2)}</Text>
              </View>
              <View style={styles.financialRow}>
                <Text style={styles.financialLabel}>Recent Payments (30d)</Text>
                <Text style={styles.financialValue}>{stats?.recentPayments || 0}</Text>
              </View>
            </View>
          </View>

          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Pending Actions</Text>
            <View style={styles.pendingCard}>
              <View style={styles.pendingRow}>
                <IconSymbol ios_icon_name="doc.badge.clock" android_material_icon_name="pending-actions" size={24} color={colors.warning} />
                <Text style={styles.pendingLabel}>Pending Documents</Text>
                <Text style={styles.pendingValue}>{stats?.pendingDocuments || 0}</Text>
              </View>
            </View>
          </View>
        </ScrollView>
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
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: Platform.OS === 'web' ? 40 : 24,
    paddingVertical: 20,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  greeting: {
    fontSize: 14,
    color: colors.textSecondary,
  },
  adminName: {
    fontSize: 24,
    fontWeight: 'bold',
    color: colors.text,
  },
  logoutButton: {
    padding: 8,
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
  statsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    marginTop: 24,
    marginHorizontal: -8,
  },
  statCard: {
    backgroundColor: colors.card,
    borderRadius: 16,
    padding: 20,
    margin: 8,
    width: Platform.OS === 'web' ? 'calc(25% - 16px)' : '47%',
    minWidth: 150,
    alignItems: 'center',
  },
  statValue: {
    fontSize: 32,
    fontWeight: 'bold',
    color: colors.text,
    marginTop: 12,
  },
  statLabel: {
    fontSize: 14,
    color: colors.textSecondary,
    marginTop: 4,
  },
  section: {
    marginTop: 32,
    marginBottom: 16,
  },
  sectionTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    color: colors.text,
    marginBottom: 16,
  },
  actionsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    marginHorizontal: -8,
  },
  actionCard: {
    backgroundColor: colors.card,
    borderRadius: 12,
    padding: 20,
    margin: 8,
    width: Platform.OS === 'web' ? 'calc(25% - 16px)' : '30%',
    minWidth: 100,
    alignItems: 'center',
  },
  actionLabel: {
    fontSize: 14,
    color: colors.text,
    marginTop: 8,
    textAlign: 'center',
  },
  financialCard: {
    backgroundColor: colors.card,
    borderRadius: 16,
    padding: 20,
  },
  financialRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  financialLabel: {
    fontSize: 16,
    color: colors.text,
  },
  financialValue: {
    fontSize: 18,
    fontWeight: '600',
    color: colors.text,
  },
  financialValueAmount: {
    fontSize: 18,
    fontWeight: '600',
    color: colors.primary,
  },
  pendingCard: {
    backgroundColor: colors.card,
    borderRadius: 16,
    padding: 20,
  },
  pendingRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  pendingLabel: {
    fontSize: 16,
    color: colors.text,
    marginLeft: 12,
    flex: 1,
  },
  pendingValue: {
    fontSize: 18,
    fontWeight: '600',
    color: colors.warning,
  },
});
