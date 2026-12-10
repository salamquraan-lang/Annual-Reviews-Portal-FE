import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { authApi } from '../api/auth';
import { refreshSession, setAccessToken, setOnSessionLost } from '../api/client';
import type { Profile } from '../types/auth';
import { queryClient } from '../api/queryClient';

type Status = 'loading' | 'authenticated' | 'anonymous';
// Why the user is logged out, when they did it themselves: on this device or on all their devices.
export type LogoutReason = 'this-device' | 'all-devices' | null;

interface AuthContextValue {
	status: Status;
	user: Profile | null;
	// Set when the user logged out on purpose, so the next login starts at the home page.
	logoutReason: LogoutReason;
	login: (email: string, password: string) => Promise<Profile>;
	logout: () => Promise<void>;
	logoutAll: () => Promise<void>;
	reloadUser: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
	const [status, setStatus] = useState<Status>('loading');
	const [user, setUser] = useState<Profile | null>(null);
	const [logoutReason, setLogoutReason] = useState<LogoutReason>(null);

	const clear = useCallback(() => {
		queryClient.clear();
		setAccessToken(null);
		setUser(null);
		setStatus('anonymous');
	}, []);

	useEffect(() => {
		setOnSessionLost(clear);
		let cancelled = false;
		(async () => {
			const session = await refreshSession();
			if (!session) {
				if (!cancelled) clear();
				return;
			}
			try {
				const profile = await authApi.me();
				if (!cancelled) {
					setUser(profile);
					setStatus('authenticated');
				}
			} catch {
				if (!cancelled) clear();
			}
		})();
		return () => {
			cancelled = true;
			setOnSessionLost(null);
		};
	}, [clear]);

	const login = useCallback(async (email: string, password: string) => {
		const session = await authApi.login({ email, password });
		setAccessToken(session.accessToken);
		const profile = await authApi.me();
		setLogoutReason(null);
		setUser(profile);
		setStatus('authenticated');
		return profile;
	}, []);

	const logout = useCallback(async () => {
		try {
			await authApi.logout();
		} finally {
			setLogoutReason('this-device');
			clear();
		}
	}, [clear]);

	const logoutAll = useCallback(async () => {
		await authApi.logoutAll();
		setLogoutReason('all-devices');
		clear();
	}, [clear]);

	const reloadUser = useCallback(async () => {
		setUser(await authApi.me());
	}, []);

	const value = useMemo(
		() => ({ status, user, logoutReason, login, logout, logoutAll, reloadUser }),
		[status, user, logoutReason, login, logout, logoutAll, reloadUser],
	);
	return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
	const ctx = useContext(AuthContext);
	if (!ctx) throw new Error('useAuth must be used inside <AuthProvider>');
	return ctx;
}
