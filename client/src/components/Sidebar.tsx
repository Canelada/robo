'use client';

import React, { useEffect } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useAppContext } from '../contexts/AppContext';
import { useAuth } from '../contexts/AuthContext';

// Interface para padronizar os itens do menu
interface MenuItem {
  path: string;
  label: string;
  icon: React.ReactNode; // Alterado de JSX.Element para React.ReactNode
  roles?: string[];
}

export default function Sidebar() {
  const pathname = usePathname();
  const { openSidebar, setOpenSidebar } = useAppContext();
  const { logout, user } = useAuth();

  // Fechar o sidebar ao mudar de rota em telas pequenas
  useEffect(() => {
    if (window.innerWidth < 1024) {
      setOpenSidebar(false);
    }
  }, [pathname, setOpenSidebar]);

  // Lista de itens do menu para facilitar a manutenção
  const menuItems: MenuItem[] = [
    {
      path: '/',
      label: 'Dashboard',
      icon: (
        <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 20 20">
          <path d="M10.707 2.293a1 1 0 00-1.414 0l-7 7a1 1 0 001.414 1.414L4 10.414V17a1 1 0 001 1h2a1 1 0 001-1v-2a1 1 0 011-1h2a1 1 0 011 1v2a1 1 0 001 1h2a1 1 0 001-1v-6.586l.293.293a1 1 0 001.414-1.414l-7-7z"></path>
        </svg>
      ),
    },
    {
      path: '/campanhas',
      label: 'Campanhas',
      icon: (
        <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 20 20">
          <path d="M8.707 7.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l2-2a1 1 0 00-1.414-1.414L11 7.586V3a1 1 0 10-2 0v4.586l-.293-.293z"></path>
          <path d="M3 5a2 2 0 012-2h1a1 1 0 010 2H5v7h2l1 2h4l1-2h2V5h-1a1 1 0 110-2h1a2 2 0 012 2v10a2 2 0 01-2 2H5a2 2 0 01-2-2V5z"></path>
        </svg>
      ),
    },
    {
      path: '/admin',
      label: 'Administração',
      roles: ['admin'],
      icon: (
        <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 20 20">
          <path
            fillRule="evenodd"
            d="M11.49 3.17c-.38-1.56-2.6-1.56-2.98 0a1.532 1.532 0 01-2.286.948c-1.372-.836-2.942.734-2.106 2.106.54.886.061 2.042-.947 2.287-1.561.379-1.561 2.6 0 2.978a1.532 1.532 0 01.947 2.287c-.836 1.372.734 2.942 2.106 2.106a1.532 1.532 0 012.287.947c.379 1.561 2.6 1.561 2.978 0a1.533 1.533 0 012.287-.947c1.372.836 2.942-.734 2.106-2.106a1.533 1.533 0 01.947-2.287c1.561-.379 1.561-2.6 0-2.978a1.532 1.532 0 01-.947-2.287c.836-1.372-.734-2.942-2.106-2.106a1.532 1.532 0 01-2.287-.947zM10 13a3 3 0 100-6 3 3 0 000 6z"
            clipRule="evenodd"
          ></path>
        </svg>
      ),
    },
  ];
  const visibleMenuItems = menuItems.filter(
    (item) => !item.roles || (user && item.roles.includes(user.role))
  );

  return (
    <>
      {/* Overlay para fechar o sidebar em telas pequenas */}
      {openSidebar && (
        <div
          className="fixed inset-0 bg-black bg-opacity-50 z-20 lg:hidden"
          onClick={() => setOpenSidebar(false)}
        />
      )}

      {/* Sidebar */}
      <aside
        className={`w-64 bg-[#212b36] text-white h-screen fixed z-30 transform transition-transform duration-300 ease-in-out ${
          openSidebar ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'
        }`}
      >
        {/* Cabeçalho com logo */}
        <div className="p-5 border-b border-gray-700 flex justify-between items-center">
          <Link href="/" className="flex items-center">
            <div className="flex h-10 items-center gap-3">
              <Image
                src="/Tyrant_Urf_Emote.png"
                alt="ROBO"
                width={40}
                height={40}
                className="rounded object-contain"
                style={{ width: 'clamp(34px, 3vw, 44px)', height: 'auto' }}
                priority
              />
              <span className="text-lg font-semibold tracking-normal">ROBO</span>
            </div>
          </Link>
          <button
            className="lg:hidden text-white"
            onClick={() => setOpenSidebar(false)}
          >
            <svg
              className="w-6 h-6"
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth="2"
                d="M6 18L18 6M6 6l12 12"
              />
            </svg>
          </button>
        </div>

        {/* Menu de Navegação */}
        <nav className="mt-5">
          <ul>
            {visibleMenuItems.map((item) => (
              <li key={item.path}>
                <Link
                  href={item.path}
                  className={`flex items-center px-5 py-3 transition-colors duration-200 ${
                    pathname === item.path
                      ? 'bg-blue-600'
                      : 'hover:bg-[#303e4b]'
                  }`}
                >
                  <span className="mr-2">{item.icon}</span>
                  <span>{item.label}</span>
                </Link>
              </li>
            ))}
          </ul>
        </nav>

        {/* Rodapé com informações do sistema */}
        <div className="absolute bottom-16 w-full p-5 border-t border-gray-700 text-xs text-gray-400">
          {user && (
            <div>
              <p className="font-medium text-gray-200">{user.nome}</p>
              <p className="mt-0.5 truncate">{user.email}</p>
              <button
                type="button"
                onClick={logout}
                className="mt-2 text-blue-300 hover:text-white"
              >
                Sair
              </button>
            </div>
          )}
        </div>
      </aside>

      {/* Botão para abrir o sidebar em telas pequenas */}
      <button
        className="fixed bottom-16 right-4 z-20 lg:hidden bg-blue-600 text-white p-3 rounded-full shadow-lg"
        onClick={() => setOpenSidebar(true)}
      >
        <svg
          className="w-6 h-6"
          fill="none"
          stroke="currentColor"
          viewBox="0 0 24 24"
        >
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth="2"
            d="M4 6h16M4 12h16M4 18h16"
          />
        </svg>
      </button>
    </>
  );
}
