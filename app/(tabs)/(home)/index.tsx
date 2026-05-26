
import React, { useEffect, useState } from "react";
import { StyleSheet, View, Text, ScrollView, TouchableOpacity, ActivityIndicator, RefreshControl } from "react-native";
import { useRouter, Redirect } from "expo-router";
import { useTenantAuth } from "@/contexts/TenantAuthContext";
import { colors } from "@/styles/commonStyles";
import { IconSymbol } from "@/components/IconSymbol";
import { SafeAreaView } from "react-native-safe-area-context";

interface RecentDocument {
  id: string;
  category: string;
  title: string;
  createdAt: string;
  signedUrl: string;
}

// Type definitions for API responses
export interface LeaseInfo {
  propertyAddress: string;
  startDate: string;
  endDate: string;
  monthlyRent: number;
  status: 'active' | 'expired' | 'terminated';
}

export interface InvoiceInfo {
  id: string;
  invoiceNumber: string;
  amount: number;
  dueDate: string;
  status: 'paid' | 'outstanding' | 'overdue';
}

export interface DashboardData {
  lease: LeaseInfo | null;
  outstandingBalance: number;
  nextDueDate: string | null;
  proofOfResidenceStatus: 'pending' | 'approved' | 'rejected';
  recentInvoices: InvoiceInfo[];
}

export default function HomeScreen() {
  const router = useRouter();
  const { tenant, token, isLoading: authLoading } = useTenantAuth();
  
  const [dashboardData, setDashboardData] = useState<DashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [recentDocs, setRecentDocs] = useState<RecentDocument[]>([]);

  useEffect(() => {
    if (!authLoading && tenant && token) {
      console.log('Dashboard mounted, loading data for tenant:', tenant.name);
      loadDashboardData();
      loadRecentDocuments();
    }
  }, [authLoading, tenant, token]);

  const loadDashboardData = async () => {
    console.log('[TenantDashboard] Loading dashboard data');
    setLoading(true);
    
    try {
      if (!token) {
        console.error('[TenantDashboard] No token available for dashboard request');
        setLoading(false);
        setRefreshing(false);
        return;
      }

      const { api } = await import('@/utils/errorLogger');
      const result = await api.get<DashboardData>('/api/tenant/dashboard');
      
      if (result.error) {
        console.error('[TenantDashboard] Failed to load dashboard data:', result.error);
        // If unauthorized, the context will handle logout
        if (result.status === 401 || result.status === 403) {
          console.log('[TenantDashboard] Unauthorized - session may have expired');
        }
      } else if (result.data) {
        setDashboardData(result.data);
        console.log('[TenantDashboard] Dashboard data loaded successfully');
      }
    } catch (error) {
      console.error('[TenantDashboard] Error loading dashboard data:', error);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  const loadRecentDocuments = async () => {
    console.log('[TenantHome] Loading recent documents');
    try {
      const { api } = await import('@/utils/errorLogger');
      const result = await api.get<RecentDocument[]>('/api/tenant/documents?limit=3');
      if (!result.error && result.data) {
        setRecentDocs(result.data.slice(0, 3));
        console.log('[TenantHome] Loaded', result.data.length, 'recent documents');
      }
    } catch (err) {
      console.error('[TenantHome] Error loading recent documents:', err);
    }
  };

  const onRefresh = () => {
    console.log('User pulled to refresh');
    setRefreshing(true);
    loadDashboardData();
    loadRecentDocuments();
  };

  const formatCurrency = (amount: number): string => {
    return `R ${amount.toLocaleString('en-ZA', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  };

  const formatDate = (dateString: string): string => {
    const date = new Date(dateString);
    return date.toLocaleDateString('en-ZA', { year: 'numeric', month: 'long', day: 'numeric' });
  };

  const getStatusColor = (status: string): string => {
    switch (status) {
      case 'active':
      case 'approved':
      case 'paid':
        return colors.success;
      case 'outstanding':
        return colors.warning;
      case 'overdue':
      case 'rejected':
        return colors.error;
      default:
        return colors.textSecondary;
    }
  };

  const getStatusIcon = (status: string): string => {
    switch (status) {
      case 'active':
      case 'approved':
      case 'paid':
        return 'check-circle';
      case 'outstanding':
        return 'schedule';
      case 'overdue':
      case 'rejected':
        return 'error';
      default:
        return 'info';
    }
  };

  // Redirect to login if not authenticated
  if (!authLoading && !tenant) {
    console.log('User not authenticated, redirecting to login');
    return <Redirect href="/login" />;
  }

  if (authLoading || loading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color={colors.primary} />
        <Text style={styles.loadingText}>Loading dashboard...</Text>
      </View>
    );
  }

  const tenantName = tenant?.name || '';
  const propertyUnit = tenant?.propertyUnit || '';
  const leaseStatus = dashboardData?.lease?.status || '';
  const leaseAddress = dashboardData?.lease?.propertyAddress || '';
  const monthlyRent = dashboardData?.lease?.monthlyRent || 0;
  const outstandingBalance = dashboardData?.outstandingBalance || 0;
  const nextDueDate = dashboardData?.nextDueDate ? formatDate(dashboardData.nextDueDate) : 'No upcoming payments';
  const proofStatus = dashboardData?.proofOfResidenceStatus || 'pending';
  const formattedRent = formatCurrency(monthlyRent);
  const formattedBalance = formatCurrency(outstandingBalance);
  const statusColor = getStatusColor(leaseStatus);
  const proofStatusColor = getStatusColor(proofStatus);
  const proofStatusIcon = getStatusIcon(proofStatus);

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      <ScrollView
        style={styles.container}
        contentContainerStyle={styles.scrollContent}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.primary} />
        }
      >
        {/* Header */}
        <View style={styles.header}>
          <View>
            <Text style={styles.greeting}>Welcome back,</Text>
            <Text style={styles.tenantName}>{tenantName}</Text>
            {propertyUnit ? <Text style={styles.propertyUnit}>{propertyUnit}</Text> : null}
          </View>
          <TouchableOpacity
            style={styles.notificationButton}
            onPress={() => console.log('Notifications tapped')}
          >
            <IconSymbol
              ios_icon_name="bell"
              android_material_icon_name="notifications"
              size={24}
              color={colors.text}
            />
          </TouchableOpacity>
        </View>

        {/* Lease Status Card */}
        <View style={styles.card}>
          <View style={styles.cardHeader}>
            <IconSymbol
              ios_icon_name="doc.text"
              android_material_icon_name="description"
              size={24}
              color={colors.primary}
            />
            <Text style={styles.cardTitle}>Lease Agreement</Text>
          </View>
          <View style={styles.statusBadge}>
            <View style={[styles.statusDot, { backgroundColor: statusColor }]} />
            <Text style={[styles.statusText, { color: statusColor }]}>{leaseStatus}</Text>
          </View>
          <Text style={styles.cardAddress}>{leaseAddress}</Text>
          <View style={styles.cardRow}>
            <Text style={styles.cardLabel}>Monthly Rent</Text>
            <Text style={styles.cardValue}>{formattedRent}</Text>
          </View>
        </View>

        {/* Outstanding Balance Card */}
        <View style={[styles.card, styles.balanceCard]}>
          <View style={styles.cardHeader}>
            <IconSymbol
              ios_icon_name="creditcard"
              android_material_icon_name="payment"
              size={24}
              color="#FFFFFF"
            />
            <Text style={styles.balanceCardTitle}>Outstanding Balance</Text>
          </View>
          <Text style={styles.balanceAmount}>{formattedBalance}</Text>
          <Text style={styles.balanceDueDate}>Next due: {nextDueDate}</Text>
          <TouchableOpacity
            style={styles.payButton}
            onPress={() => console.log('Pay Now tapped')}
          >
            <Text style={styles.payButtonText}>Pay Now</Text>
          </TouchableOpacity>
        </View>

        {/* Proof of Residence Status */}
        <View style={styles.card}>
          <View style={styles.cardHeader}>
            <IconSymbol
              ios_icon_name="doc.badge.checkmark"
              android_material_icon_name="verified"
              size={24}
              color={colors.primary}
            />
            <Text style={styles.cardTitle}>Proof of Residence</Text>
          </View>
          <View style={styles.proofStatusContainer}>
            <IconSymbol
              ios_icon_name="checkmark.circle"
              android_material_icon_name={proofStatusIcon}
              size={20}
              color={proofStatusColor}
            />
            <Text style={[styles.proofStatusText, { color: proofStatusColor }]}>{proofStatus}</Text>
          </View>
        </View>

        {/* Recent Invoices */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Recent Invoices</Text>
          {dashboardData?.recentInvoices.map((invoice) => {
            const invoiceAmount = formatCurrency(invoice.amount);
            const invoiceDueDate = formatDate(invoice.dueDate);
            const invoiceStatusColor = getStatusColor(invoice.status);
            
            return (
              <TouchableOpacity
                key={invoice.id}
                style={styles.invoiceCard}
                onPress={() => console.log('Invoice tapped:', invoice.id)}
              >
                <View style={styles.invoiceLeft}>
                  <Text style={styles.invoiceNumber}>{invoice.invoiceNumber}</Text>
                  <Text style={styles.invoiceDate}>{invoiceDueDate}</Text>
                </View>
                <View style={styles.invoiceRight}>
                  <Text style={styles.invoiceAmount}>{invoiceAmount}</Text>
                  <View style={[styles.invoiceStatusBadge, { backgroundColor: invoiceStatusColor + '20' }]}>
                    <Text style={[styles.invoiceStatusText, { color: invoiceStatusColor }]}>
                      {invoice.status}
                    </Text>
                  </View>
                </View>
              </TouchableOpacity>
            );
          })}
        </View>

        {/* Recent Documents */}
        {recentDocs.length > 0 && (
          <View style={styles.section}>
            <View style={styles.sectionHeaderRow}>
              <Text style={styles.sectionTitle}>Recent Documents</Text>
              <TouchableOpacity onPress={() => {
                console.log('[TenantHome] View all documents tapped');
                router.push('/(tabs)/documents');
              }}>
                <Text style={styles.sectionLink}>View all</Text>
              </TouchableOpacity>
            </View>
            {recentDocs.map(doc => {
              const docCategoryLabel = doc.category === 'lease_agreement' ? 'Lease'
                : doc.category === 'invoice' ? 'Invoice'
                : doc.category === 'proof_of_residence' ? 'Proof'
                : 'Other';
              const docDate = new Date(doc.createdAt).toLocaleDateString('en-ZA', { day: 'numeric', month: 'short', year: 'numeric' });
              return (
                <TouchableOpacity
                  key={doc.id}
                  style={styles.recentDocCard}
                  onPress={() => {
                    console.log('[TenantHome] Recent document tapped:', doc.id);
                    router.push('/(tabs)/documents');
                  }}
                >
                  <View style={styles.recentDocIcon}>
                    <IconSymbol ios_icon_name="doc.text" android_material_icon_name="description" size={20} color={colors.primary} />
                  </View>
                  <View style={styles.recentDocInfo}>
                    <Text style={styles.recentDocTitle} numberOfLines={1}>{doc.title}</Text>
                    <Text style={styles.recentDocDate}>{docDate}</Text>
                  </View>
                  <View style={styles.recentDocBadge}>
                    <Text style={styles.recentDocBadgeText}>{docCategoryLabel}</Text>
                  </View>
                </TouchableOpacity>
              );
            })}
          </View>
        )}

        {/* Quick Actions */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Quick Actions</Text>
          <View style={styles.actionsGrid}>
            <TouchableOpacity
              style={styles.actionButton}
              onPress={() => console.log('View Lease tapped')}
            >
              <IconSymbol
                ios_icon_name="doc.text"
                android_material_icon_name="description"
                size={32}
                color={colors.primary}
              />
              <Text style={styles.actionButtonText}>View Lease</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={styles.actionButton}
              onPress={() => console.log('Invoices tapped')}
            >
              <IconSymbol
                ios_icon_name="list.bullet.rectangle"
                android_material_icon_name="receipt"
                size={32}
                color={colors.primary}
              />
              <Text style={styles.actionButtonText}>Invoices</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={styles.actionButton}
              onPress={() => console.log('Payments tapped')}
            >
              <IconSymbol
                ios_icon_name="creditcard"
                android_material_icon_name="payment"
                size={32}
                color={colors.primary}
              />
              <Text style={styles.actionButtonText}>Payments</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={styles.actionButton}
              onPress={() => console.log('Upload Document tapped')}
            >
              <IconSymbol
                ios_icon_name="arrow.up.doc"
                android_material_icon_name="upload"
                size={32}
                color={colors.primary}
              />
              <Text style={styles.actionButtonText}>Upload</Text>
            </TouchableOpacity>
          </View>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: colors.background,
  },
  container: {
    flex: 1,
  },
  scrollContent: {
    paddingHorizontal: 20,
    paddingBottom: 100,
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: colors.background,
  },
  loadingText: {
    marginTop: 16,
    fontSize: 16,
    color: colors.textSecondary,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    paddingTop: 20,
    paddingBottom: 24,
  },
  greeting: {
    fontSize: 16,
    color: colors.textSecondary,
  },
  tenantName: {
    fontSize: 28,
    fontWeight: 'bold',
    color: colors.text,
    marginTop: 4,
  },
  propertyUnit: {
    fontSize: 14,
    color: colors.textSecondary,
    marginTop: 2,
  },
  notificationButton: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: colors.backgroundAlt,
    alignItems: 'center',
    justifyContent: 'center',
  },
  card: {
    backgroundColor: colors.card,
    borderRadius: 16,
    padding: 20,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: colors.border,
  },
  cardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 12,
  },
  cardTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: colors.text,
    marginLeft: 8,
  },
  statusBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 12,
  },
  statusDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    marginRight: 6,
  },
  statusText: {
    fontSize: 14,
    fontWeight: '600',
    textTransform: 'capitalize',
  },
  cardAddress: {
    fontSize: 14,
    color: colors.textSecondary,
    marginBottom: 16,
  },
  cardRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  cardLabel: {
    fontSize: 14,
    color: colors.textSecondary,
  },
  cardValue: {
    fontSize: 18,
    fontWeight: '700',
    color: colors.text,
  },
  balanceCard: {
    backgroundColor: colors.primary,
    borderWidth: 0,
  },
  balanceCardTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: '#FFFFFF',
    marginLeft: 8,
  },
  balanceAmount: {
    fontSize: 36,
    fontWeight: 'bold',
    color: '#FFFFFF',
    marginTop: 8,
  },
  balanceDueDate: {
    fontSize: 14,
    color: '#FFFFFF',
    opacity: 0.8,
    marginTop: 4,
  },
  payButton: {
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    paddingVertical: 12,
    alignItems: 'center',
    marginTop: 16,
  },
  payButtonText: {
    color: colors.primary,
    fontSize: 16,
    fontWeight: '600',
  },
  proofStatusContainer: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  proofStatusText: {
    fontSize: 16,
    fontWeight: '600',
    marginLeft: 8,
    textTransform: 'capitalize',
  },
  section: {
    marginTop: 8,
    marginBottom: 16,
  },
  sectionTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    color: colors.text,
    marginBottom: 12,
  },
  invoiceCard: {
    backgroundColor: colors.card,
    borderRadius: 12,
    padding: 16,
    marginBottom: 12,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: colors.border,
  },
  invoiceLeft: {
    flex: 1,
  },
  invoiceNumber: {
    fontSize: 16,
    fontWeight: '600',
    color: colors.text,
    marginBottom: 4,
  },
  invoiceDate: {
    fontSize: 14,
    color: colors.textSecondary,
  },
  invoiceRight: {
    alignItems: 'flex-end',
  },
  invoiceAmount: {
    fontSize: 18,
    fontWeight: '700',
    color: colors.text,
    marginBottom: 6,
  },
  invoiceStatusBadge: {
    paddingHorizontal: 12,
    paddingVertical: 4,
    borderRadius: 12,
  },
  invoiceStatusText: {
    fontSize: 12,
    fontWeight: '600',
    textTransform: 'capitalize',
  },
  actionsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    marginHorizontal: -6,
  },
  actionButton: {
    width: '48%',
    backgroundColor: colors.card,
    borderRadius: 12,
    padding: 20,
    alignItems: 'center',
    marginHorizontal: '1%',
    marginBottom: 12,
    borderWidth: 1,
    borderColor: colors.border,
  },
  actionButtonText: {
    fontSize: 14,
    fontWeight: '600',
    color: colors.text,
    marginTop: 8,
    textAlign: 'center',
  },
  sectionHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  sectionLink: {
    fontSize: 14,
    fontWeight: '600',
    color: colors.primary,
  },
  recentDocCard: {
    backgroundColor: colors.card,
    borderRadius: 12,
    padding: 14,
    marginBottom: 8,
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: colors.border,
  },
  recentDocIcon: {
    width: 40,
    height: 40,
    borderRadius: 10,
    backgroundColor: `${colors.primary}20`,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },
  recentDocInfo: {
    flex: 1,
  },
  recentDocTitle: {
    fontSize: 15,
    fontWeight: '600',
    color: colors.text,
    marginBottom: 2,
  },
  recentDocDate: {
    fontSize: 13,
    color: colors.textSecondary,
  },
  recentDocBadge: {
    backgroundColor: `${colors.primary}20`,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
    marginLeft: 8,
  },
  recentDocBadgeText: {
    fontSize: 11,
    fontWeight: '600',
    color: colors.primary,
  },
});
