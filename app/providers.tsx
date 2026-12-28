"use client";

import "@shared/i18n";
import { AuthInit } from "@components/AuthInit";
import { store } from "@shared/store";
import { AppRouterCacheProvider } from "@mui/material-nextjs/v15-appRouter";
import { Suspense, useEffect, useState } from "react";
import { Provider } from "react-redux";

/**
 * Redux, sesión (token en localStorage) e idioma del navegador viven en el cliente:
 * las pantallas se dibujan después de montar para que no haya diferencias con el HTML del servidor.
 */
type ProvidersProps = { children: React.ReactNode; ingresoAutomatico: boolean };

export default function Providers({ children, ingresoAutomatico }: ProvidersProps) {
  const [montado, setMontado] = useState(false);
  useEffect(() => setMontado(true), []);
  return (
    <AppRouterCacheProvider>
      <Provider store={store}>
        <AuthInit ingresoAutomatico={ingresoAutomatico}>
          <Suspense fallback={null}>{montado ? children : null}</Suspense>
        </AuthInit>
      </Provider>
    </AppRouterCacheProvider>
  );
}
