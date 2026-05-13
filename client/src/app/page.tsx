'use client';

import { useEffect, useState } from 'react';
import Layout from '../components/Layout';
import Dashboard from '../components/Dashboard';
import LoadingScreen from '../components/LoadingScreen';
import ErrorBoundary from '../components/ErrorBoundary';

export default function Home() {
  const [isLoading, setIsLoading] = useState(true);

  // Simular carregamento inicial dos dados essenciais
  useEffect(() => {
    const loadInitialData = async () => {
      try {
        // Aqui você poderia carregar dados essenciais para a aplicação
        // Exemplo: dados do usuário, configurações, etc.
        await new Promise((resolve) => setTimeout(resolve, 500)); // Simulação

        // Quando tudo estiver carregado
        setIsLoading(false);
      } catch (error) {
        console.error('Erro ao carregar dados iniciais:', error);
        setIsLoading(false);
      }
    };

    loadInitialData();
  }, []);

  return (
    <ErrorBoundary
      fallback={
        <div className="error-page">
          Algo deu errado. Tente recarregar a página.
        </div>
      }
    >
      <Layout>
        {isLoading ? (
          <LoadingScreen message="Carregando dashboard..." />
        ) : (
          <Dashboard />
        )}
      </Layout>
    </ErrorBoundary>
  );
}