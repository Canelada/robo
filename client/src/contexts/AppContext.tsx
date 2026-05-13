'use client';

import React, {
  createContext,
  useContext,
  useState,
  ReactNode,
  useCallback,
} from 'react';

// Tipos de notificação que o sistema pode exibir
type NotificationType = 'success' | 'error' | 'warning' | 'info';

// Interface para o objeto de notificação
interface Notification {
  id: string;
  type: NotificationType;
  message: string;
  duration?: number;
}

// Interface principal do contexto
interface AppContextType {
  // Estado da barra lateral
  openSidebar: boolean;
  setOpenSidebar: (open: boolean) => void;

  // Estado de carregamento global
  isLoading: boolean;
  setLoading: (loading: boolean) => void;

  // Sistema de notificações
  notifications: Notification[];
  addNotification: (
    type: NotificationType,
    message: string,
    duration?: number
  ) => void;
  removeNotification: (id: string) => void;
}

// Criação do contexto com valor inicial undefined
const AppContext = createContext<AppContextType | undefined>(undefined);

interface AppProviderProps {
  children: ReactNode;
}

export function AppProvider({ children }: AppProviderProps) {
  // Estado para controlar a barra lateral
  const [openSidebar, setOpenSidebar] = useState(false);

  // Estado para indicador de carregamento global
  const [isLoading, setLoading] = useState(false);

  // Estado para gerenciar notificações
  const [notifications, setNotifications] = useState<Notification[]>([]);

  // Função para remover uma notificação pelo ID
  const removeNotification = useCallback((id: string) => {
    setNotifications((prev) =>
      prev.filter((notification) => notification.id !== id)
    );
  }, []);

  // Função para adicionar uma nova notificação
  const addNotification = useCallback(
    (type: NotificationType, message: string, duration = 5000) => {
      const id = Date.now().toString();

      setNotifications((prev) => [...prev, { id, type, message, duration }]);

      // Auto-remover após a duração especificada
      if (duration > 0) {
        setTimeout(() => {
          removeNotification(id);
        }, duration);
      }
    },
    [removeNotification]
  );

  // Valor do contexto com todos os estados e funções
  const contextValue = {
    openSidebar,
    setOpenSidebar,
    isLoading,
    setLoading,
    notifications,
    addNotification,
    removeNotification,
  };

  return (
    <AppContext.Provider value={contextValue}>{children}</AppContext.Provider>
  );
}

// Hook personalizado para acessar o contexto
export function useAppContext() {
  const context = useContext(AppContext);
  
  if (context === undefined) {
    throw new Error('useAppContext must be used within an AppProvider');
  }
  
  return context;
}
