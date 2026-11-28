// Who is logged in. The session token is kept in the phone's secure storage.
import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import * as SecureStore from 'expo-secure-store';
import { get, post, setToken, setUnauthorizedHandler } from './api';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [ready, setReady] = useState(false);

  const clear = useCallback(async () => {
    setToken(null);
    setUser(null);
    await SecureStore.deleteItemAsync('token').catch(() => {});
    await SecureStore.deleteItemAsync('user').catch(() => {});
  }, []);

  useEffect(() => {
    setUnauthorizedHandler(() => clear());
    (async () => {
      try {
        const tok = await SecureStore.getItemAsync('token');
        const cachedUser = await SecureStore.getItemAsync('user');
        if (tok) {
          setToken(tok);
          if (cachedUser) setUser(JSON.parse(cachedUser));
          // Refresh profile in the background (works offline with the cached user).
          get('/me')
            .then((r) => {
              setUser(r.user);
              SecureStore.setItemAsync('user', JSON.stringify(r.user)).catch(() => {});
            })
            .catch(() => {});
        }
      } finally {
        setReady(true);
      }
    })();
  }, [clear]);

  const finish = useCallback(async ({ token, user: u }) => {
    setToken(token);
    await SecureStore.setItemAsync('token', token);
    await SecureStore.setItemAsync('user', JSON.stringify(u));
    setUser(u);
  }, []);

  const value = useMemo(
    () => ({
      user,
      ready,
      login: async (email, password) => finish(await post('/auth/login', { email, password })),
      register: async (fields) => finish(await post('/auth/register', fields)),
      logout: async () => {
        await post('/auth/logout').catch(() => {});
        await clear();
      },
      updateUser: (u) => {
        setUser(u);
        SecureStore.setItemAsync('user', JSON.stringify(u)).catch(() => {});
      },
    }),
    [user, ready, finish, clear],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export const useAuth = () => useContext(AuthContext);
