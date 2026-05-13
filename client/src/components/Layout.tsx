'use client';

import React from 'react';
import Image from 'next/image';
import { usePathname, useRouter } from 'next/navigation';
import AppFooter from './AppFooter';
import Sidebar from './Sidebar';
import { useAppContext } from '../contexts/AppContext';
import NotificationToast from './NotificationToast';
import LoadingScreen from './LoadingScreen';
import { useAuth } from '../contexts/AuthContext';

export default function Layout({ children }: { children: React.ReactNode }) {
  const { openSidebar, setOpenSidebar, notifications } = useAppContext();
  const { isAuthenticated, isCheckingAuth, user } = useAuth();
  const pathname = usePathname();
  const router = useRouter();
  const currentPath = pathname || '';
  const operatorAllowedPaths = ['/', '/dashboard', '/campanhas'];
  const isOperatorRouteBlocked =
    user?.role === 'operador' && !operatorAllowedPaths.includes(currentPath);

  React.useEffect(() => {
    if (!isCheckingAuth && !isAuthenticated && currentPath !== '/login') {
      router.replace('/login');
    }
  }, [currentPath, isAuthenticated, isCheckingAuth, router]);

  React.useEffect(() => {
    if (!isCheckingAuth && isAuthenticated && isOperatorRouteBlocked) {
      router.replace('/');
    }
  }, [isAuthenticated, isCheckingAuth, isOperatorRouteBlocked, router]);

  if (isCheckingAuth) {
    return <LoadingScreen message="Verificando acesso..." />;
  }

  if (!isAuthenticated && currentPath !== '/login') {
    return null;
  }

  if (isOperatorRouteBlocked) {
    return null;
  }

  return (
    <div className="flex h-screen bg-gray-100">
      {/* Sidebar renderizado uma única vez - responsividade controlada pelo próprio componente */}
      <Sidebar />

      {/* Overlay para fechar sidebar em telas pequenas */}
      {openSidebar && (
        <div
          className="fixed inset-0 bg-black bg-opacity-50 z-20 lg:hidden"
          onClick={() => setOpenSidebar(false)}
          aria-hidden="true"
        />
      )}

      {/* Main content */}
      <div className="flex flex-col flex-1 w-full ml-0 lg:ml-64 min-h-screen">
        {/* Mobile header */}
        <div className="lg:hidden bg-white shadow">
          <div className="px-4 py-3 flex items-center justify-between">
            <button
              onClick={() => setOpenSidebar(true)}
              className="text-gray-500 hover:text-gray-700 focus:outline-none focus:ring-2 focus:ring-inset focus:ring-blue-500"
              aria-expanded={openSidebar}
              aria-controls="sidebar"
              aria-label="Abrir menu"
            >
              <svg
                className="h-6 w-6"
                xmlns="http://www.w3.org/2000/svg"
                fill="none"
                viewBox="0 0 24 24"
                stroke="currentColor"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth="2"
                  d="M4 6h16M4 12h16M4 18h16"
                />
              </svg>
            </button>
            <div className="flex items-center gap-2 text-xl font-semibold text-gray-800">
              <Image
                src="/Tyrant_Urf_Emote.png"
                alt="ROBO"
                width={40}
                height={40}
                className="rounded object-contain"
                style={{ width: 'clamp(32px, 9vw, 40px)', height: 'auto' }}
                priority
              />
              <span>ROBO</span>
            </div>
          </div>
        </div>

        {/* Main content */}
        <main className="flex-1 overflow-y-auto p-4 pb-20">{children}</main>

        {/* Área de notificações */}
        <div className="fixed bottom-4 right-4 z-50 flex flex-col space-y-2 max-w-sm">
          {notifications &&
            notifications.map((notification) => (
              <NotificationToast
                key={notification.id}
                notification={notification}
              />
            ))}
        </div>
      </div>
      <AppFooter withSidebar />
    </div>
  );
}
