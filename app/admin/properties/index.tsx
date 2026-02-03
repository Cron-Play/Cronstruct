
import React, { useEffect, useState } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, ActivityIndicator, Platform, TextInput } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { useAdminAuth } from '@/contexts/AdminAuthContext';
import { colors } from '@/styles/commonStyles';
import { IconSymbol } from '@/components/IconSymbol';
import { CustomModal } from '@/components/LoadingButton';

interface Property {
  id: string;
  name: string;
  address: string;
  city: string;
  totalUnits: number;
  occupiedUnits: number;
  vacantUnits: number;
  createdAt: string;
}

export default function PropertiesScreen() {
  const [properties, setProperties] = useState<Property[]>([]);
  const [loading, setLoading] = useState(true);
  const [showAddModal, setShowAddModal] = useState(false);
  const [newProperty, setNewProperty] = useState({
    name: '',
    address: '',
    city: '',
    postalCode: '',
    totalUnits: '',
  });
  const [modalVisible, setModalVisible] = useState(false);
  const [modalTitle, setModalTitle] = useState('');
  const [modalMessage, setModalMessage] = useState('');

  const { token } = useAdminAuth();
  const router = useRouter();

  useEffect(() => {
    loadProperties();
  }, []);

  const loadProperties = async () => {
    console.log('[Properties] Loading properties');
    setLoading(true);
    
    try {
      const { authenticatedApi } = await import('@/utils/errorLogger');
      
      if (!token) {
        console.error('[Properties] No auth token available');
        setLoading(false);
        return;
      }

      const result = await authenticatedApi.get<Property[]>('/api/admin/properties', token);
      
      if (result.error) {
        console.error('[Properties] Error loading properties:', result.error);
        setModalTitle('Error');
        setModalMessage('Failed to load properties: ' + result.error);
        setModalVisible(true);
        setProperties([]);
      } else {
        console.log('[Properties] Loaded properties:', result.data?.length || 0);
        setProperties(result.data || []);
      }
    } catch (error) {
      console.error('[Properties] Exception loading properties:', error);
      setProperties([]);
    } finally {
      setLoading(false);
    }
  };

  const handleAddProperty = async () => {
    console.log('[Properties] Adding new property:', newProperty);
    
    if (!newProperty.name || !newProperty.address || !newProperty.city || !newProperty.totalUnits) {
      setModalTitle('Validation Error');
      setModalMessage('Please fill in all required fields');
      setModalVisible(true);
      return;
    }

    try {
      const { authenticatedApi } = await import('@/utils/errorLogger');
      
      if (!token) {
        console.error('[Properties] No auth token available');
        return;
      }

      const result = await authenticatedApi.post<Property>(
        '/api/admin/properties',
        token,
        {
          name: newProperty.name,
          address: newProperty.address,
          city: newProperty.city,
          postalCode: newProperty.postalCode,
          totalUnits: parseInt(newProperty.totalUnits),
        }
      );

      if (result.error) {
        console.error('[Properties] Error adding property:', result.error);
        setModalTitle('Error');
        setModalMessage('Failed to add property: ' + result.error);
        setModalVisible(true);
      } else {
        console.log('[Properties] Property added successfully');
        setShowAddModal(false);
        setNewProperty({ name: '', address: '', city: '', postalCode: '', totalUnits: '' });
        loadProperties();
      }
    } catch (error) {
      console.error('[Properties] Exception adding property:', error);
      setModalTitle('Error');
      setModalMessage('An unexpected error occurred');
      setModalVisible(true);
    }
  };

  const occupancyRateText = (property: Property) => {
    const rate = property.totalUnits > 0 
      ? ((property.occupiedUnits / property.totalUnits) * 100).toFixed(0)
      : '0';
    return `${rate}%`;
  };

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()} style={styles.backButton}>
          <IconSymbol ios_icon_name="chevron.left" android_material_icon_name="arrow-back" size={24} color={colors.text} />
        </TouchableOpacity>
        <Text style={styles.title}>Properties</Text>
        <TouchableOpacity onPress={() => setShowAddModal(true)} style={styles.addButton}>
          <IconSymbol ios_icon_name="plus" android_material_icon_name="add" size={24} color="#FFFFFF" />
        </TouchableOpacity>
      </View>

      {loading ? (
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color={colors.primary} />
        </View>
      ) : (
        <ScrollView style={styles.content} showsVerticalScrollIndicator={false}>
          {properties.length === 0 ? (
            <View style={styles.emptyState}>
              <IconSymbol ios_icon_name="building.2" android_material_icon_name="apartment" size={64} color={colors.textSecondary} />
              <Text style={styles.emptyText}>No properties yet</Text>
              <Text style={styles.emptySubtext}>Add your first property to get started</Text>
            </View>
          ) : (
            <React.Fragment>
              {properties.map((property, index) => (
                <TouchableOpacity
                  key={index}
                  style={styles.propertyCard}
                  onPress={() => router.push(`/admin/properties/${property.id}`)}
                >
                  <View style={styles.propertyHeader}>
                    <View style={styles.propertyIcon}>
                      <IconSymbol ios_icon_name="building.2" android_material_icon_name="apartment" size={24} color={colors.primary} />
                    </View>
                    <View style={styles.propertyInfo}>
                      <Text style={styles.propertyName}>{property.name}</Text>
                      <Text style={styles.propertyAddress}>{property.address}</Text>
                      <Text style={styles.propertyCity}>{property.city}</Text>
                    </View>
                  </View>
                  
                  <View style={styles.propertyStats}>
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
                    <View style={styles.statItem}>
                      <Text style={styles.statValuePrimary}>{occupancyRateText(property)}</Text>
                      <Text style={styles.statLabel}>Occupancy</Text>
                    </View>
                  </View>
                </TouchableOpacity>
              ))}
            </React.Fragment>
          )}
        </ScrollView>
      )}

      {showAddModal && (
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <Text style={styles.modalTitle}>Add New Property</Text>
            
            <TextInput
              style={styles.input}
              placeholder="Property Name *"
              placeholderTextColor={colors.textSecondary}
              value={newProperty.name}
              onChangeText={(text) => setNewProperty({ ...newProperty, name: text })}
            />
            
            <TextInput
              style={styles.input}
              placeholder="Address *"
              placeholderTextColor={colors.textSecondary}
              value={newProperty.address}
              onChangeText={(text) => setNewProperty({ ...newProperty, address: text })}
            />
            
            <TextInput
              style={styles.input}
              placeholder="City *"
              placeholderTextColor={colors.textSecondary}
              value={newProperty.city}
              onChangeText={(text) => setNewProperty({ ...newProperty, city: text })}
            />
            
            <TextInput
              style={styles.input}
              placeholder="Postal Code"
              placeholderTextColor={colors.textSecondary}
              value={newProperty.postalCode}
              onChangeText={(text) => setNewProperty({ ...newProperty, postalCode: text })}
            />
            
            <TextInput
              style={styles.input}
              placeholder="Total Units *"
              placeholderTextColor={colors.textSecondary}
              value={newProperty.totalUnits}
              onChangeText={(text) => setNewProperty({ ...newProperty, totalUnits: text })}
              keyboardType="number-pad"
            />
            
            <View style={styles.modalButtons}>
              <TouchableOpacity
                style={styles.modalButtonCancel}
                onPress={() => {
                  setShowAddModal(false);
                  setNewProperty({ name: '', address: '', city: '', postalCode: '', totalUnits: '' });
                }}
              >
                <Text style={styles.modalButtonTextCancel}>Cancel</Text>
              </TouchableOpacity>
              
              <TouchableOpacity
                style={styles.modalButtonConfirm}
                onPress={handleAddProperty}
              >
                <Text style={styles.modalButtonTextConfirm}>Add Property</Text>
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
  content: {
    flex: 1,
    paddingHorizontal: Platform.OS === 'web' ? 40 : 24,
    paddingTop: 24,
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
  propertyCard: {
    backgroundColor: colors.card,
    borderRadius: 16,
    padding: 20,
    marginBottom: 16,
  },
  propertyHeader: {
    flexDirection: 'row',
    marginBottom: 16,
  },
  propertyIcon: {
    width: 48,
    height: 48,
    borderRadius: 12,
    backgroundColor: `${colors.primary}20`,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },
  propertyInfo: {
    flex: 1,
  },
  propertyName: {
    fontSize: 18,
    fontWeight: '600',
    color: colors.text,
    marginBottom: 4,
  },
  propertyAddress: {
    fontSize: 14,
    color: colors.textSecondary,
    marginBottom: 2,
  },
  propertyCity: {
    fontSize: 14,
    color: colors.textSecondary,
  },
  propertyStats: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingTop: 16,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  statItem: {
    alignItems: 'center',
  },
  statValue: {
    fontSize: 20,
    fontWeight: 'bold',
    color: colors.text,
  },
  statValuePrimary: {
    fontSize: 20,
    fontWeight: 'bold',
    color: colors.primary,
  },
  statLabel: {
    fontSize: 12,
    color: colors.textSecondary,
    marginTop: 4,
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
