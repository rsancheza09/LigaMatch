import { createSlice } from '@reduxjs/toolkit';

const AUTH_KEY = 'ligamatch_auth';
const TOKEN_KEY = 'ligamatch_token';
const USER_KEY = 'ligamatch_user';
/** Sesión del super admin mientras ve la app como otra persona. */
const PROPIA_KEY = 'ligamatch_sesion_propia';

export type AuthUser = {
  id: string;
  email: string;
  name?: string;
  plan?: 'free' | 'pro' | 'fullPro';
  isSuperAdmin?: boolean;
  roles?: string[];
  /** El super admin está viendo la app como esta cuenta. */
  viewingAs?: boolean;
  teamId?: string;
};

function getStoredUser(): AuthUser | null {
  if (typeof window === 'undefined') return null;
  try {
    const stored = localStorage.getItem(USER_KEY);
    return stored ? (JSON.parse(stored) as AuthUser) : null;
  } catch {
    return null;
  }
}

function getInitialAuth(): boolean {
  if (typeof window === 'undefined') return false;
  return !!localStorage.getItem(TOKEN_KEY);
}

export const authSlice = createSlice({
  name: 'auth',
  initialState: {
    isLoggedIn: getInitialAuth(),
    user: getStoredUser() as AuthUser | null,
  },
  reducers: {
    setLoggedIn: (
      state,
      action: {
        payload: { token: string; user: AuthUser };
      }
    ) => {
      state.isLoggedIn = true;
      state.user = action.payload.user;
      if (typeof window !== 'undefined') {
        localStorage.setItem(AUTH_KEY, 'true');
        localStorage.setItem(TOKEN_KEY, action.payload.token);
        localStorage.setItem(USER_KEY, JSON.stringify(action.payload.user));
      }
    },
    logout: (state) => {
      state.isLoggedIn = false;
      state.user = null;
      if (typeof window !== 'undefined') {
        localStorage.removeItem(AUTH_KEY);
        localStorage.removeItem(TOKEN_KEY);
        localStorage.removeItem(USER_KEY);
        localStorage.removeItem(PROPIA_KEY);
      }
    },
    updateUser: (state, action: { payload: Partial<AuthUser> }) => {
      if (state.user) {
        state.user = { ...state.user, ...action.payload };
        if (typeof window !== 'undefined') {
          localStorage.setItem(USER_KEY, JSON.stringify(state.user));
        }
      }
    },
  },
});

export const { setLoggedIn, logout, updateUser } = authSlice.actions;

/** Cambia a la sesión de otra cuenta y guarda la propia. La página se recarga para no dejar datos del perfil anterior. */
export function empezarVerComo(sesion: { token: string; user: AuthUser }, ruta = '/dashboard'): void {
  localStorage.setItem(PROPIA_KEY, JSON.stringify({ token: localStorage.getItem(TOKEN_KEY), user: getStoredUser() }));
  localStorage.setItem(TOKEN_KEY, sesion.token);
  localStorage.setItem(USER_KEY, JSON.stringify(sesion.user));
  window.location.assign(ruta);
}

/** Vuelve a la sesión del super admin. Devuelve false si no hay ninguna guardada. */
export function volverASesionPropia(): boolean {
  const guardada = localStorage.getItem(PROPIA_KEY);
  if (!guardada) return false;
  const { token, user } = JSON.parse(guardada) as { token: string; user: AuthUser };
  localStorage.removeItem(PROPIA_KEY);
  localStorage.setItem(TOKEN_KEY, token);
  localStorage.setItem(USER_KEY, JSON.stringify(user));
  window.location.assign('/dashboard');
  return true;
}
