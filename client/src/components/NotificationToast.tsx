import React, { useEffect, useState } from 'react';
import { useAppContext } from '../contexts/AppContext';

interface NotificationToastProps {
  notification: {
    id: string;
    type: 'success' | 'error' | 'warning' | 'info';
    message: string;
    duration?: number;
  };
}

export default function NotificationToast({ notification }: NotificationToastProps) {
  const { removeNotification } = useAppContext();
  const [isExiting, setIsExiting] = useState(false);
  
  // Cores baseadas no tipo de notificação
  const bgColors = {
    success: 'bg-green-500',
    error: 'bg-red-500',
    warning: 'bg-amber-500',
    info: 'bg-blue-500'
  };
  
  // Ícones baseados no tipo de notificação
  const icons = {
    success: (
      <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 20 20">
        <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z" clipRule="evenodd"></path>
      </svg>
    ),
    error: (
      <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 20 20">
        <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zM8.707 7.293a1 1 0 00-1.414 1.414L8.586 10l-1.293 1.293a1 1 0 101.414 1.414L10 11.414l1.293 1.293a1 1 0 001.414-1.414L11.414 10l1.293-1.293a1 1 0 00-1.414-1.414L10 8.586 8.707 7.293z" clipRule="evenodd"></path>
      </svg>
    ),
    warning: (
      <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 20 20">
        <path fillRule="evenodd" d="M8.257 3.099c.765-1.36 2.722-1.36 3.486 0l5.58 9.92c.75 1.334-.213 2.98-1.742 2.98H4.42c-1.53 0-2.493-1.646-1.743-2.98l5.58-9.92zM11 13a1 1 0 11-2 0 1 1 0 012 0zm-1-8a1 1 0 00-1 1v3a1 1 0 002 0V6a1 1 0 00-1-1z" clipRule="evenodd"></path>
      </svg>
    ),
    info: (
      <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 20 20">
        <path fillRule="evenodd" d="M18 10a8 8 0 11-16 0 8 8 0 0116 0zm-7-4a1 1 0 11-2 0 1 1 0 012 0zM9 9a1 1 0 000 2v3a1 1 0 001 1h1a1 1 0 100-2v-3a1 1 0 00-1-1H9z" clipRule="evenodd"></path>
      </svg>
    )
  };
  
  // Configurar auto-remoção com base na duração
  useEffect(() => {
    const timeoutId = setTimeout(() => {
      setIsExiting(true);
      setTimeout(() => {
        removeNotification(notification.id);
      }, 300); // Tempo para animação de saída
    }, notification.duration || 5000);
    
    return () => clearTimeout(timeoutId);
  }, [notification, removeNotification]);
  
  return (
    <div 
      className={`flex items-center p-4 rounded-lg shadow-lg ${bgColors[notification.type]} text-white transform transition-all duration-300 ${
        isExiting ? 'opacity-0 translate-x-full' : 'opacity-100'
      }`}
      role="alert"
    >
      <div className="flex-shrink-0 mr-3">
        {icons[notification.type]}
      </div>
      <div className="flex-1 mr-2">
        {notification.message}
      </div>
      <button 
        className="flex-shrink-0 ml-auto text-white focus:outline-none hover:text-gray-100" 
        onClick={() => {
          setIsExiting(true);
          setTimeout(() => removeNotification(notification.id), 300);
        }}
        aria-label="Fechar notificação"
      >
        <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M6 18L18 6M6 6l12 12"></path>
        </svg>
      </button>
    </div>
  );
}