'use client';

import { useEffect, useState } from 'react';
import { AppProvider } from '../contexts/AppContext';
import { AuthProviderComponent } from '../contexts/AuthContext';
import { FilterProvider } from '../contexts/FilterContext';
import '../styles/globals.css';

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  // Estado para controlar se estamos no cliente
  const [mounted, setMounted] = useState(false);

  // Efeito para garantir que o tema seja aplicado corretamente
  // e para definir que agora estamos no cliente
  useEffect(() => {
    document.documentElement.classList.add('theme-light');
    setMounted(true);
  }, []);

  return (
    <html lang="pt-BR" suppressHydrationWarning>
      <head>
        <meta name="viewport" content="width=device-width, initial-scale=1" />
        <meta
          name="description"
          content="Dashboard do sistema ROBO para monitoramento de campanhas"
        />
        <link rel="icon" type="image/png" href="/Tyrant_Urf_Emote.png" />
        <link rel="apple-touch-icon" href="/Tyrant_Urf_Emote.png" />
        <title>ROBO | Dashboard</title>
      </head>
      <body>
        <AppProvider>
          <AuthProviderComponent>
            <FilterProvider>
              <div className="min-h-screen bg-gray-50">
                {/* Renderiza apenas quando estamos no cliente OU usa um fallback */}
                {mounted ? (
                  children
                ) : (
                  <div className="flex h-screen w-full items-center justify-center">
                    <div className="animate-spin rounded-full h-16 w-16 border-t-2 border-b-2 border-blue-500"></div>
                  </div>
                )}
              </div>
            </FilterProvider>
          </AuthProviderComponent>
        </AppProvider>
      </body>
    </html>
  );
}
