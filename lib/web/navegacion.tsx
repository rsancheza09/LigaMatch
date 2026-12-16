'use client';

/**
 * Navegación de la web sobre el enrutador de Next.js (App Router), con la misma forma que react-router-dom
 * (`useNavigate`, `useLocation`, `useParams`, `useSearchParams`, `Link`) para no reescribir cada pantalla.
 *
 * El "state" de navegación (p. ej. la sección del panel) se guarda por ruta en sessionStorage:
 * sobrevive a recargar la página, como en react-router.
 */
import NextLink from 'next/link';
import {
  useParams as useNextParams,
  usePathname,
  useRouter,
  useSearchParams as useNextSearchParams,
} from 'next/navigation';
import { type AnchorHTMLAttributes, forwardRef, type ReactNode, useCallback, useMemo, useSyncExternalStore } from 'react';

const CLAVE = 'ligamatch_nav_state';
type Estados = Record<string, unknown>;

let estados: Estados | null = null;
let version = 0;
const oyentes = new Set<() => void>();

function leerEstados(): Estados {
  if (estados) return estados;
  try {
    estados = JSON.parse(sessionStorage.getItem(CLAVE) ?? '{}') as Estados;
  } catch {
    estados = {};
  }
  return estados;
}

function guardarEstado(pathname: string, state: unknown) {
  const todos = { ...leerEstados() };
  if (state === undefined) delete todos[pathname];
  else todos[pathname] = state;
  estados = todos;
  try {
    sessionStorage.setItem(CLAVE, JSON.stringify(todos));
  } catch {
    /* sin sessionStorage (modo privado): queda solo en memoria */
  }
  version += 1;
  oyentes.forEach((o) => o());
}

const suscribir = (o: () => void) => {
  oyentes.add(o);
  return () => oyentes.delete(o);
};

export type To = string | { pathname?: string; search?: string; hash?: string };
export type NavigateOptions = { replace?: boolean; state?: unknown };

const aTexto = (to: To) => (typeof to === 'string' ? to : `${to.pathname ?? ''}${to.search ?? ''}${to.hash ?? ''}`);
const rutaDe = (href: string) => href.split(/[?#]/)[0] || '/';

export function useNavigate() {
  const router = useRouter();
  const pathname = usePathname();
  return useCallback(
    (to: To | number, options: NavigateOptions = {}) => {
      if (typeof to === 'number') {
        window.history.go(to);
        return;
      }
      const href = aTexto(to);
      const destino = href.startsWith('/') ? rutaDe(href) : pathname;
      guardarEstado(destino, options.state);
      if (options.replace) router.replace(href || pathname);
      else router.push(href || pathname);
    },
    [router, pathname],
  );
}

export function useLocation() {
  const pathname = usePathname();
  const params = useNextSearchParams();
  const v = useSyncExternalStore(suscribir, () => version, () => 0);
  return useMemo(() => {
    const search = params.toString();
    const state = typeof window === 'undefined' ? undefined : leerEstados()[pathname];
    return { pathname, search: search ? `?${search}` : '', hash: '', state, key: String(v) };
  }, [pathname, params, v]);
}

export function useParams<T extends Record<string, string | undefined> = Record<string, string | undefined>>(): T {
  return (useNextParams() ?? {}) as T;
}

type SetSearchParams = (
  valor: URLSearchParams | Record<string, string> | ((prev: URLSearchParams) => URLSearchParams),
  opciones?: { replace?: boolean },
) => void;

export function useSearchParams(): [URLSearchParams, SetSearchParams] {
  const actuales = useNextSearchParams();
  const router = useRouter();
  const pathname = usePathname();
  const params = useMemo(() => new URLSearchParams(actuales.toString()), [actuales]);
  const set = useCallback<SetSearchParams>(
    (valor, opciones = {}) => {
      const sig = typeof valor === 'function' ? valor(new URLSearchParams(window.location.search)) : new URLSearchParams(valor);
      const q = sig.toString();
      const href = q ? `${pathname}?${q}` : pathname;
      if (opciones.replace) router.replace(href, { scroll: false });
      else router.push(href, { scroll: false });
    },
    [router, pathname],
  );
  return [params, set];
}

type LinkProps = Omit<AnchorHTMLAttributes<HTMLAnchorElement>, 'href'> & {
  to: To;
  replace?: boolean;
  state?: unknown;
  children?: ReactNode;
};

export const Link = forwardRef<HTMLAnchorElement, LinkProps>(function Link({ to, replace, state, onClick, ...resto }, ref) {
  const href = aTexto(to);
  return (
    <NextLink
      ref={ref}
      href={href}
      replace={replace}
      onClick={(e) => {
        if (state !== undefined) guardarEstado(rutaDe(href), state);
        onClick?.(e);
      }}
      {...resto}
    />
  );
});
