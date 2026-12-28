import { useEffect, useRef, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { autoLogin, me } from '@shared/api/auth';
import type { RootState } from '@shared/store';
import { logout, setLoggedIn } from '@shared/store/slices/authSlice';

/** Marca que esta pestaña ya tuvo sesión: después de "Cerrar sesión" no se vuelve a entrar solo. */
const YA_INGRESO_KEY = 'ligamatch_ya_ingreso';

type AuthInitProps = {
  children: React.ReactNode;
  /** Solo desarrollo: entrar con la cuenta de .env.local cuando no hay sesión. */
  ingresoAutomatico?: boolean;
};

/**
 * Validates the stored token on app load. If invalid/expired, clears auth state.
 * On success, refreshes user data from the API.
 */
export const AuthInit = ({ children, ingresoAutomatico = false }: AuthInitProps) => {
  const dispatch = useDispatch();
  const isLoggedIn = useSelector((state: RootState) => state.auth.isLoggedIn);
  // Con ingreso automático, las pantallas esperan: si no, el panel mandaría a /login antes de entrar.
  const [esperando, setEsperando] = useState(ingresoAutomatico);
  const primeraCarga = useRef(true);

  useEffect(() => {
    let cancelado = false;
    const token = isLoggedIn ? localStorage.getItem('ligamatch_token') : null;

    if (token) {
      sessionStorage.setItem(YA_INGRESO_KEY, '1');
      me()
        .then((user) => {
          if (cancelado) return;
          primeraCarga.current = false;
          dispatch(setLoggedIn({ token, user }));
          setEsperando(false);
        })
        .catch(() => {
          if (cancelado) return;
          // La sesión guardada venció: cuenta como no haber entrado todavía.
          if (primeraCarga.current) sessionStorage.removeItem(YA_INGRESO_KEY);
          else setEsperando(false);
          primeraCarga.current = false;
          dispatch(logout());
        });
    } else if (ingresoAutomatico && !sessionStorage.getItem(YA_INGRESO_KEY)) {
      primeraCarga.current = false;
      autoLogin()
        .then(({ token: nuevo, user, teamId }) => {
          if (!cancelado) dispatch(setLoggedIn({ token: nuevo, user: { ...user, teamId } }));
        })
        .catch((err: Error) => {
          console.warn('Ingreso automático: no se pudo entrar con la cuenta de .env.local.', err.message);
        })
        .finally(() => {
          if (!cancelado) setEsperando(false);
        });
    } else {
      setEsperando(false);
    }

    return () => {
      cancelado = true;
    };
  }, [dispatch, isLoggedIn, ingresoAutomatico]);

  return esperando ? null : <>{children}</>;
};
