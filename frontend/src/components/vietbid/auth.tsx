import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';

export const AUTH_STORAGE_KEY = 'vietbid_user';

export interface VietBidUser {
  fullName: string;
  role: string;
  email: string;
  companyName: string;
  initials: string;
  loginAt: string;
}

export const DEMO_EXECUTIVE_USER: Omit<VietBidUser, 'loginAt'> = {
  fullName: 'Nguyễn Ngọc Kỳ',
  role: 'Giám đốc Đấu thầu',
  email: 'ky.nguyen@saoviet.vn',
  companyName: 'Công ty CP Công nghệ & Hạ tầng Số Sao Việt',
  initials: 'NK',
};

interface AuthContextValue {
  user: VietBidUser | null;
  authReady: boolean;
  loginDemo: () => VietBidUser;
  loginWithCredentials: (email: string) => VietBidUser;
  logout: () => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

function readStoredUser(): VietBidUser | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(AUTH_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<VietBidUser>;
    if (typeof parsed.fullName === 'string' && typeof parsed.email === 'string') {
      return {
        fullName: parsed.fullName,
        role: typeof parsed.role === 'string' ? parsed.role : DEMO_EXECUTIVE_USER.role,
        email: parsed.email,
        companyName:
          typeof parsed.companyName === 'string' ? parsed.companyName : DEMO_EXECUTIVE_USER.companyName,
        initials: typeof parsed.initials === 'string' ? parsed.initials : DEMO_EXECUTIVE_USER.initials,
        loginAt: typeof parsed.loginAt === 'string' ? parsed.loginAt : new Date().toISOString(),
      };
    }
  } catch {
    // Ignore malformed storage data
  }
  return null;
}

function persistUser(nextUser: VietBidUser): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(AUTH_STORAGE_KEY, JSON.stringify(nextUser));
  } catch {
    // Ignore storage quota errors
  }
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<VietBidUser | null>(null);
  const [authReady, setAuthReady] = useState(false);

  useEffect(() => {
    setUser(readStoredUser());
    setAuthReady(true);
  }, []);

  const loginDemo = useCallback((): VietBidUser => {
    const nextUser: VietBidUser = {
      ...DEMO_EXECUTIVE_USER,
      loginAt: new Date().toISOString(),
    };
    persistUser(nextUser);
    setUser(nextUser);
    return nextUser;
  }, []);

  const loginWithCredentials = useCallback((email: string): VietBidUser => {
    const cleanEmail = email.trim().toLowerCase();
    const nextUser: VietBidUser = {
      ...DEMO_EXECUTIVE_USER,
      email: cleanEmail || DEMO_EXECUTIVE_USER.email,
      loginAt: new Date().toISOString(),
    };
    persistUser(nextUser);
    setUser(nextUser);
    return nextUser;
  }, []);

  const logout = useCallback(() => {
    if (typeof window !== 'undefined') {
      try {
        window.localStorage.removeItem(AUTH_STORAGE_KEY);
      } catch {
        // Ignore storage removal errors
      }
    }
    setUser(null);
  }, []);

  return (
    <AuthContext.Provider
      value={{
        user,
        authReady,
        loginDemo,
        loginWithCredentials,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('AuthProvider missing');
  }
  return ctx;
}
