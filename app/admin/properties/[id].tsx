
import React, { useEffect, useState } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, Platform, ScrollView, ActivityIndicator, TextInput } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter, useLocalSearchParams } from 'expo-router';
import { useAdminAuth } from '@/contexts/AdminAuthContext';
import { colors } from '@/styles/commonStyles';
import { IconSymbol } from '@/components/IconSymbol';
import { CustomModal } from '@/components/LoadingButton';

interface Property {
  id: string;
  name: string;
  address: string;
  city: string;
  postalCode?: string;
  totalUnits: number;
  occupiedUnits: number;
  vacantUnits: number;
}

interface Unit {
  id: string;
  unitNumber: string;
  status: string;
  tenantName?: string;
  monthlyRent?: number;
}

export default function PropertyDetailScreen() {
  const router = useRouter();
  const { id } = useLocalSearchParams();
  const { token } = useAdminAuth();
  
  const [property, setProperty] = useState<Property | null>(null);
  const [units, setUnits] = useState<Unit[]>([]);
  const [loading, setLoading] = useState(true);
  const [showAddUnitModal, setShowAddUnitModal] = useState(false);
  const [newUnit, setNewUnit] = useState({
    unitNumber: '',
    monthlyRent: '',
  });
  const [modalVisible, setModalVisible] = useState(false);
  const [modalTitle, setModalTitle] = useState('');
  const [modalMessage, setModalMessage] = useState('');
  const [modalType, setModalType] = useState<'error' | 'success'>('error');

  useEffect(() => {
    loadPropertyDetails();
  }, [id]);

  const loadPropertyDetails = async () => {
    console.log('[PropertyDetail] Loading property:', id);
    setLoading(true);
    
    try {
      const { authenticatedApi } = await import('@/utils/errorLogger');
      
      if (!token) {
        console.error('[PropertyDetail] No auth token available');
        setLoading(false);
        return;
      }

      const [propertyResult, unitsResult] = await Promise.all([
        authenticatedApi.get<Property>(`/api/admin/properties/${id}`, token),
        authenticatedApi.get<Unit[]>(`/api/admin/properties/${id}/units`, token),
      ]);

      if (propertyResult.error) {
        console.error('[PropertyDetail] Error loading property:', propertyResult.error);
        setModalTitle('Error');
        setModalMessage('Failed to load property: ' + propertyResult.error);
        setModalType('error');
        setModalVisible(true);
      } else {
        setProperty(propertyResult.data || null);
      }

      if (unitsResult.error) {
        console.error('[PropertyDetail] Error loading units:', unitsResult.error);
      } else {
        setUnits(unitsResult.data || []);
      }
    } catch (error) {
      console.error('[PropertyDetail] Exception loading property:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleAddUnit = async () => {
    if (!newUnit.unitNumber || !newUnit.monthlyRent) {
      setModalTitle('Validation Error');
      setModalMessage('Please fill in all required fields');
      setModalType('error');
      setModalVisible(true);
      return;
    }

    try {
      const { authenticatedApi } = await import('@/utils/errorLogger');
      
      if (!token) {
        console.error('[PropertyDetail] No auth token available');
        return;
      }

      const result = await authenticatedApi.post<Unit>(
        '/api/admin/units',
        token,
        {
          propertyId: id,
          unitNumber: newUnit.unitNumber,
          monthlyRent: parseFloat(newUnit.monthlyRent),
          status: 'vacant',
        }
      );

      if (result.error) {
        console.error('[PropertyDetail] Error adding unit:', result.error);
        setModalTitle('Error');
        setModalMessage('Failed to add unit: ' + result.error);
        setModalType('error');
        setModalVisible(true);
      } else {
        console.log('[PropertyDetail] Unit added successfully');
        setShowAddUnitModal(false);
        setNewUnit({ unitNumber: '', monthlyRent: '' });
        loadPropertyDetails();
      }
    } catch (error) {
      console.error('[PropertyDetail] Exception adding unit:', error);
      setModalTitle('Error');
      setModalMessage('An unexpected error occurred');
      setModalType('error');
      setModalVisible(true);
    }
  };

  const getStatusColor = (status: string) => {
    const statusLower = status.toLowerCase();
    if (statusLower === 'vacant') return colors.success;
    if (statusLower === 'occupied') return colors.primary;
    if (statusLower === 'maintenance') return colors.warning;
    return colors.textSecondary;
  };

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()} style={styles.backButton}>
          <IconSymbol ios_icon_name="chevron.left" android_material_icon_name="arrow-back" size={24} color={colors.text} />
        </TouchableOpacity>
        <Text style={styles.title}>Property Details</Text>
        <TouchableOpacity onPress={() => setShowAddUnitModal(true)} style={styles.addButton}>
          <IconSymbol ios_icon_name="plus" android_material_icon_name="add" size={24} color="#FFFFFF" />
        </TouchableOpacity>
      </View>

      {loading ? (
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color={colors.primary} />
        </View>
      ) : property ? (
        <ScrollView style={styles.content} showsVerticalScrollIndicator={false}>
          <View style={styles.propertyCard}>
            <Text style={styles.propertyName}>{property.name}</Text>
            <Text style={styles.propertyAddress}>{property.address}</Text>
            <Text style={styles.propertyCity}>{property.city} {property.postalCode}</Text>
            
            <View style={styles.statsRow}>
              <View style={styles.statItem}>
                <Text style={styles.statValue}>{property.totalUnits}</Text>
                <Text style={styles.statLabel}>Total Units</Text>
              </View>
              <View style={styles.statItem}>
                <Text style={styles.statValue}>{property.occupiedUnits}</Text>
                <Text style={styles.statLabel}>Occupied</Text>
              </View>
              <View style={styles.statItem}>
                <Text style={styles.statValue}>{property.vacantUnits}</Text>
                <Text style={styles.statLabel}>Vacant</Text>
              </View>
            </View>
          </View>

          <Text style={styles.sectionTitle}>Units</Text>
          
          {units.length === 0 ? (
            <View style={styles.emptyState}>
              <IconSymbol ios_icon_name="door.left.hand.open" android_material_icon_name="meeting-room" size={48} color={colors.textSecondary} />
              <Text style={styles.emptyText}>No units yet</Text>
              <Text style={styles.emptySubtext}>Add units to this property</Text>
            </View>
          ) : (
            units.map((unit, index) => (
              <View key={index} style={styles.unitCard}>
                <View style={styles.unitHeader}>
                  <Text style={styles.unitNumber}>Unit {unit.unitNumber}</Text>
                  <View style={[styles.statusBadge, { backgroundColor: `${getStatusColor(unit.status)}20` }]}>
                    <Text style={[styles.statusText, { color: getStatusColor(unit.status) }]}>
                      {unit.status.charAt(0).toUpperCase() + unit.status.slice(1)}
                    </Text>
                  </View>
                </View>
                {unit.tenantName && (
                  <Text style={styles.unitTenant}>Tenant: {unit.tenantName}</Text>
                )}
                {unit.monthlyRent && (
                  <Text style={styles.unitRent}>R {unit.monthlyRent.toFixed(2)}/month</Text>
                )}
              </View>
            ))
          )}
        </ScrollView>
      ) : (
        <View style={styles.errorContainer}>
          <Text style={styles.errorText}>Property not found</Text>
        </View>
      )}

      {showAddUnitModal && (
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <Text style={styles.modalTitle}>Add New Unit</Text>
            
            <TextInput
              style={styles.input}
              placeholder="Unit Number *"
              placeholderTextColor={colors.textSecondary}
              value={newUnit.unitNumber}
              onChangeText={(text) => setNewUnit({ ...newUnit, unitNumber: text })}
            />
            
            <TextInput
              style={styles.input}
              placeholder="Monthly Rent *"
              placeholderTextColor={colors.textSecondary}
              value={newUnit.monthlyRent}
              onChangeText={(text) => setNewUnit({ ...newUnit, monthlyRent: text })}
              keyboardType="decimal-pad"
            />
            
            <View style={styles.modalButtons}>
              <TouchableOpacity
                style={styles.modalButtonCancel}
                onPress={() => {
                  setShowAddUnitModal(false);
                  setNewUnit({ unitNumber: '', monthlyRent: '' });
                }}
              >
                <Text style={styles.modalButtonTextCancel}>Cancel</Text>
              </TouchableOpacity>
              
              <TouchableOpacity
                style={styles.modalButtonConfirm}
                onPress={handleAddUnit}
              >
                <Text style={styles.modalButtonTextConfirm}>Add Unit</Text>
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
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  errorContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  errorText: {
    fontSize: 18,
    color: colors.error,
  },
  content: {
    flex: 1,
    paddingHorizontal: Platform.OS === 'web' ? 40 : 24,
    paddingTop: 24,
  },
  propertyCard: {
    backgroundColor: colors.card,
    borderRadius: 16,
    padding: 24,
    marginBottom: 24,
  },
  propertyName: {
    fontSize: 24,
    fontWeight: 'bold',
    color: colors.text,
    marginBottom: 8,
  },
  propertyAddress: {
    fontSize: 16,
    color: colors.textSecondary,
    marginBottom: 4,
  },
  propertyCity: {
    fontSize: 16,
    color: colors.textSecondary,
    marginBottom: 20,
  },
  statsRow: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    paddingTop: 20,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  statItem: {
    alignItems: 'center',
  },
  statValue: {
    fontSize: 24,
    fontWeight: 'bold',
    color: colors.text,
  },
  statLabel: {
    fontSize: 12,
    color: colors.textSecondary,
    marginTop: 4,
  },
  sectionTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    color: colors.text,
    marginBottom: 16,
  },
  emptyState: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 60,
  },
  emptyText: {
    fontSize: 18,
    fontWeight: '600',
    color: colors.text,
    marginTop: 16,
  },
  emptySubtext: {
    fontSize: 14,
    color: colors.textSecondary,
    marginTop: 8,
  },
  unitCard: {
    backgroundColor: colors.card,
    borderRadius: 12,
    padding: 16,
    marginBottom: 12,
  },
  unitHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  unitNumber: {
    fontSize: 18,
    fontWeight: '600',
    color: colors.text,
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
  unitTenant: {
    fontSize: 14,
    color: colors.textSecondary,
    marginBottom: 4,
  },
  unitRent: {
    fontSize: 16,
    fontWeight: '600',
    color: colors.primary,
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
