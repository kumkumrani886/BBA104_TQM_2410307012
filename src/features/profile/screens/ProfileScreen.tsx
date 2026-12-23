import { useState } from 'react';
import { Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View, useWindowDimensions } from 'react-native';
import { Booking } from '../../bookings/types';
import { ApiUser, UserRole } from '../../parking/services/parkingApi';
import { theme } from '../../../shared/theme';

type AuthMode = 'login' | 'register';
type DashboardPanel = 'profile' | 'payments' | 'notifications' | 'password' | 'help' | 'settings' | null;
export type DashboardNotification = { message: string; createdAt: string };

const roles: { value: UserRole; label: string; caption: string; mark: string }[] = [
  { value: 'user', label: 'Driver', caption: 'Find and book parking', mark: 'P' },
  { value: 'admin', label: 'Admin', caption: 'Manage locations and staff', mark: 'AD' },
  { value: 'attendant', label: 'Attendant', caption: 'Welcome drivers at the gate', mark: 'AT' },
];

export function ProfileScreen({
  backendEnabled,
  user,
  bookingCount,
  busy,
  error,
  bookings,
  notifications,
  onAuthenticate,
  onOpenBookings,
  onOpenExplore,
  onOpenGateAccess,
  onUpdateProfile,
  onChangePassword,
  onSignOut,
}: {
  backendEnabled: boolean;
  user: ApiUser | null;
  bookingCount: number;
  bookings: Booking[];
  notifications: DashboardNotification[];
  busy: boolean;
  error: string;
  onAuthenticate: (mode: AuthMode, role: UserRole, name: string, email: string, password: string) => Promise<void>;
  onOpenBookings: () => void;
  onOpenExplore: () => void;
  onOpenGateAccess: () => void;
  onUpdateProfile: (name: string, email: string) => Promise<void>;
  onChangePassword: (currentPassword: string, newPassword: string) => Promise<void>;
  onSignOut: () => void;
}) {
  const { width } = useWindowDimensions();
  const isWideWeb = Platform.OS === 'web' && width >= 900;
  const [mode, setMode] = useState<AuthMode>('login');
  const [role, setRole] = useState<UserRole>('user');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [panel, setPanel] = useState<DashboardPanel>(null);
  const [profileName, setProfileName] = useState(user?.name ?? '');
  const [profileEmail, setProfileEmail] = useState(user?.email ?? '');
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [actionBusy, setActionBusy] = useState(false);
  const [actionError, setActionError] = useState('');
  const [actionMessage, setActionMessage] = useState('');

  const saveProfile = async () => {
    setActionError('');
    setActionMessage('');
    setActionBusy(true);
    try {
      await onUpdateProfile(profileName.trim(), profileEmail.trim());
      setActionMessage('Your profile was updated.');
    } catch (requestError) {
      setActionError(requestError instanceof Error ? requestError.message : 'Unable to update your profile.');
    } finally {
      setActionBusy(false);
    }
  };

  const savePassword = async () => {
    setActionError('');
    setActionMessage('');
    if (newPassword !== confirmPassword) {
      setActionError('The new passwords do not match.');
      return;
    }
    setActionBusy(true);
    try {
      await onChangePassword(currentPassword, newPassword);
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      setActionMessage('Your password was changed.');
    } catch (requestError) {
      setActionError(requestError instanceof Error ? requestError.message : 'Unable to change your password.');
    } finally {
      setActionBusy(false);
    }
  };

  if (!backendEnabled) {
    return (
      <ScrollView contentContainerStyle={[styles.container, isWideWeb && styles.wideContainer]}>
        <View style={styles.hero}>
          <Text style={styles.heroEyebrow}>PARKWISE ACCOUNT</Text>
          <Text style={styles.heroTitle}>Your parking, all in one place.</Text>
          <Text style={styles.heroCopy}>Connect the service to sign in and manage your parking.</Text>
        </View>
        <Text style={styles.eyebrow}>ACCOUNT ACCESS</Text>
        <Text style={styles.title}>Connect your account</Text>
        <View style={styles.emptyCard}>
          <Text style={styles.emptyTitle}>No account or sample profile is loaded.</Text>
          <Text style={styles.emptyCopy}>Configure the PHP API and database to enable User, Admin, and Attendant sign-in.</Text>
        </View>
      </ScrollView>
    );
  }

  if (!user) {
    const submit = () => {
      void onAuthenticate(mode, role, name, email, password).catch(() => undefined);
    };
    const authForm = (
      <View style={[styles.authCard, isWideWeb && styles.authCardDesktop]}>
        <Text style={styles.cardHeading}>Continue as</Text>
        <View style={[styles.roleList, isWideWeb && styles.roleListWide]}>
          {roles.map((item) => (
            <Pressable key={item.value} accessibilityRole="button" accessibilityState={{ selected: role === item.value }} onPress={() => {
              setRole(item.value);
              if (item.value !== 'user') setMode('login');
            }} style={[styles.roleOption, isWideWeb && styles.roleOptionDesktop, role === item.value && styles.selectedRole]}>
              <View style={[styles.roleMark, role === item.value && styles.selectedRoleMark]}><Text style={[styles.roleMarkText, role === item.value && styles.selectedRoleMarkText]}>{item.mark}</Text></View>
              <View style={styles.roleCopy}><Text style={[styles.roleName, role === item.value && styles.selectedRoleText]}>{item.label}</Text><Text style={styles.roleCaption}>{item.caption}</Text></View>
              <View style={[styles.roleRadio, role === item.value && styles.selectedRadio]}>{role === item.value ? <View style={styles.radioDot} /> : null}</View>
            </Pressable>
          ))}
        </View>
        {role === 'user' ? (
          <View style={styles.modeTabs}>
            <Pressable onPress={() => setMode('login')} style={[styles.modeTab, mode === 'login' && styles.activeModeTab]}><Text style={[styles.modeText, mode === 'login' && styles.activeModeText]}>Sign in</Text></Pressable>
            <Pressable onPress={() => setMode('register')} style={[styles.modeTab, mode === 'register' && styles.activeModeTab]}><Text style={[styles.modeText, mode === 'register' && styles.activeModeText]}>Create account</Text></Pressable>
          </View>
        ) : (
          <Text style={styles.privilegedNote}>Admin and attendant accounts must be created or assigned by an administrator.</Text>
        )}
        {mode === 'register' && role === 'user' && <AuthField label="NAME" value={name} onChangeText={setName} placeholder="Your name" />}
        <AuthField label="EMAIL" value={email} onChangeText={setEmail} placeholder="you@example.com" keyboardType="email-address" />
        <AuthField label="PASSWORD" value={password} onChangeText={setPassword} placeholder="Enter your password" secureTextEntry />
        {error ? <Text accessibilityRole="alert" style={styles.error}>{error}</Text> : null}
        <Pressable disabled={busy} onPress={submit} style={[styles.submit, busy && styles.disabled]}><Text style={styles.submitText}>{busy ? 'Please wait…' : mode === 'login' ? `Sign in as ${roles.find((item) => item.value === role)?.label}` : 'Create user account'}</Text></Pressable>
        <Text style={styles.authNote}>Your role is checked against the account stored by the server.</Text>
      </View>
    );

    if (isWideWeb) {
      return (
        <ScrollView contentContainerStyle={[styles.container, styles.wideContainer, styles.authPageContainer]} keyboardShouldPersistTaps="handled">
          <View style={styles.authDesktopLayout}>
            <View style={styles.authIntroPanel}>
              <View style={styles.authBrandMark}><Text style={styles.authBrandMarkText}>P</Text></View>
              <Text style={styles.authEyebrow}>PARKWISE ACCOUNT</Text>
              <Text style={styles.authHeadline}>Your parking, all in one place.</Text>
              <Text style={styles.authIntroCopy}>Find verified parking, manage reservations and access role-specific workspace tools.</Text>
              <View style={styles.authFeatureList}>
                <Text style={styles.authFeature}>✓  Verified parking locations</Text>
                <Text style={styles.authFeature}>✓  Secure booking access</Text>
                <Text style={styles.authFeature}>✓  Role-based dashboards</Text>
              </View>
            </View>
            <View style={styles.authDesktopForm}>
              <Text style={styles.authDesktopTitle}>{mode === 'login' ? 'Welcome back' : 'Create your account'}</Text>
              <Text style={styles.authDesktopSubtitle}>{mode === 'login' ? 'Sign in to continue to your workspace.' : 'Register as a Parkwise driver.'}</Text>
              {authForm}
            </View>
          </View>
        </ScrollView>
      );
    }

    return (
      <ScrollView contentContainerStyle={[styles.container, isWideWeb && styles.wideContainer]} keyboardShouldPersistTaps="handled">
        <View style={styles.hero}>
          <Text style={styles.heroEyebrow}>PARKWISE ACCOUNT</Text>
          <Text style={styles.heroTitle}>Your parking, all in one place.</Text>
          <Text style={styles.heroCopy}>Choose your workspace to continue.</Text>
        </View>
        <Text style={styles.eyebrow}>SECURE ROLE-BASED ACCESS</Text>
        <Text style={styles.title}>{mode === 'login' ? 'Sign in' : 'Create a user account'}</Text>
        <Text style={styles.subtitle}>Sign in with the role assigned to your account.</Text>
        {authForm}
      </ScrollView>
    );
  }

  const initials = user.name.split(/\s+/).map((part) => part[0]).join('').slice(0, 2).toUpperCase();
  const roleName = roles.find((item) => item.value === user.role)?.label ?? 'User';
  const openPanel = (nextPanel: DashboardPanel) => {
    setActionError('');
    setActionMessage('');
    setPanel((current) => current === nextPanel ? null : nextPanel);
  };
  const accountPanel = () => {
    if (!panel) return null;
    return (
      <View style={styles.panel}>
        <View style={styles.panelHeading}>
          <Text style={styles.panelTitle}>{panel === 'profile' ? 'Edit profile' : panel === 'payments' ? 'Payment history' : panel === 'notifications' ? 'Notifications' : panel === 'password' ? 'Change password' : panel === 'settings' ? 'Admin settings' : 'Help & support'}</Text>
          <Pressable accessibilityRole="button" onPress={() => openPanel(null)} style={styles.closePanel}><Text style={styles.closePanelText}>Close</Text></Pressable>
        </View>
        {panel === 'profile' ? (
          <>
            <AuthField label="NAME" value={profileName} onChangeText={setProfileName} placeholder="Your name" />
            <AuthField label="EMAIL" value={profileEmail} onChangeText={setProfileEmail} placeholder="you@example.com" keyboardType="email-address" />
            <ActionFeedback error={actionError} message={actionMessage} />
            <Pressable accessibilityRole="button" disabled={actionBusy} onPress={() => void saveProfile()} style={[styles.submit, actionBusy && styles.disabled]}><Text style={styles.submitText}>{actionBusy ? 'Saving…' : 'Save profile'}</Text></Pressable>
          </>
        ) : null}
        {panel === 'password' ? (
          <>
            <AuthField label="CURRENT PASSWORD" value={currentPassword} onChangeText={setCurrentPassword} placeholder="Enter current password" secureTextEntry />
            <AuthField label="NEW PASSWORD" value={newPassword} onChangeText={setNewPassword} placeholder="At least 8 characters" secureTextEntry />
            <AuthField label="CONFIRM PASSWORD" value={confirmPassword} onChangeText={setConfirmPassword} placeholder="Repeat new password" secureTextEntry />
            <ActionFeedback error={actionError} message={actionMessage} />
            <Pressable accessibilityRole="button" disabled={actionBusy} onPress={() => void savePassword()} style={[styles.submit, actionBusy && styles.disabled]}><Text style={styles.submitText}>{actionBusy ? 'Updating…' : 'Update password'}</Text></Pressable>
          </>
        ) : null}
        {panel === 'settings' ? (
          <View style={styles.helpContent}>
            <HelpItem title="Admin account" copy="Update the administrator name and email from your profile settings." />
            <Pressable accessibilityRole="button" onPress={() => openPanel('profile')} style={styles.helpButton}><Text style={styles.helpButtonText}>Edit admin profile</Text></Pressable>
            <Pressable accessibilityRole="button" onPress={() => openPanel('password')} style={styles.helpButton}><Text style={styles.helpButtonText}>Change admin password</Text></Pressable>
            <HelpItem title="Server settings" copy="Payment mode is shown in Operations → Settings. Payment configuration and Razorpay credentials are managed in the backend .env file, never in the app." />
          </View>
        ) : null}
        {panel === 'payments' ? (
          bookings.length ? bookings.map((booking) => (
            <View key={booking.id} style={styles.historyRow}>
              <View style={styles.historyCopy}><Text style={styles.historyTitle}>{booking.spotName}</Text><Text style={styles.historyMeta}>{new Date(booking.startAt).toLocaleDateString()} · Booking #{booking.id}</Text></View>
              <View style={styles.historyAmount}><Text style={styles.historyPrice}>₹{booking.amount.toFixed(2)}</Text><Text style={styles.historyStatus}>{(booking.paymentStatus ?? 'unknown').replace('_', ' ')}</Text></View>
            </View>
          )) : <Text style={styles.panelCopy}>Payment records will appear here after you make a booking.</Text>
        ) : null}
        {panel === 'notifications' ? (
          notifications.length ? notifications.map((item, index) => (
            <View key={`${item.createdAt}-${index}`} style={styles.notificationRow}>
              <View style={styles.notificationDot} />
              <View style={styles.historyCopy}><Text style={styles.panelCopy}>{item.message}</Text><Text style={styles.historyMeta}>{new Date(item.createdAt).toLocaleString()}</Text></View>
            </View>
          )) : <Text style={styles.panelCopy}>You’re all caught up. New updates will appear here.</Text>
        ) : null}
        {panel === 'help' ? (
          <View style={styles.helpContent}>
            {user.role === 'attendant' ? (
              <>
                <HelpItem title="How do I record a vehicle entry?" copy="Open Gate Access, find the booking in your assigned-location queue or enter its code, verify the driver and bay, then record vehicle entry. Entry is allowed from 15 minutes before the booking start until its end time." />
                <HelpItem title="How do I record a vehicle exit?" copy="Find the checked-in booking and record vehicle exit when the vehicle leaves. This completes the booking and releases its bay." />
                <HelpItem title="Which bookings can I process?" copy="Only bookings at locations assigned to your attendant account can be viewed or updated. Ask an administrator to assign or change your location." />
              </>
            ) : user.role === 'admin' ? (
              <>
                <HelpItem title="Manage accounts and staff" copy="Use Operations to review user roles, manage attendant accounts, and assign attendants to verified parking locations." />
                <HelpItem title="Booking and revenue reports" copy="Filter recent bookings and export the full booking CSV. Revenue totals separate collected payments, refunds, pending payments, and bookings where no online payment was collected." />
                <HelpItem title="System settings" copy="Payment mode is controlled by the backend PAYMENTS_ENABLED setting. Keep payment credentials on the server and never enter secret keys in the app." />
              </>
            ) : (
              <>
                <HelpItem title="How do I book a parking space?" copy="Choose a Parkwise-verified location with spaces available, select a duration and confirm the reservation. Online payment is currently disabled; public map listings cannot be reserved." />
                <HelpItem title="Where can I find my booking code?" copy="Open My bookings and select your confirmed reservation. Show its 12-character gate code to the attendant." />
                <HelpItem title="Payment or refund issue?" copy="Check Payment history and the booking status first. For venue issues, contact the operator listed on your reservation; for account help, contact your Parkwise administrator with the booking ID." />
                <Pressable accessibilityRole="button" onPress={() => { setPanel(null); onOpenBookings(); }} style={styles.helpButton}><Text style={styles.helpButtonText}>Open my bookings</Text></Pressable>
              </>
            )}
          </View>
        ) : null}
      </View>
    );
  };
  return (
    <ScrollView contentContainerStyle={[styles.container, isWideWeb && styles.wideContainer]}>
      <View style={styles.hero}>
        <Text style={styles.heroEyebrow}>{user.role === 'user' ? 'DRIVER DASHBOARD' : user.role === 'attendant' ? 'ATTENDANT ACCOUNT' : 'ADMIN ACCOUNT'}</Text>
        <Text style={styles.heroTitle}>Welcome, {user.name.split(' ')[0]}.</Text>
        <Text style={styles.heroCopy}>{user.role === 'user' ? 'Find a verified space, manage bookings and get support.' : user.role === 'attendant' ? 'Manage your account and open Gate Access for arrivals, check-ins and exits.' : 'Manage your account settings and secure administrator access.'}</Text>
      </View>
      <Text style={styles.eyebrow}>{user.role === 'user' ? 'DRIVER WORKSPACE' : user.role === 'attendant' ? 'ATTENDANT WORKSPACE' : 'ADMIN WORKSPACE'}</Text>
      <Text style={styles.title}>{user.role === 'user' ? 'Your dashboard' : user.role === 'attendant' ? 'Attendant account' : 'Admin profile'}</Text>
      <View style={styles.profileCard}><View style={styles.avatar}><Text style={styles.avatarText}>{initials}</Text></View><Text style={styles.name}>{user.name}</Text><Text style={styles.email}>{user.email}</Text><View style={styles.member}><Text style={styles.memberText}>{roleName.toUpperCase()} ACCOUNT</Text></View></View>
      {user.role === 'user' ? (
        <>
          <View style={styles.stats}>
            <View><Text style={styles.statValue}>{bookingCount}</Text><Text style={styles.statLabel}>BOOKINGS</Text></View>
            <View style={styles.statDivider} />
            <View><Text style={styles.statValue}>{bookings.filter((booking) => booking.paymentStatus === 'paid').length}</Text><Text style={styles.statLabel}>PAID</Text></View>
            <View style={styles.statDivider} />
            <View><Text style={styles.statValue}>{notifications.length}</Text><Text style={styles.statLabel}>ALERTS</Text></View>
          </View>
          <Pressable accessibilityRole="button" onPress={onOpenExplore} style={({ pressed }) => [styles.bookingAction, pressed && styles.pressedAction]}>
            <View style={styles.bookingActionMark}><Text style={styles.bookingActionMarkText}>P</Text></View>
            <View style={styles.bookingActionCopy}><Text style={styles.bookingActionTitle}>Find & book parking</Text><Text style={styles.bookingActionSubtitle}>Search nearby operator-verified spaces</Text></View>
            <Text style={styles.bookingActionArrow}>→</Text>
          </Pressable>
          <View style={styles.dashboardGrid}>
            <DashboardAction mark="◉" title="Edit profile" copy="Update your name and email" selected={panel === 'profile'} onPress={() => openPanel('profile')} />
            <DashboardAction mark="▣" title="My bookings" copy={`${bookings.length} reservation${bookings.length === 1 ? '' : 's'}`} onPress={onOpenBookings} />
            <DashboardAction mark="₹" title="Payment history" copy="Review payment and refund status" selected={panel === 'payments'} onPress={() => openPanel('payments')} />
            <DashboardAction mark="♧" title="Notifications" copy={`${notifications.length} recent update${notifications.length === 1 ? '' : 's'}`} selected={panel === 'notifications'} onPress={() => openPanel('notifications')} />
            <DashboardAction mark="⌑" title="Change password" copy="Keep your account secure" selected={panel === 'password'} onPress={() => openPanel('password')} />
            <DashboardAction mark="?" title="Help & support" copy="Answers for booking and payment issues" selected={panel === 'help'} onPress={() => openPanel('help')} />
          </View>
          {accountPanel()}
          <Pressable accessibilityRole="button" onPress={onSignOut} style={styles.signOut}><Text style={styles.signOutText}>Sign out</Text></Pressable>
        </>
      ) : user.role === 'attendant' ? (
        <>
          <View style={styles.dashboardGrid}>
            <DashboardAction mark="▣" title="Gate access" copy="Assigned locations, arrivals, vehicle entry and exit" onPress={onOpenGateAccess} />
            <DashboardAction mark="◉" title="Edit profile" copy="Update your name and email" selected={panel === 'profile'} onPress={() => openPanel('profile')} />
            <DashboardAction mark="♧" title="Notifications" copy={`${notifications.length} recent update${notifications.length === 1 ? '' : 's'}`} selected={panel === 'notifications'} onPress={() => openPanel('notifications')} />
            <DashboardAction mark="⌑" title="Change password" copy="Keep your account secure" selected={panel === 'password'} onPress={() => openPanel('password')} />
            <DashboardAction mark="?" title="Help & support" copy="Gate procedures and account support" selected={panel === 'help'} onPress={() => openPanel('help')} />
          </View>
          {accountPanel()}
          <Pressable accessibilityRole="button" onPress={onSignOut} style={styles.signOut}><Text style={styles.signOutText}>Sign out</Text></Pressable>
        </>
      ) : user.role === 'admin' ? (
        <>
          <View style={styles.stats}><View><Text style={styles.statValue}>Administrator</Text><Text style={styles.statLabel}>ACCOUNT ROLE</Text></View></View>
          <View style={styles.dashboardGrid}>
            <DashboardAction mark="◉" title="Edit admin information" copy="Update your name and contact email" selected={panel === 'profile'} onPress={() => openPanel('profile')} />
            <DashboardAction mark="♧" title="Notifications" copy={`${notifications.length} recent update${notifications.length === 1 ? '' : 's'}`} selected={panel === 'notifications'} onPress={() => openPanel('notifications')} />
            <DashboardAction mark="⌑" title="Change password" copy="Secure administrator access" selected={panel === 'password'} onPress={() => openPanel('password')} />
            <DashboardAction mark="⚙" title="Settings" copy="Account security and server configuration guidance" selected={panel === 'settings'} onPress={() => openPanel('settings')} />
            <DashboardAction mark="?" title="Help & support" copy="Admin tools and reporting guidance" selected={panel === 'help'} onPress={() => openPanel('help')} />
          </View>
          {accountPanel()}
          <Pressable accessibilityRole="button" onPress={onSignOut} style={styles.signOut}><Text style={styles.signOutText}>Sign out</Text></Pressable>
        </>
      ) : (
        <>
          <View style={styles.stats}><View><Text style={styles.statValue}>{roleName}</Text><Text style={styles.statLabel}>ACCOUNT ROLE</Text></View></View>
          <Pressable accessibilityRole="button" onPress={onSignOut} style={styles.signOut}><Text style={styles.signOutText}>Sign out</Text></Pressable>
        </>
      )}
    </ScrollView>
  );
}

function AuthField({
  label,
  ...inputProps
}: {
  label: string;
  value: string;
  onChangeText: (value: string) => void;
  placeholder: string;
  keyboardType?: 'email-address';
  secureTextEntry?: boolean;
}) {
  return (
    <View style={styles.field}>
      <Text style={styles.fieldLabel}>{label}</Text>
      <TextInput
        {...inputProps}
        autoCapitalize={label.includes('EMAIL') || label.includes('PASSWORD') ? 'none' : 'words'}
        autoComplete={label === 'CURRENT PASSWORD' ? 'current-password' : label.includes('PASSWORD') ? 'new-password' : label === 'EMAIL' ? 'email' : 'name'}
        placeholderTextColor={theme.colors.muted}
        style={styles.input}
      />
    </View>
  );
}

function DashboardAction({
  mark,
  title,
  copy,
  selected = false,
  onPress,
}: {
  mark: string;
  title: string;
  copy: string;
  selected?: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected }}
      onPress={onPress}
      style={({ pressed }) => [styles.dashboardAction, selected && styles.selectedAction, pressed && styles.pressedAction]}
    >
      <View style={[styles.actionMark, selected && styles.selectedActionMark]}><Text style={[styles.actionMarkText, selected && styles.selectedActionMarkText]}>{mark}</Text></View>
      <Text style={styles.actionTitle}>{title}</Text>
      <Text style={styles.actionCopy}>{copy}</Text>
    </Pressable>
  );
}

function ActionFeedback({ error, message }: { error: string; message: string }) {
  if (!error && !message) return null;
  return <Text accessibilityRole="alert" style={error ? styles.error : styles.successMessage}>{error || message}</Text>;
}

function HelpItem({ title, copy }: { title: string; copy: string }) {
  return (
    <View style={styles.helpItem}>
      <Text style={styles.helpTitle}>{title}</Text>
      <Text style={styles.panelCopy}>{copy}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { padding: 20, paddingTop: 20, paddingBottom: 35 },
  wideContainer: { width: '100%', maxWidth: 1180, alignSelf: 'center', paddingHorizontal: 48, paddingTop: 28 },
  hero: { padding: 20, borderRadius: 22, backgroundColor: theme.colors.primaryDark, marginBottom: 23 },
  heroEyebrow: { color: '#B9E6D5', fontSize: 10, fontWeight: '800', letterSpacing: 1.2 },
  heroTitle: { color: theme.colors.white, fontSize: 25, lineHeight: 31, fontWeight: '800', marginTop: 13, maxWidth: 300 },
  heroCopy: { color: '#D5E7E1', fontSize: 13, lineHeight: 19, marginTop: 7 },
  eyebrow: { color: theme.colors.primary, fontSize: 10, fontWeight: '800', letterSpacing: 1.2 },
  title: { color: theme.colors.ink, fontSize: 28, lineHeight: 34, fontWeight: '800', marginTop: 7, marginBottom: 7 },
  subtitle: { color: theme.colors.muted, fontSize: 13, lineHeight: 19, marginBottom: 17 },
  authCard: { width: '100%', maxWidth: 760, alignSelf: 'center', padding: 17, backgroundColor: theme.colors.white, borderWidth: 1, borderColor: theme.colors.border, borderRadius: 18, shadowColor: '#153D32', shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.05, shadowRadius: 12, elevation: 2 },
  authPageContainer: { minHeight: 760, justifyContent: 'center', paddingTop: 36, paddingBottom: 36 },
  authDesktopLayout: { width: '100%', maxWidth: 1180, minHeight: 620, alignSelf: 'center', flexDirection: 'row', overflow: 'hidden', borderRadius: 24, borderWidth: 1, borderColor: theme.colors.border, backgroundColor: theme.colors.white, shadowColor: '#153D32', shadowOffset: { width: 0, height: 12 }, shadowOpacity: 0.08, shadowRadius: 28, elevation: 4 },
  authIntroPanel: { width: '42%', minHeight: 620, padding: 54, justifyContent: 'center', backgroundColor: theme.colors.primaryDark },
  authBrandMark: { width: 52, height: 52, borderRadius: 16, alignItems: 'center', justifyContent: 'center', backgroundColor: theme.colors.white, marginBottom: 34 },
  authBrandMarkText: { color: theme.colors.primary, fontSize: 31, fontWeight: '900' },
  authEyebrow: { color: '#B9E6D5', fontSize: 10, fontWeight: '800', letterSpacing: 1.3 },
  authHeadline: { maxWidth: 380, color: theme.colors.white, fontSize: 42, lineHeight: 50, fontWeight: '800', letterSpacing: -1, marginTop: 14 },
  authIntroCopy: { maxWidth: 390, color: '#D5E7E1', fontSize: 15, lineHeight: 24, marginTop: 16 },
  authFeatureList: { gap: 10, marginTop: 28 },
  authFeature: { color: theme.colors.white, fontSize: 13, fontWeight: '700' },
  authDesktopForm: { flex: 1, justifyContent: 'center', paddingHorizontal: 48, paddingVertical: 38 },
  authDesktopTitle: { color: theme.colors.ink, fontSize: 30, lineHeight: 36, fontWeight: '800' },
  authDesktopSubtitle: { color: theme.colors.muted, fontSize: 13, lineHeight: 19, marginTop: 6, marginBottom: 22 },
  authCardDesktop: { maxWidth: '100%', alignSelf: 'stretch', padding: 0, borderWidth: 0, borderRadius: 0, shadowOpacity: 0, elevation: 0 },
  cardHeading: { color: theme.colors.ink, fontSize: 15, fontWeight: '800', marginBottom: 11 },
  roleList: { gap: 9, marginBottom: 17 },
  roleListWide: { flexDirection: 'row', flexWrap: 'wrap' },
  roleOption: { minHeight: 68, flex: 1, minWidth: 220, flexDirection: 'row', alignItems: 'center', borderWidth: 1, borderColor: theme.colors.border, borderRadius: 13, paddingHorizontal: 12, paddingVertical: 10 },
  roleOptionDesktop: { minWidth: 0, maxWidth: '33.333%', paddingHorizontal: 10 },
  selectedRole: { backgroundColor: theme.colors.softGreen, borderColor: theme.colors.primary },
  roleMark: { width: 42, height: 42, borderRadius: 13, backgroundColor: theme.colors.canvas, alignItems: 'center', justifyContent: 'center' },
  selectedRoleMark: { backgroundColor: theme.colors.primary },
  roleMarkText: { color: theme.colors.secondaryInk, fontSize: 12, fontWeight: '900' },
  selectedRoleMarkText: { color: theme.colors.white },
  roleRadio: { width: 20, height: 20, borderRadius: 10, borderWidth: 1.5, borderColor: theme.colors.border, alignItems: 'center', justifyContent: 'center', marginLeft: 'auto' },
  selectedRadio: { borderColor: theme.colors.primary },
  radioDot: { width: 10, height: 10, borderRadius: 5, backgroundColor: theme.colors.primary },
  roleCopy: { flex: 1, marginLeft: 12 },
  roleName: { color: theme.colors.ink, fontSize: 14, fontWeight: '800' },
  selectedRoleText: { color: theme.colors.primaryDark },
  roleCaption: { color: theme.colors.muted, fontSize: 11, marginTop: 4 },
  modeTabs: { flexDirection: 'row', backgroundColor: theme.colors.canvas, borderRadius: 11, padding: 4, marginBottom: 17 },
  modeTab: { flex: 1, alignItems: 'center', paddingVertical: 11, borderRadius: 8 },
  activeModeTab: { backgroundColor: theme.colors.white },
  modeText: { color: theme.colors.muted, fontWeight: '700', fontSize: 13 },
  activeModeText: { color: theme.colors.primary, fontWeight: '800' },
  privilegedNote: { color: theme.colors.secondaryInk, backgroundColor: theme.colors.softBlue, borderRadius: 11, padding: 12, fontSize: 12, lineHeight: 18, marginBottom: 15 },
  field: { marginBottom: 14 },
  fieldLabel: { color: theme.colors.secondaryInk, fontWeight: '800', fontSize: 10, letterSpacing: 0.7, marginBottom: 7 },
  input: { height: 48, borderRadius: 11, borderWidth: 1, borderColor: theme.colors.border, paddingHorizontal: 13, color: theme.colors.ink, fontSize: 14 },
  error: { color: theme.colors.danger, fontSize: 12, lineHeight: 18, marginTop: 1, marginBottom: 10 },
  submit: { minHeight: 49, borderRadius: 12, alignItems: 'center', justifyContent: 'center', backgroundColor: theme.colors.primary, marginTop: 3 },
  disabled: { opacity: 0.65 },
  submitText: { color: theme.colors.white, fontSize: 14, fontWeight: '800' },
  authNote: { color: theme.colors.muted, fontSize: 11, lineHeight: 17, marginTop: 13, textAlign: 'center' },
  emptyCard: { borderWidth: 1, borderColor: theme.colors.border, borderRadius: 16, backgroundColor: theme.colors.white, padding: 18, marginTop: 4 },
  emptyTitle: { color: theme.colors.ink, fontWeight: '800', fontSize: 14 },
  emptyCopy: { color: theme.colors.muted, fontSize: 12, lineHeight: 18, marginTop: 7 },
  profileCard: { alignItems: 'center', padding: 22, borderRadius: 18, backgroundColor: theme.colors.white, borderWidth: 1, borderColor: theme.colors.border, marginTop: 3 },
  avatar: { width: 68, height: 68, borderRadius: 34, backgroundColor: theme.colors.softPeach, alignItems: 'center', justifyContent: 'center' },
  avatarText: { color: theme.colors.ink, fontSize: 19, fontWeight: '800' },
  name: { color: theme.colors.ink, fontWeight: '800', fontSize: 19, marginTop: 12 },
  email: { color: theme.colors.muted, fontSize: 13, marginTop: 4 },
  member: { backgroundColor: theme.colors.softGreen, borderRadius: 12, paddingHorizontal: 11, paddingVertical: 7, marginTop: 13 },
  memberText: { color: theme.colors.primary, fontSize: 10, letterSpacing: 0.8, fontWeight: '800' },
  stats: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-around', backgroundColor: theme.colors.white, borderRadius: 16, paddingVertical: 17, marginTop: 12, borderWidth: 1, borderColor: theme.colors.border },
  statValue: { color: theme.colors.ink, fontWeight: '800', fontSize: 16, textAlign: 'center' },
  statLabel: { color: theme.colors.muted, fontWeight: '700', fontSize: 9, marginTop: 5 },
  statDivider: { width: 1, height: 32, backgroundColor: theme.colors.border },
  bookingAction: { minHeight: 76, flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14, marginTop: 13, borderRadius: 16, backgroundColor: theme.colors.primaryDark },
  bookingActionMark: { width: 42, height: 42, borderRadius: 13, alignItems: 'center', justifyContent: 'center', backgroundColor: theme.colors.white },
  bookingActionMarkText: { color: theme.colors.primary, fontSize: 22, fontWeight: '900' },
  bookingActionCopy: { flex: 1 },
  bookingActionTitle: { color: theme.colors.white, fontSize: 15, fontWeight: '800' },
  bookingActionSubtitle: { color: '#D5E7E1', fontSize: 11, lineHeight: 16, marginTop: 3 },
  bookingActionArrow: { color: theme.colors.white, fontSize: 21, fontWeight: '700' },
  dashboardGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 12, marginTop: 14 },
  dashboardAction: { flexBasis: '31%', flexGrow: 1, minWidth: 180, minHeight: 134, padding: 15, borderRadius: 16, borderWidth: 1, borderColor: theme.colors.border, backgroundColor: theme.colors.white },
  selectedAction: { borderColor: theme.colors.primary, backgroundColor: theme.colors.softGreen },
  pressedAction: { opacity: 0.8 },
  actionMark: { width: 36, height: 36, borderRadius: 11, backgroundColor: theme.colors.softGreen, alignItems: 'center', justifyContent: 'center', marginBottom: 10 },
  selectedActionMark: { backgroundColor: theme.colors.primary },
  actionMarkText: { color: theme.colors.primary, fontSize: 18, fontWeight: '800' },
  selectedActionMarkText: { color: theme.colors.white },
  actionTitle: { color: theme.colors.ink, fontSize: 14, fontWeight: '800' },
  actionCopy: { color: theme.colors.muted, fontSize: 11, lineHeight: 16, marginTop: 4 },
  panel: { padding: 17, marginTop: 14, backgroundColor: theme.colors.white, borderWidth: 1, borderColor: theme.colors.border, borderRadius: 17 },
  panelHeading: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12 },
  panelTitle: { color: theme.colors.ink, fontSize: 16, fontWeight: '800' },
  closePanel: { paddingHorizontal: 10, paddingVertical: 7, borderRadius: 9, backgroundColor: theme.colors.canvas },
  closePanelText: { color: theme.colors.secondaryInk, fontSize: 11, fontWeight: '700' },
  historyRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12, paddingVertical: 12, borderTopWidth: 1, borderTopColor: theme.colors.border },
  historyCopy: { flex: 1 },
  historyTitle: { color: theme.colors.ink, fontSize: 13, fontWeight: '700' },
  historyMeta: { color: theme.colors.muted, fontSize: 10, marginTop: 4 },
  historyAmount: { alignItems: 'flex-end' },
  historyPrice: { color: theme.colors.ink, fontSize: 13, fontWeight: '800' },
  historyStatus: { color: theme.colors.primary, fontSize: 10, textTransform: 'capitalize', marginTop: 3 },
  notificationRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 10, paddingVertical: 11, borderTopWidth: 1, borderTopColor: theme.colors.border },
  notificationDot: { width: 8, height: 8, borderRadius: 4, backgroundColor: theme.colors.primary, marginTop: 5 },
  panelCopy: { color: theme.colors.secondaryInk, fontSize: 12, lineHeight: 18 },
  helpContent: { gap: 3 },
  helpItem: { paddingVertical: 11, borderTopWidth: 1, borderTopColor: theme.colors.border },
  helpTitle: { color: theme.colors.ink, fontSize: 12, fontWeight: '800', marginBottom: 4 },
  helpButton: { minHeight: 43, justifyContent: 'center', alignItems: 'center', borderRadius: 11, backgroundColor: theme.colors.softGreen, marginTop: 10 },
  helpButtonText: { color: theme.colors.primary, fontSize: 12, fontWeight: '800' },
  successMessage: { color: theme.colors.primary, fontSize: 12, lineHeight: 18, marginBottom: 10 },
  signOut: { marginTop: 18, alignItems: 'center', backgroundColor: theme.colors.white, borderColor: theme.colors.border, borderWidth: 1, borderRadius: 11, paddingVertical: 14 },
  signOutText: { color: theme.colors.danger, fontSize: 13, fontWeight: '800' },
});
