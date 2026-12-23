import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
  useWindowDimensions,
} from 'react-native';
import { ParkingSpot } from '../../parking/types';
import { ParkingSlot, parkingApi } from '../../parking/services/parkingApi';
import { theme } from '../../../shared/theme';

type VehicleType = '2-Wheeler' | '4-Wheeler';
const vehicleTypes: VehicleType[] = ['2-Wheeler', '4-Wheeler'];

export function SlotBookingScreen({
  spots,
  token,
  bookingBusy,
  onBook,
  onSignIn,
  onExplore,
}: {
  spots: ParkingSpot[];
  token: string | null;
  bookingBusy: boolean;
  onBook: (
    spot: ParkingSpot,
    slotNumber: number,
    vehicleNumber: string,
    vehicleType: VehicleType,
    durationHours: number,
  ) => void;
  onSignIn: () => void;
  onExplore: () => void;
}) {
  const { width } = useWindowDimensions();
  const isWide = width >= 850;
  const bookableSpots = useMemo(
    () => spots.filter((spot) => spot.source === 'Parkwise'),
    [spots],
  );
  const [selectedSpotId, setSelectedSpotId] = useState<string | null>(null);
  const [slots, setSlots] = useState<ParkingSlot[]>([]);
  const [hourlyRate, setHourlyRate] = useState<number | null>(null);
  const [loading, setLoading] = useState(false);
  const [loadError, setLoadError] = useState('');
  const [vehicleType, setVehicleType] = useState<VehicleType>('2-Wheeler');
  const [selectedSlot, setSelectedSlot] = useState<ParkingSlot | null>(null);
  const [vehicleNumber, setVehicleNumber] = useState('');
  const [durationHours, setDurationHours] = useState(1);
  const [formError, setFormError] = useState('');
  const requestSequence = useRef(0);
  const selectedSpot = bookableSpots.find((spot) => spot.id === selectedSpotId) ?? null;

  const loadSlots = useCallback(async () => {
    if (!token || !selectedSpotId) {
      setSlots([]);
      return;
    }

    const requestId = ++requestSequence.current;
    setLoading(true);
    setLoadError('');
    try {
      const startAt = new Date(Date.now() + 15 * 60 * 1000).toISOString();
      const result = await parkingApi.getParkingSlots(token, selectedSpotId, startAt, durationHours);
      if (requestId !== requestSequence.current) return;
      setSlots(result.slots);
      setHourlyRate(result.hourlyRate);
      setSelectedSlot((current) => {
        if (!current) return null;
        const latest = result.slots.find((slot) => slot.slotNumber === current.slotNumber);
        return latest?.status === 'available' ? latest : null;
      });
    } catch (error) {
      if (requestId !== requestSequence.current) return;
      setLoadError(error instanceof Error ? error.message : 'Unable to load parking slots.');
    } finally {
      if (requestId === requestSequence.current) setLoading(false);
    }
  }, [durationHours, selectedSpotId, token]);

  useEffect(() => {
    const initialLoad = setTimeout(() => void loadSlots(), 0);
    const timer = setInterval(() => void loadSlots(), 15000);
    return () => {
      clearTimeout(initialLoad);
      clearInterval(timer);
      requestSequence.current += 1;
    };
  }, [loadSlots]);

  const visibleSlots = slots.filter((slot) => slot.vehicleTypes.includes(vehicleType));
  const openBookingForm = (slot: ParkingSlot) => {
    if (slot.status !== 'available') return;
    setSelectedSlot(slot);
    setVehicleNumber('');
    setFormError('');
  };
  const submitBooking = () => {
    if (!selectedSpot || !selectedSlot) return;
    const normalizedNumber = vehicleNumber.trim().toUpperCase();
    if (!/^[A-Z0-9 -]{4,20}$/.test(normalizedNumber)) {
      setFormError('Enter a valid vehicle number (4–20 letters or numbers).');
      return;
    }
    if (selectedSlot.status !== 'available') {
      setFormError('This slot is no longer available. Refresh and choose another slot.');
      return;
    }
    onBook(selectedSpot, selectedSlot.slotNumber, normalizedNumber, vehicleType, durationHours);
  };

  return (
    <ScrollView contentContainerStyle={[styles.container, isWide && styles.wideContainer]}>
      <View style={styles.hero}>
        <Text style={styles.eyebrow}>PARKWISE VERIFIED LOCATIONS</Text>
        <Text style={styles.title}>Choose your parking slot</Text>
        <Text style={styles.subtitle}>
          Select a location and an available bay. Slot availability refreshes automatically.
        </Text>
      </View>

      {!token ? (
        <View style={styles.emptyCard}>
          <Text style={styles.emptyTitle}>Sign in to view and reserve slots</Text>
          <Text style={styles.copy}>Your reservations are linked to your Parkwise account.</Text>
          <Pressable accessibilityRole="button" onPress={onSignIn} style={styles.primaryButton}>
            <Text style={styles.primaryButtonText}>Sign in</Text>
          </Pressable>
        </View>
      ) : bookableSpots.length === 0 ? (
        <View style={styles.emptyCard}>
          <Text style={styles.emptyTitle}>Find a verified parking location</Text>
          <Text style={styles.copy}>
            Search nearby first. Public map listings do not provide bookable slot inventory.
          </Text>
          <Pressable accessibilityRole="button" onPress={onExplore} style={styles.primaryButton}>
            <Text style={styles.primaryButtonText}>Explore parking</Text>
          </Pressable>
        </View>
      ) : (
        <>
          <Text style={styles.sectionTitle}>Parking location</Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.locationOptions}>
            {bookableSpots.map((spot) => {
              const selected = spot.id === selectedSpotId;
              return (
                <Pressable
                  accessibilityRole="button"
                  accessibilityState={{ selected }}
                  key={spot.id}
                  onPress={() => setSelectedSpotId(spot.id)}
                  style={[styles.locationChip, selected && styles.selectedLocationChip]}
                >
                  <Text style={[styles.locationName, selected && styles.selectedLocationText]} numberOfLines={1}>
                    {spot.name}
                  </Text>
                  <Text style={[styles.locationMeta, selected && styles.selectedLocationText]}>
                    {spot.hourlyRate === undefined ? 'Rate unavailable' : `₹${spot.hourlyRate.toFixed(2)} / hour`}
                  </Text>
                </Pressable>
              );
            })}
          </ScrollView>

          {selectedSpot ? (
            <View style={styles.inventoryCard}>
              <View style={styles.inventoryHeading}>
                <View style={styles.inventoryCopy}>
                  <Text style={styles.spotName}>{selectedSpot.name}</Text>
                  <Text style={styles.address} numberOfLines={2}>{selectedSpot.address}</Text>
                </View>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Refresh slot availability"
                  disabled={loading}
                  onPress={() => void loadSlots()}
                  style={[styles.refreshButton, loading && styles.disabled]}
                >
                  {loading
                    ? <ActivityIndicator size="small" color={theme.colors.primary} />
                    : <Text style={styles.refreshText}>Refresh</Text>}
                </Pressable>
              </View>

              <View style={styles.filterHeading}>
                <Text style={styles.filterLabel}>VEHICLE TYPE</Text>
                {hourlyRate !== null
                  ? <Text style={styles.rate}>₹{hourlyRate.toFixed(2)} / hour</Text>
                  : null}
              </View>
              <View style={styles.filterOptions}>
                {vehicleTypes.map((type) => {
                  const selected = type === vehicleType;
                  return (
                    <Pressable
                      accessibilityRole="button"
                      accessibilityState={{ selected }}
                      key={type}
                      onPress={() => setVehicleType(type)}
                      style={[styles.filterChip, selected && styles.selectedFilterChip]}
                    >
                      <Text style={[styles.filterText, selected && styles.selectedFilterText]}>{type}</Text>
                    </Pressable>
                  );
                })}
              </View>

              <View style={styles.legend}>
                <Legend color={statusColors.available.dot} label="Available" />
                <Legend color={statusColors.occupied.dot} label="Occupied" />
                <Legend color={statusColors.reserved.dot} label="Reserved" />
              </View>

              {loadError ? (
                <View accessibilityRole="alert" style={styles.errorBox}>
                  <Text style={styles.errorText}>{loadError}</Text>
                  <Pressable accessibilityRole="button" onPress={() => void loadSlots()}>
                    <Text style={styles.retryText}>Try again</Text>
                  </Pressable>
                </View>
              ) : loading && slots.length === 0 ? (
                <View style={styles.loading}>
                  <ActivityIndicator color={theme.colors.primary} />
                  <Text style={styles.copy}>Loading live slot availability…</Text>
                </View>
              ) : visibleSlots.length === 0 ? (
                <View style={styles.emptySlots}>
                  <Text style={styles.copy}>No slots are configured for this location and vehicle type.</Text>
                </View>
              ) : (
                <View style={styles.slotGrid}>
                  {visibleSlots.map((slot) => {
                    const colors = statusColors[slot.status];
                    return (
                      <Pressable
                        accessibilityRole="button"
                        accessibilityState={{ disabled: slot.status !== 'available' }}
                        accessibilityLabel={`Slot ${slot.slotNumber}, ${slot.status}`}
                        disabled={slot.status !== 'available'}
                        key={slot.slotNumber}
                        onPress={() => openBookingForm(slot)}
                        style={[
                          styles.slotTile,
                          { backgroundColor: colors.background, borderColor: colors.border },
                          slot.status !== 'available' && styles.disabledSlot,
                        ]}
                      >
                        <View style={[styles.slotDot, { backgroundColor: colors.dot }]} />
                        <Text style={[styles.slotNumber, { color: colors.text }]}>P{slot.slotNumber}</Text>
                        <Text style={[styles.slotStatus, { color: colors.text }]}>{slot.status}</Text>
                      </Pressable>
                    );
                  })}
                </View>
              )}
              {loading && slots.length > 0 ? (
                <Text style={styles.updated}>Checking availability…</Text>
              ) : (
                <Text style={styles.updated}>Availability refreshes every 15 seconds.</Text>
              )}
            </View>
          ) : (
            <View style={styles.emptyCard}>
              <Text style={styles.emptyTitle}>Choose a location to see its slots</Text>
              <Text style={styles.copy}>Only operator-managed Parkwise locations have reservable bays.</Text>
            </View>
          )}
        </>
      )}

      <Modal visible={selectedSlot !== null} transparent animationType="fade" onRequestClose={() => setSelectedSlot(null)}>
        <View style={styles.modalOverlay}>
          <Pressable accessibilityLabel="Close slot booking form" onPress={() => setSelectedSlot(null)} style={StyleSheet.absoluteFill} />
          <ScrollView
            accessibilityViewIsModal
            style={styles.modal}
            contentContainerStyle={styles.modalContent}
            keyboardShouldPersistTaps="handled"
          >
            <View style={styles.modalHeading}>
              <View style={styles.modalTitleWrap}>
                <Text style={styles.modalEyebrow}>RESERVE YOUR SPACE</Text>
                <Text style={styles.modalTitle}>Slot P{selectedSlot?.slotNumber}</Text>
              </View>
              <Pressable accessibilityRole="button" accessibilityLabel="Close booking form" onPress={() => setSelectedSlot(null)} style={styles.closeButton}>
                <Text style={styles.closeText}>×</Text>
              </Pressable>
            </View>
            <Text style={styles.modalSpot}>{selectedSpot?.name}</Text>

            <Text style={styles.inputLabel}>Vehicle number</Text>
            <TextInput
              accessibilityLabel="Vehicle number"
              autoCapitalize="characters"
              autoCorrect={false}
              maxLength={20}
              onChangeText={(value) => setVehicleNumber(value.toUpperCase())}
              placeholder="e.g. UK07AB1234"
              placeholderTextColor={theme.colors.muted}
              style={styles.textInput}
              value={vehicleNumber}
            />

            <Text style={styles.inputLabel}>Vehicle type</Text>
            <View style={styles.filterOptions}>
              {vehicleTypes.map((type) => {
                const selected = type === vehicleType;
                return (
                  <Pressable
                    accessibilityRole="button"
                    accessibilityState={{ selected }}
                    key={type}
                    onPress={() => setVehicleType(type)}
                    style={[styles.filterChip, selected && styles.selectedFilterChip]}
                  >
                    <Text style={[styles.filterText, selected && styles.selectedFilterText]}>{type}</Text>
                  </Pressable>
                );
              })}
            </View>

            <Text style={styles.inputLabel}>Expected duration</Text>
            <View style={styles.durationStepper}>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Decrease duration"
                disabled={durationHours <= 1}
                onPress={() => setDurationHours((hours) => Math.max(1, hours - 1))}
                style={[styles.stepButton, durationHours <= 1 && styles.disabled]}
              >
                <Text style={styles.stepButtonText}>−</Text>
              </Pressable>
              <Text style={styles.durationText}>{durationHours} hour{durationHours === 1 ? '' : 's'}</Text>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Increase duration"
                disabled={durationHours >= 24}
                onPress={() => setDurationHours((hours) => Math.min(24, hours + 1))}
                style={[styles.stepButton, durationHours >= 24 && styles.disabled]}
              >
                <Text style={styles.stepButtonText}>+</Text>
              </Pressable>
            </View>

            <View style={styles.feeCard}>
              <Text style={styles.feeLabel}>ESTIMATED FEE</Text>
              <Text style={styles.feeValue}>
                {hourlyRate === null ? 'Rate unavailable' : `₹${(hourlyRate * durationHours).toFixed(2)}`}
              </Text>
            </View>
            {formError ? <Text accessibilityRole="alert" style={styles.formError}>{formError}</Text> : null}
            <Pressable
              accessibilityRole="button"
              disabled={bookingBusy || hourlyRate === null}
              onPress={submitBooking}
              style={[styles.primaryButton, (bookingBusy || hourlyRate === null) && styles.disabled]}
            >
              {bookingBusy
                ? <ActivityIndicator color={theme.colors.white} />
                : <Text style={styles.primaryButtonText}>Confirm booking</Text>}
            </Pressable>
            <Text style={styles.transactionNotice}>
              The selected bay is rechecked on the server when you confirm. If another driver booked it first, you’ll be asked to choose again.
            </Text>
          </ScrollView>
        </View>
      </Modal>
    </ScrollView>
  );
}

function Legend({ color, label }: { color: string; label: string }) {
  return (
    <View style={styles.legendItem}>
      <View style={[styles.legendDot, { backgroundColor: color }]} />
      <Text style={styles.legendText}>{label}</Text>
    </View>
  );
}

const statusColors = {
  available: { background: '#E6F4EA', border: '#B8DFC4', dot: '#258443', text: '#1C6C34' },
  occupied: { background: '#FCE8E6', border: '#F0B8B4', dot: '#C3382C', text: '#9B2B22' },
  reserved: { background: '#FFF4D6', border: '#F0D98E', dot: '#D69A13', text: '#855D00' },
};

const styles = StyleSheet.create({
  container: { width: '100%', maxWidth: 1180, alignSelf: 'center', paddingHorizontal: 20, paddingTop: 20, paddingBottom: 35 },
  wideContainer: { paddingHorizontal: 42, paddingTop: 28 },
  hero: { backgroundColor: theme.colors.primaryDark, borderRadius: 22, padding: 21, marginBottom: 22 },
  eyebrow: { color: '#B9E6D5', fontSize: 10, fontWeight: '800', letterSpacing: 1.1 },
  title: { color: theme.colors.white, fontSize: 25, lineHeight: 31, fontWeight: '800', marginTop: 10 },
  subtitle: { color: '#D5E7E1', fontSize: 13, lineHeight: 19, marginTop: 6, maxWidth: 520 },
  sectionTitle: { color: theme.colors.ink, fontSize: 16, fontWeight: '800', marginBottom: 10 },
  locationOptions: { gap: 9, paddingBottom: 14 },
  locationChip: { maxWidth: 250, minWidth: 165, padding: 12, borderWidth: 1, borderColor: theme.colors.border, borderRadius: 13, backgroundColor: theme.colors.white },
  selectedLocationChip: { backgroundColor: theme.colors.primary, borderColor: theme.colors.primary },
  locationName: { color: theme.colors.ink, fontSize: 12, fontWeight: '800' },
  locationMeta: { color: theme.colors.muted, fontSize: 10, marginTop: 5 },
  selectedLocationText: { color: theme.colors.white },
  inventoryCard: { backgroundColor: theme.colors.white, borderWidth: 1, borderColor: theme.colors.border, borderRadius: 18, padding: 16, marginTop: 4 },
  inventoryHeading: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingBottom: 14, borderBottomWidth: 1, borderBottomColor: theme.colors.border },
  inventoryCopy: { flex: 1 },
  spotName: { color: theme.colors.ink, fontSize: 16, fontWeight: '800' },
  address: { color: theme.colors.muted, fontSize: 11, lineHeight: 16, marginTop: 4 },
  refreshButton: { minWidth: 75, minHeight: 38, alignItems: 'center', justifyContent: 'center', borderRadius: 10, backgroundColor: theme.colors.softGreen, paddingHorizontal: 10 },
  refreshText: { color: theme.colors.primary, fontSize: 11, fontWeight: '800' },
  filterHeading: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 16 },
  filterLabel: { color: theme.colors.muted, fontSize: 10, fontWeight: '800', letterSpacing: 0.8 },
  rate: { color: theme.colors.secondaryInk, fontSize: 11, fontWeight: '700' },
  filterOptions: { flexDirection: 'row', gap: 8, marginTop: 9 },
  filterChip: { minHeight: 38, justifyContent: 'center', alignItems: 'center', borderWidth: 1, borderColor: theme.colors.border, backgroundColor: theme.colors.canvas, borderRadius: 11, paddingHorizontal: 13 },
  selectedFilterChip: { borderColor: theme.colors.primary, backgroundColor: theme.colors.softGreen },
  filterText: { color: theme.colors.secondaryInk, fontSize: 11, fontWeight: '700' },
  selectedFilterText: { color: theme.colors.primary, fontWeight: '800' },
  legend: { flexDirection: 'row', flexWrap: 'wrap', gap: 15, marginTop: 19, marginBottom: 12 },
  legendItem: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  legendDot: { width: 9, height: 9, borderRadius: 5 },
  legendText: { color: theme.colors.secondaryInk, fontSize: 10, fontWeight: '700' },
  slotGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 9 },
  slotTile: { width: '31%', minHeight: 84, borderRadius: 13, borderWidth: 1, alignItems: 'center', justifyContent: 'center', padding: 8 },
  disabledSlot: { opacity: 0.85 },
  slotDot: { width: 8, height: 8, borderRadius: 4, marginBottom: 5 },
  slotNumber: { fontSize: 15, fontWeight: '900' },
  slotStatus: { fontSize: 9, fontWeight: '700', textTransform: 'capitalize', marginTop: 2 },
  updated: { color: theme.colors.muted, fontSize: 10, textAlign: 'center', marginTop: 13 },
  loading: { alignItems: 'center', gap: 9, paddingVertical: 28 },
  emptySlots: { alignItems: 'center', paddingVertical: 25 },
  errorBox: { backgroundColor: '#F9EEEE', borderRadius: 12, padding: 12, marginTop: 4 },
  errorText: { color: theme.colors.danger, fontSize: 12, lineHeight: 17 },
  retryText: { color: theme.colors.primary, fontSize: 12, fontWeight: '800', marginTop: 7 },
  emptyCard: { alignItems: 'center', backgroundColor: theme.colors.white, borderWidth: 1, borderColor: theme.colors.border, borderRadius: 17, padding: 21, marginTop: 8 },
  emptyTitle: { color: theme.colors.ink, fontSize: 15, fontWeight: '800', textAlign: 'center' },
  copy: { color: theme.colors.muted, fontSize: 12, lineHeight: 18, textAlign: 'center', marginTop: 7 },
  primaryButton: { minHeight: 46, justifyContent: 'center', alignItems: 'center', backgroundColor: theme.colors.primary, borderRadius: 12, paddingHorizontal: 16, paddingVertical: 10, marginTop: 15 },
  primaryButtonText: { color: theme.colors.white, fontSize: 12, fontWeight: '800' },
  disabled: { opacity: 0.55 },
  modalOverlay: { flex: 1, backgroundColor: 'rgba(20, 38, 34, 0.52)', justifyContent: 'center', alignItems: 'center', padding: 16 },
  modal: { width: '100%', maxWidth: 480, maxHeight: '92%', borderRadius: 20, backgroundColor: theme.colors.white },
  modalContent: { padding: 19 },
  modalHeading: { flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between', gap: 12 },
  modalTitleWrap: { flex: 1 },
  modalEyebrow: { color: theme.colors.primary, fontSize: 9, fontWeight: '800', letterSpacing: 0.9 },
  modalTitle: { color: theme.colors.ink, fontSize: 21, fontWeight: '800', marginTop: 4 },
  closeButton: { width: 38, height: 38, borderRadius: 12, alignItems: 'center', justifyContent: 'center', backgroundColor: theme.colors.canvas },
  closeText: { color: theme.colors.muted, fontSize: 24, lineHeight: 27 },
  modalSpot: { color: theme.colors.secondaryInk, fontSize: 12, marginTop: 5, marginBottom: 17 },
  inputLabel: { color: theme.colors.ink, fontSize: 11, fontWeight: '800', marginTop: 14, marginBottom: 7 },
  textInput: { minHeight: 46, borderWidth: 1, borderColor: theme.colors.border, borderRadius: 11, paddingHorizontal: 12, color: theme.colors.ink, fontSize: 14 },
  durationStepper: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', borderWidth: 1, borderColor: theme.colors.border, borderRadius: 12, padding: 7 },
  stepButton: { width: 38, height: 38, alignItems: 'center', justifyContent: 'center', borderRadius: 10, backgroundColor: theme.colors.softGreen },
  stepButtonText: { color: theme.colors.primary, fontSize: 21, fontWeight: '800' },
  durationText: { color: theme.colors.ink, fontSize: 13, fontWeight: '800' },
  feeCard: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', borderRadius: 12, backgroundColor: theme.colors.softGreen, padding: 13, marginTop: 16 },
  feeLabel: { color: theme.colors.secondaryInk, fontSize: 10, fontWeight: '800', letterSpacing: 0.6 },
  feeValue: { color: theme.colors.primaryDark, fontSize: 17, fontWeight: '900' },
  formError: { color: theme.colors.danger, fontSize: 11, lineHeight: 16, marginTop: 10 },
  transactionNotice: { color: theme.colors.muted, fontSize: 10, lineHeight: 15, textAlign: 'center', marginTop: 10 },
});
