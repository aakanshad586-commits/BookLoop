import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from 'react';
import { dataService } from '../lib/dataService';
import type { AppNotification, Profile } from '../types';

interface AuthContextValue {
  user: Profile | null;
  loading: boolean;
  isSupabaseConfigured: boolean;
  notifications: AppNotification[];
  unreadCount: number;
  login: (email: string, password: string) => Promise<Profile>;
  register: (input: {
    name: string;
    email: string;
    password: string;
    college: string;
    branch: string;
    semester: number;
    bio?: string;
  }) => Promise<{ profile: Profile | null; confirmationRequired: boolean }>;
  logout: () => Promise<void>;
  updateProfile: (
    updates: Pick<Profile, 'name' | 'college' | 'branch' | 'semester' | 'bio'>,
  ) => Promise<Profile>;
  refreshUser: () => Promise<void>;
  refreshNotifications: () => Promise<void>;
  markNotificationRead: (notificationId: string) => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<Profile | null>(null);
  const [loading, setLoading] = useState(true);
  const [notifications, setNotifications] = useState<AppNotification[]>([]);

  const isSupabaseConfigured = dataService.isConfigured();

  const refreshNotifications = useCallback(
    async (targetUser?: Profile | null) => {
      const active = targetUser ?? user;
      if (!active) {
        setNotifications([]);
        return;
      }
      try {
        const list = await dataService.getNotificationsForUser(active.id);
        setNotifications(list);
      } catch {
        setNotifications([]);
      }
    },
    [user],
  );

  const refreshUser = useCallback(async () => {
    try {
      const profile = await dataService.getCurrentSessionProfile();
      setUser(profile);
      if (profile) {
        const list = await dataService.getNotificationsForUser(profile.id);
        setNotifications(list);
      } else {
        setNotifications([]);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void refreshUser();
  }, [refreshUser]);

  const login = async (email: string, password: string) => {
    const profile = await dataService.login(email, password);
    setUser(profile);
    await refreshNotifications(profile);
    return profile;
  };

  const register = async (input: {
    name: string;
    email: string;
    password: string;
    college: string;
    branch: string;
    semester: number;
    bio?: string;
  }) => {
    const res = await dataService.register(input);
    if (res.profile) {
      setUser(res.profile);
      await refreshNotifications(res.profile);
    }
    return res;
  };

  const logout = async () => {
    await dataService.logout();
    setUser(null);
    setNotifications([]);
  };

  const updateProfile = async (
    updates: Pick<Profile, 'name' | 'college' | 'branch' | 'semester' | 'bio'>,
  ) => {
    if (!user) throw new Error('You must be signed in to update your profile.');
    const updated = await dataService.updateProfile(user.id, updates);
    setUser(updated);
    return updated;
  };

  const markNotificationRead = async (notificationId: string) => {
    if (!user) return;
    await dataService.markNotificationRead(notificationId, user.id);
    setNotifications((prev) =>
      prev.map((n) => (n.id === notificationId ? { ...n, is_read: true } : n)),
    );
  };

  const unreadCount = notifications.filter((n) => !n.is_read).length;

  return (
    <AuthContext.Provider
      value={{
        user,
        loading,
        isSupabaseConfigured,
        notifications,
        unreadCount,
        login,
        register,
        logout,
        updateProfile,
        refreshUser,
        refreshNotifications: () => refreshNotifications(),
        markNotificationRead,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
