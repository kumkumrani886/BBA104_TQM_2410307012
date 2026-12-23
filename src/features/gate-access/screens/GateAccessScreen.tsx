import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View, useWindowDimensions } from 'react-native';
import { Booking } from '../../bookings/types';
import { ApiUser, AttendantActivity, AttendantDashboard, parkingApi } from '../../parking/services/parkingApi';
import { theme } from '../../../shared/theme';

type QueueFilter = 'all' | 'upcoming' | 'checked_in';
const queueFilters: { value: QueueFilter; label: string }[] = [
  { value: 'all', label: 'All' },
  { value: 'upcoming', label: 'Arrivals' },
  { value: 'checked_in', label: 'On site' },
];

export function GateAccessScreen({ token, attendant }: { token: string; attendant: ApiUser }) {
  const { width } = useWindowDimensions();
  const isWideWeb = Platform.OS === 'web' && width >= 900;
  const [dashboard, setDashboard] = useState<AttendantDashboard | null>(null);
  const [dashboardLoading, setDashboardLoading] = useState(true);
  const [dashboardError, setDashboardError] = useState('');
  const [activeBookings, setActiveBookings] = useState<Booking[]>([]);
  const [activityRecords, setActivityRecords] = useState<AttendantActivity[]>([]);
  const [activeBookingsLoading, setActiveBookingsLoading] = useState(true);
  const [queueQuery, setQueueQuery] = useState('');
  const [queueFilter, setQueueFilter] = useState<QueueFilter>('all');
  const [code, setCode] = useState('');
  const [booking, setBooking] = useState<Booking | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const fetchShift = useCallback(() => Promise.all([
    parkingApi.getAttendantDashboard(token),
    parkingApi.getAttendantActiveBookings(token),
    parkingApi.getAttendantActivity(token),
  ]), [token]);

  const refreshShift = useCallback(async () => {
    setDashboardError('');
    setActiveBookingsLoading(true);
    try {
      const [nextDashboard, nextBookings, nextActivity] = await fetchShift();
      setDashboard(nextDashboard);
      setActiveBookings(nextBookings);
      setActivityRecords(nextActivity);
    } catch (requestError) {
      setDashboardError(requestError instanceof Error ? requestError.message : 'Unable to load attendant bookings.');
    } finally {
      setDashboardLoading(false);
      setActiveBookingsLoading(false);
    }
  }, [fetchShift]);

  useEffect(() => {
    let active = true;
    fetchShift().then(([nextDashboard, nextBookings, nextActivity]) => {
      if (!active) return;
      setDashboard(nextDashboard);
      setActiveBookings(nextBookings);
      setActivityRecords(nextActivity);
      setDashboardError('');
    }).catch((requestError: unknown) => {
      if (active) setDashboardError(requestError instanceof Error ? requestError.message : 'Unable to load attendant bookings.');
    }).finally(() => {
      if (active) {
        setDashboardLoading(false);
        setActiveBookingsLoading(false);
      }
    });
    return () => { active = false; };
  }, [fetchShift]);

  const search = async () => {
    setError('');
    setNotice('');
    setBooking(null);
    setLoading(true);
    try {
      setBooking(await parkingApi.getGateBooking(token, code.trim()));
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : 'Unable to find this booking.');
    } finally {
      setLoading(false);
    }
  };

  const action = async (target: Booking, nextAction: 'check-in' | 'check-out') => {
    if (!target.bookingCode) return;
    setError('');
    setNotice('');
    setLoading(true);
    try {
      const result = await parkingApi.updateGateBooking(token, target.bookingCode, nextAction);
      setBooking((current) => current && current.bookingCode === target.bookingCode
        ? { ...current, status: result.status }
        : current);
      setNotice(result.message);
      await refreshShift();
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : 'Unable to update this booking.');
    } finally {
      setLoading(false);
    }
  };
  const normalizedQueueQuery = queueQuery.trim().toLowerCase();
  const visibleBookings = activeBookings.filter((item) => {
    const matchesStatus = queueFilter === 'all' || item.status === queueFilter;
    const searchableText = `${item.customerName ?? ''} ${item.bookingCode ?? ''} ${item.spotName} ${item.address} ${item.assignedSpaceNumber ?? ''}`.toLowerCase();
    return matchesStatus && (!normalizedQueueQuery || searchableText.includes(normalizedQueueQuery));
  });

  return (
    <ScrollView contentContainerStyle={[styles.container, isWideWeb && styles.wideContainer]} keyboardShouldPersistTaps="handled">
      <View style={styles.hero}>
        <Text style={styles.heroEyebrow}>ATTENDANT WORKSPACE</Text>
        <Text style={styles.heroTitle}>A smoother arrival starts here.</Text>
        <Text style={styles.heroCopy}>Review assigned locations and arrivals, verify each reservation, then record vehicle entry and exit.</Text>
      </View>
      <Text style={styles.eyebrow}>GATE DESK</Text>
      <Text style={styles.title}>Gate access</Text>
      <Text style={styles.subtitle}>Verify a booking code at your assigned location.</Text>
      <View style={styles.dashboardCard}>
        <View style={styles.attendantInfo}>
          <View style={styles.attendantInfoCopy}>
            <Text style={styles.attendantInfoLabel}>ATTENDANT INFORMATION</Text>
            <Text style={styles.attendantName}>{attendant.name}</Text>
            <Text style={styles.attendantEmail}>{attendant.email}</Text>
          </View>
          <Text style={styles.attendantRole}>ATTENDANT</Text>
        </View>
      </View>
      {dashboardLoading ? <ActivityIndicator color={theme.colors.primary} style={styles.dashboardLoader} /> : null}
      {dashboardError ? <View accessibilityRole="alert" style={styles.error}><Text style={styles.errorText}>{dashboardError}</Text></View> : null}
      {dashboard ? (
        <View style={styles.dashboardCard}>
          <Text style={styles.formTitle}>Your shift overview</Text>
          <View style={styles.dashboardStats}>
            <View style={styles.dashboardStat}><Text style={styles.dashboardValue}>{dashboard.upcomingBookings}</Text><Text style={styles.dashboardLabel}>ARRIVALS</Text></View>
            <View style={styles.dashboardStat}><Text style={styles.dashboardValue}>{dashboard.checkedInBookings}</Text><Text style={styles.dashboardLabel}>ON SITE</Text></View>
            <View style={styles.dashboardStat}><Text style={styles.dashboardValue}>{dashboard.assignedLocations.length}</Text><Text style={styles.dashboardLabel}>ASSIGNED LOTS</Text></View>
            <View style={styles.dashboardStat}><Text style={styles.dashboardValue}>{dashboard.entriesToday}</Text><Text style={styles.dashboardLabel}>ENTRIES TODAY (UTC)</Text></View>
            <View style={styles.dashboardStat}><Text style={styles.dashboardValue}>{dashboard.exitsToday}</Text><Text style={styles.dashboardLabel}>EXITS TODAY (UTC)</Text></View>
          </View>
          {dashboard.assignedLocations.map((location) => (
            <View key={location.id} style={styles.location}>
              <Text style={styles.locationName}>{location.name}</Text>
              <Text style={styles.locationAddress}>{location.address}</Text>
              <Text style={styles.locationCapacity}>{location.availableSpots} of {location.totalSpots} spaces available</Text>
            </View>
          ))}
          {!dashboard.assignedLocations.length ? <Text style={styles.locationAddress}>Ask an administrator to assign you to a parking location.</Text> : null}
        </View>
      ) : null}
      <View style={styles.dashboardCard}>
        <View style={styles.queueHeader}>
          <View style={styles.queueHeading}>
            <Text style={styles.formTitle}>Bookings for your locations</Text>
            <Text style={styles.formCopy}>Showing up to 100 upcoming arrivals and checked-in vehicles. Use booking code for another reservation.</Text>
          </View>
          <Pressable accessibilityRole="button" disabled={activeBookingsLoading} onPress={() => void refreshShift()} style={styles.refreshButton}>
            <Text style={styles.refreshText}>{activeBookingsLoading ? 'Refreshing…' : 'Refresh'}</Text>
          </Pressable>
        </View>
        <TextInput
          accessibilityLabel="Search attendant booking queue"
          onChangeText={setQueueQuery}
          placeholder="Search driver, code, location, or bay"
          placeholderTextColor={theme.colors.muted}
          style={styles.queueSearch}
          value={queueQuery}
        />
        <View style={styles.queueFilters}>
          {queueFilters.map((filter) => {
            const count = filter.value === 'all'
              ? activeBookings.length
              : activeBookings.filter((item) => item.status === filter.value).length;
            const selected = queueFilter === filter.value;
            return (
              <Pressable
                key={filter.value}
                accessibilityRole="button"
                accessibilityState={{ selected }}
                onPress={() => setQueueFilter(filter.value)}
                style={[styles.queueFilter, selected && styles.selectedQueueFilter]}
              >
                <Text style={[styles.queueFilterText, selected && styles.selectedQueueFilterText]}>{filter.label} ({count})</Text>
              </Pressable>
            );
          })}
        </View>
        {activeBookingsLoading ? <ActivityIndicator color={theme.colors.primary} style={styles.dashboardLoader} /> : null}
        {!activeBookingsLoading && !visibleBookings.length ? (
          <Text style={styles.locationAddress}>
            {activeBookings.length
              ? 'No bookings match this search or filter.'
              : dashboard?.assignedLocations.length
                ? 'No upcoming or checked-in bookings at your assigned locations.'
                : 'No assigned location. Ask an administrator to assign you to a parking location.'}
          </Text>
        ) : null}
        {visibleBookings.map((item) => (
          <View key={item.id} style={styles.queueBooking}>
            <View style={styles.queueBookingHeader}>
              <Text style={styles.locationName}>{item.customerName ?? 'Driver'}</Text>
              <Text style={styles.status}>{item.status.replace('_', ' ')}</Text>
            </View>
            <Text style={styles.locationAddress}>{item.spotName}{item.assignedSpaceNumber ? ` · Bay ${item.assignedSpaceNumber}` : ''}</Text>
            <Text style={styles.queueDetail}>Code: {item.bookingCode ?? 'Unavailable'}</Text>
            <Text style={styles.queueDetail}>{new Date(item.startAt).toLocaleString()} · {item.durationHours} hr</Text>
            <Pressable
              accessibilityRole="button"
              disabled={loading || activeBookingsLoading || !item.bookingCode}
              onPress={() => void action(item, item.status === 'upcoming' ? 'check-in' : 'check-out')}
              style={({ pressed }) => [styles.button, pressed && styles.buttonPressed, loading && styles.disabled]}
            >
              {loading ? <ActivityIndicator color={theme.colors.white} /> : (
                <Text style={styles.buttonText}>{item.status === 'upcoming' ? 'Record vehicle entry' : 'Record vehicle exit'}</Text>
              )}
            </Pressable>
          </View>
        ))}
      </View>
      <View style={styles.dashboardCard}>
        <Text style={styles.formTitle}>Vehicle entry / exit records</Text>
        <Text style={styles.formCopy}>Your 50 most recent gate actions at currently assigned locations.</Text>
        {activeBookingsLoading ? <ActivityIndicator color={theme.colors.primary} style={styles.dashboardLoader} /> : null}
        {!activeBookingsLoading && !activityRecords.length ? (
          <Text style={styles.locationAddress}>No entry or exit records have been recorded for your assigned locations yet.</Text>
        ) : null}
        {!activeBookingsLoading ? activityRecords.map((record) => (
          <View key={record.id} style={styles.activityRecord}>
            <View style={styles.queueBookingHeader}>
              <Text style={styles.locationName}>{record.customerName}</Text>
              <Text style={styles.status}>{record.status.replace('_', ' ')}</Text>
            </View>
            <Text style={styles.locationAddress}>{record.spotName}{record.assignedSpaceNumber ? ` · Bay ${record.assignedSpaceNumber}` : ''}</Text>
            <Text style={styles.queueDetail}>Booking code: {record.bookingCode}</Text>
            {record.checkedInAt ? (
              <Text style={styles.activityDetail}>Entry: {new Date(record.checkedInAt).toLocaleString()}{record.checkedInByName ? ` · ${record.checkedInByName}` : ''}</Text>
            ) : null}
            {record.checkedOutAt ? (
              <Text style={styles.activityDetail}>Exit: {new Date(record.checkedOutAt).toLocaleString()}{record.checkedOutByName ? ` · ${record.checkedOutByName}` : ''}</Text>
            ) : null}
          </View>
        )) : null}
      </View>
      <View style={styles.card}>
        <Text style={styles.formTitle}>Find a reservation</Text>
        <Text style={styles.formCopy}>Enter the 12-character code from the driver’s booking.</Text>
        <Text style={styles.label}>BOOKING CODE</Text>
        <TextInput
          accessibilityLabel="Customer booking code"
          autoCapitalize="characters"
          autoCorrect={false}
          maxLength={12}
          onChangeText={(value) => setCode(value.replace(/[^a-fA-F0-9]/g, '').slice(0, 12).toUpperCase())}
          onSubmitEditing={() => void search()}
          placeholder="e.g. 8F3A1B2C4D5E"
          placeholderTextColor={theme.colors.muted}
          style={styles.input}
          value={code}
        />
        <Pressable accessibilityRole="button" disabled={loading || code.length !== 12} onPress={() => void search()} style={({ pressed }) => [styles.button, pressed && styles.buttonPressed, (loading || code.length !== 12) && styles.disabled]}>
          {loading && !booking ? <ActivityIndicator color={theme.colors.white} /> : <Text style={styles.buttonText}>Find reservation</Text>}
        </Pressable>
      </View>
      {error ? <View accessibilityRole="alert" style={styles.error}><Text style={styles.errorText}>{error}</Text></View> : null}
      {notice ? <View style={styles.notice}><Text style={styles.noticeText}>{notice}</Text></View> : null}
      {booking ? (
        <View style={styles.bookingCard}>
          <View style={styles.cardHeader}><View><Text style={styles.bookingTitle}>Reservation details</Text><Text style={styles.bookingSubtitle}>Review the booking before updating access.</Text></View><Text style={styles.status}>{booking.status.replace('_', ' ')}</Text></View>
          <Detail label="CUSTOMER" value={booking.customerName ?? 'Customer'} />
          <Detail label="PARKING LOCATION" value={booking.spotName} />
          {booking.assignedSpaceNumber ? <Detail label="ASSIGNED BAY" value={String(booking.assignedSpaceNumber)} /> : null}
          <Detail label="ADDRESS" value={booking.address} />
          <Detail label="BOOKING CODE" value={booking.bookingCode ?? ''} />
          <Detail label="START TIME" value={new Date(booking.startAt).toLocaleString()} />
          <Detail label="DURATION" value={`${booking.durationHours} hour${booking.durationHours === 1 ? '' : 's'}`} />
          {booking.status === 'upcoming' ? (
            <Pressable accessibilityRole="button" disabled={loading} onPress={() => void action(booking, 'check-in')} style={({ pressed }) => [styles.button, pressed && styles.buttonPressed, loading && styles.disabled]}>
              {loading ? <ActivityIndicator color={theme.colors.white} /> : <Text style={styles.buttonText}>Record vehicle entry</Text>}
            </Pressable>
          ) : booking.status === 'checked_in' ? (
            <Pressable accessibilityRole="button" disabled={loading} onPress={() => void action(booking, 'check-out')} style={({ pressed }) => [styles.button, pressed && styles.buttonPressed, loading && styles.disabled]}>
              {loading ? <ActivityIndicator color={theme.colors.white} /> : <Text style={styles.buttonText}>Record vehicle exit</Text>}
            </Pressable>
          ) : null}
        </View>
      ) : null}
      <Text style={styles.help}>You can process bookings only at locations assigned to you. Vehicle entry is allowed from 15 minutes before the booking start until its end time. Record vehicle exit when the driver leaves to complete the booking and release the bay.</Text>
    </ScrollView>
  );
}

function Detail({ label, value }: { label: string; value: string }) {
  return <View style={styles.detail}><Text style={styles.label}>{label}</Text><Text style={styles.value}>{value}</Text></View>;
}

const styles = StyleSheet.create({
  container: { padding: 20, paddingTop: 20, paddingBottom: 35 },
  wideContainer: { width: '100%', maxWidth: 1180, alignSelf: 'center', paddingHorizontal: 48, paddingTop: 28 },
  hero: { padding: 20, borderRadius: 22, backgroundColor: theme.colors.primaryDark, marginBottom: 23 },
  heroEyebrow: { color: '#B9E6D5', fontSize: 10, fontWeight: '800', letterSpacing: 1.2 },
  heroTitle: { color: theme.colors.white, fontSize: 25, lineHeight: 31, fontWeight: '800', marginTop: 13 },
  heroCopy: { color: '#D5E7E1', fontSize: 13, lineHeight: 19, marginTop: 7 },
  eyebrow: { color: theme.colors.primary, fontSize: 10, fontWeight: '800', letterSpacing: 1.1 },
  title: { color: theme.colors.ink, fontSize: 28, fontWeight: '800', marginTop: 7 },
  subtitle: { color: theme.colors.muted, fontSize: 13, lineHeight: 19, marginTop: 5 },
  card: { backgroundColor: theme.colors.white, borderWidth: 1, borderColor: theme.colors.border, borderRadius: 17, padding: 17, marginTop: 20, shadowColor: '#153D32', shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.05, shadowRadius: 12, elevation: 2 },
  dashboardLoader: { marginVertical: 18 },
  dashboardCard: { backgroundColor: theme.colors.white, borderWidth: 1, borderColor: theme.colors.border, borderRadius: 17, padding: 17, marginTop: 17 },
  queueHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', gap: 8 },
  queueHeading: { flex: 1 },
  queueSearch: { height: 44, borderRadius: 10, borderWidth: 1, borderColor: theme.colors.border, paddingHorizontal: 11, color: theme.colors.ink, fontSize: 12, marginTop: 6, backgroundColor: theme.colors.white },
  queueFilters: { flexDirection: 'row', flexWrap: 'wrap', gap: 7, marginTop: 9 },
  queueFilter: { borderWidth: 1, borderColor: theme.colors.border, borderRadius: 16, paddingHorizontal: 10, paddingVertical: 7, backgroundColor: theme.colors.white },
  selectedQueueFilter: { backgroundColor: theme.colors.softGreen, borderColor: theme.colors.primary },
  queueFilterText: { color: theme.colors.secondaryInk, fontSize: 10, fontWeight: '700' },
  selectedQueueFilterText: { color: theme.colors.primary, fontWeight: '800' },
  refreshButton: { backgroundColor: theme.colors.softGreen, borderRadius: 10, paddingHorizontal: 11, paddingVertical: 8 },
  refreshText: { color: theme.colors.primary, fontSize: 11, fontWeight: '800' },
  queueBooking: { borderTopWidth: 1, borderTopColor: theme.colors.border, paddingTop: 12, marginTop: 12 },
  activityRecord: { borderTopWidth: 1, borderTopColor: theme.colors.border, paddingTop: 12, marginTop: 12 },
  activityDetail: { color: theme.colors.secondaryInk, fontSize: 11, lineHeight: 16, marginTop: 5 },
  queueBookingHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 },
  queueDetail: { color: theme.colors.secondaryInk, fontSize: 11, lineHeight: 16, marginTop: 5 },
  attendantInfo: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 },
  attendantInfoLabel: { color: theme.colors.primary, fontSize: 9, fontWeight: '800', letterSpacing: 0.7, marginBottom: 5 },
  attendantInfoCopy: { flex: 1 },
  attendantName: { color: theme.colors.ink, fontSize: 13, fontWeight: '800' },
  attendantEmail: { color: theme.colors.muted, fontSize: 11, marginTop: 3 },
  attendantRole: { color: theme.colors.primary, backgroundColor: theme.colors.softGreen, borderRadius: 11, paddingVertical: 6, paddingHorizontal: 9, fontSize: 9, fontWeight: '800' },
  dashboardStats: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 13, marginBottom: 8 },
  dashboardStat: { flexBasis: '45%', flexGrow: 1, backgroundColor: theme.colors.canvas, borderRadius: 11, padding: 11 },
  dashboardValue: { color: theme.colors.ink, fontSize: 22, fontWeight: '800' },
  dashboardLabel: { color: theme.colors.muted, fontSize: 9, fontWeight: '800', letterSpacing: 0.4, marginTop: 4 },
  location: { paddingVertical: 11, borderTopWidth: 1, borderTopColor: theme.colors.border },
  locationName: { color: theme.colors.ink, fontSize: 13, fontWeight: '800' },
  locationAddress: { color: theme.colors.muted, fontSize: 11, lineHeight: 16, marginTop: 4 },
  locationCapacity: { color: theme.colors.primary, fontSize: 11, fontWeight: '700', marginTop: 5 },
  formTitle: { color: theme.colors.ink, fontSize: 17, fontWeight: '800' },
  formCopy: { color: theme.colors.muted, fontSize: 12, lineHeight: 18, marginTop: 5, marginBottom: 18 },
  label: { color: theme.colors.secondaryInk, fontSize: 10, fontWeight: '800', letterSpacing: 0.7 },
  input: { height: 50, borderWidth: 1, borderColor: theme.colors.border, borderRadius: 11, color: theme.colors.ink, paddingHorizontal: 12, fontSize: 15, letterSpacing: 2, marginTop: 8, backgroundColor: theme.colors.canvas },
  button: { minHeight: 49, backgroundColor: theme.colors.primary, borderRadius: 12, alignItems: 'center', justifyContent: 'center', marginTop: 14, paddingHorizontal: 15 },
  buttonPressed: { backgroundColor: theme.colors.primaryDark },
  buttonText: { color: theme.colors.white, fontSize: 14, fontWeight: '800' },
  disabled: { opacity: 0.5 },
  error: { borderRadius: 11, backgroundColor: '#F9EEEE', padding: 13, marginTop: 12 },
  errorText: { color: theme.colors.danger, fontSize: 12, lineHeight: 18 },
  notice: { borderRadius: 11, backgroundColor: theme.colors.softGreen, padding: 13, marginTop: 12 },
  noticeText: { color: theme.colors.primary, fontSize: 12, lineHeight: 18, fontWeight: '600' },
  bookingCard: { backgroundColor: theme.colors.white, borderWidth: 1, borderColor: theme.colors.border, borderRadius: 17, padding: 16, marginTop: 14 },
  cardHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8, marginBottom: 14 },
  bookingTitle: { color: theme.colors.ink, fontWeight: '800', fontSize: 16 },
  bookingSubtitle: { color: theme.colors.muted, fontSize: 11, lineHeight: 16, marginTop: 3 },
  status: { color: theme.colors.primary, backgroundColor: theme.colors.softGreen, borderRadius: 12, paddingVertical: 6, paddingHorizontal: 9, fontWeight: '800', fontSize: 10, textTransform: 'uppercase', overflow: 'hidden' },
  detail: { paddingVertical: 10, borderTopWidth: 1, borderTopColor: theme.colors.border },
  value: { color: theme.colors.ink, fontSize: 13, marginTop: 5 },
  help: { color: theme.colors.muted, fontSize: 11, lineHeight: 17, marginTop: 15 },
});
