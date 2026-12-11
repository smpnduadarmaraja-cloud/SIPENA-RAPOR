import { onAuthStateChanged, type User } from 'firebase/auth';
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { BOOTSTRAP_ADMIN_EMAIL, INITIAL_SCHOOL_DEFAULTS } from '../config/constants';
import { auth, testConnection } from '../config/firebase';
import { recordAuditLog } from '../services/auditService';
import {
  bootstrapFirstAdministrator,
  checkBootstrapStatus,
  claimPendingInviteIfExists,
  fetchUserProfile,
  logoutCurrentUser,
  resolveEffectivePermissions,
} from '../services/authService';
import { fetchSchoolProfile } from '../services/schoolService';
import { fetchAppSettings } from '../services/settingsService';
import type { AppSettings, PermissionKey, SchoolProfile, UserProfile } from '../types';
import { formatReadableError } from '../utils/errorHandler';

export type AuthGateState =
  | 'LOADING'
  | 'UNAUTHENTICATED'
  | 'NEEDS_BOOTSTRAP'
  | 'UNREGISTERED'
  | 'INACTIVE_ACCOUNT'
  | 'AUTHENTICATED';

interface AuthContextValue {
  firebaseUser: User | null;
  profile: UserProfile | null;
  permissions: PermissionKey[];
  school: SchoolProfile;
  appSettings: AppSettings | null;
  gateState: AuthGateState;
  authError: string | null;
  connectionOffline: boolean;
  hasPermission: (perm: PermissionKey) => boolean;
  refreshSchool: () => Promise<void>;
  refreshSettings: () => Promise<void>;
  refreshProfile: () => Promise<void>;
  completeBootstrap: (fullName: string) => Promise<void>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

const FALLBACK_SCHOOL: SchoolProfile = {
  ...INITIAL_SCHOOL_DEFAULTS,
  createdBy: 'system',
  updatedBy: 'system',
};

export function AuthProvider({ children }: { children: ReactNode }) {
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [permissions, setPermissions] = useState<PermissionKey[]>([]);
  const [school, setSchool] = useState<SchoolProfile>(FALLBACK_SCHOOL);
  const [appSettings, setAppSettings] = useState<AppSettings | null>(null);
  const [gateState, setGateState] = useState<AuthGateState>('LOADING');
  const [authError, setAuthError] = useState<string | null>(null);
  const [connectionOffline, setConnectionOffline] = useState(false);

  const loginLoggedForSession = useRef<string | null>(null);

  const loadAuthorizedContext = useCallback(async (loadedProfile: UserProfile) => {
    const [perms, schoolDoc, settingsDoc] = await Promise.all([
      resolveEffectivePermissions(loadedProfile.role, loadedProfile.uid),
      fetchSchoolProfile().catch(() => null),
      fetchAppSettings().catch(() => null),
    ]);

    setPermissions(perms);
    if (schoolDoc) setSchool(schoolDoc);
    if (settingsDoc) setAppSettings(settingsDoc);
  }, []);

  const evaluateSignedInUser = useCallback(
    async (user: User | null) => {
      setAuthError(null);
      if (!user) {
        setFirebaseUser(null);
        setProfile(null);
        setPermissions([]);
        setSchool(FALLBACK_SCHOOL);
        setGateState('UNAUTHENTICATED');
        return;
      }

      setFirebaseUser(user);
      setGateState('LOADING');

      try {
        let userProfile = await fetchUserProfile(user.uid);

        if (!userProfile) {
          userProfile = await claimPendingInviteIfExists(user);
        }

        if (!userProfile) {
          const bootstrapped = await checkBootstrapStatus();
          const email = (user.email || '').toLowerCase();
          if (!bootstrapped && email === BOOTSTRAP_ADMIN_EMAIL && user.emailVerified) {
            setGateState('NEEDS_BOOTSTRAP');
            return;
          }
          setProfile(null);
          setGateState('UNREGISTERED');
          return;
        }

        setProfile(userProfile);

        if (userProfile.status !== 'ACTIVE') {
          setPermissions([]);
          setGateState('INACTIVE_ACCOUNT');
          return;
        }

        await loadAuthorizedContext(userProfile);
        setGateState('AUTHENTICATED');

        if (loginLoggedForSession.current !== user.uid) {
          loginLoggedForSession.current = user.uid;
          await recordAuditLog({
            actorUid: userProfile.uid,
            actorName: userProfile.fullName,
            actorRole: userProfile.role,
            actionType: 'LOGIN',
            targetCollection: 'users',
            targetId: userProfile.uid,
            summary: `Pengguna ${userProfile.fullName} (${userProfile.role}) berhasil masuk ke aplikasi.`,
            status: 'SUCCESS',
          });
        }
      } catch (err) {
        setAuthError(formatReadableError(err));
        setGateState('UNREGISTERED');
      }
    },
    [loadAuthorizedContext],
  );

  useEffect(() => {
    testConnection().then((res) => {
      if (!res.connected) {
        setConnectionOffline(true);
      }
    });

    const unsubscribe = onAuthStateChanged(auth, (user) => {
      void evaluateSignedInUser(user);
    });

    return () => unsubscribe();
  }, [evaluateSignedInUser]);

  // Pengelolaan batas waktu sesi tidak aktif
  useEffect(() => {
    if (gateState !== 'AUTHENTICATED' || !appSettings?.sessionTimeoutMinutes) return;
    const timeoutMs = Math.max(5, appSettings.sessionTimeoutMinutes) * 60 * 1000;
    let timer = window.setTimeout(() => {
      void logoutCurrentUser(profile);
    }, timeoutMs);

    const resetTimer = () => {
      window.clearTimeout(timer);
      timer = window.setTimeout(() => {
        void logoutCurrentUser(profile);
      }, timeoutMs);
    };

    window.addEventListener('pointerdown', resetTimer);
    window.addEventListener('keydown', resetTimer);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener('pointerdown', resetTimer);
      window.removeEventListener('keydown', resetTimer);
    };
  }, [gateState, appSettings?.sessionTimeoutMinutes, profile]);

  const hasPermission = useCallback(
    (perm: PermissionKey) => {
      if (!profile || profile.status !== 'ACTIVE') return false;
      if (profile.role === 'ADMINISTRATOR') return true;
      return permissions.includes(perm);
    },
    [profile, permissions],
  );

  const refreshSchool = useCallback(async () => {
    const doc = await fetchSchoolProfile();
    if (doc) setSchool(doc);
  }, []);

  const refreshSettings = useCallback(async () => {
    const doc = await fetchAppSettings();
    if (doc) setAppSettings(doc);
  }, []);

  const refreshProfile = useCallback(async () => {
    if (!firebaseUser) return;
    await evaluateSignedInUser(firebaseUser);
  }, [firebaseUser, evaluateSignedInUser]);

  const completeBootstrap = useCallback(
    async (fullName: string) => {
      if (!firebaseUser) return;
      const created = await bootstrapFirstAdministrator(firebaseUser, fullName);
      setProfile(created);
      await loadAuthorizedContext(created);
      setGateState('AUTHENTICATED');
    },
    [firebaseUser, loadAuthorizedContext],
  );

  const logout = useCallback(async () => {
    loginLoggedForSession.current = null;
    await logoutCurrentUser(profile);
  }, [profile]);

  return (
    <AuthContext.Provider
      value={{
        firebaseUser,
        profile,
        permissions,
        school,
        appSettings,
        gateState,
        authError,
        connectionOffline,
        hasPermission,
        refreshSchool,
        refreshSettings,
        refreshProfile,
        completeBootstrap,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth harus digunakan di dalam AuthProvider');
  return ctx;
}
