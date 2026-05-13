'use client';

import { useState, useEffect } from 'react';
import Layout from '../../components/Layout';
import ErrorBoundary from '../../components/ErrorBoundary';
import LoadingScreen from '../../components/LoadingScreen';
import { useAppContext } from '../../contexts/AppContext';
import AdminReportExports from '../../components/AdminReportExports';
import RobotAdmin from '../../components/RobotAdmin';
import UserAdmin from '../../components/UserAdmin';
import { getSystemStatus } from '../../services/dashboardService';
import { getUsers } from '../../services/userService';

export default function AdminPage() {
  const { addNotification } = useAppContext();
  const [isLoading, setIsLoading] = useState(true);
  const [stats, setStats] = useState({
    totalUsuarios: 0,
    usuariosAtivos: 0,
    totalEnvios: 0,
  });

  useEffect(() => {
    const loadAdminData = async () => {
      try {
        setIsLoading(true);

        // Carregamento real de dados do backend
        const [systemStatus, users] = await Promise.all([
          getSystemStatus(),
          getUsers(),
        ]);

        setStats({
          totalUsuarios: users.length,
          usuariosAtivos: users.filter((user) => user.ativo).length,
          totalEnvios: systemStatus.execucao?.enviosHoje || 0,
        });

        setIsLoading(false);
      } catch (error) {
        console.error('Erro ao carregar dados administrativos:', error);
        addNotification?.('error', 'Erro ao carregar dados administrativos');
        setIsLoading(false);
      }
    };

    loadAdminData();
  }, [addNotification]);
  
  return (
    <ErrorBoundary
      fallback={
        <div className="error-page">Erro na página de administração</div>
      }
    >
      <Layout>
        {isLoading ? (
          <LoadingScreen message="Carregando painel administrativo..." />
        ) : (
          <div className="p-6">
            <div className="mb-6">
              <h1 className="text-2xl font-bold text-gray-900">
                Painel Administrativo
              </h1>
              <p className="mt-1 text-sm text-gray-500">
                Gestão do sistema, usuários, exportações e auditoria operacional.
              </p>
            </div>

            {/* Cards de Estatísticas */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-8">
              <div className="bg-white p-6 rounded-lg shadow-sm border border-gray-200">
                <h3 className="text-gray-500 text-sm font-medium">
                  Total de Usuários
                </h3>
                <p className="text-3xl font-bold">{stats.totalUsuarios}</p>
              </div>

              <div className="bg-white p-6 rounded-lg shadow-sm border border-gray-200">
                <h3 className="text-gray-500 text-sm font-medium">
                  Usuários Ativos
                </h3>
                <p className="text-3xl font-bold">{stats.usuariosAtivos}</p>
              </div>

              <div className="bg-white p-6 rounded-lg shadow-sm border border-gray-200">
                <h3 className="text-gray-500 text-sm font-medium">
                  Mensagens Enviadas Hoje
                </h3>
                <p className="text-3xl font-bold">
                  {stats.totalEnvios.toLocaleString()}
                </p>
              </div>
            </div>

            <div className="space-y-8">
              <UserAdmin />
              <RobotAdmin />
              <AdminReportExports />
            </div>
          </div>
        )}
      </Layout>
    </ErrorBoundary>
  );
}
