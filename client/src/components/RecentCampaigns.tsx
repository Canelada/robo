'use client';

import { useEffect, useState } from 'react';
import { useAppContext } from '../contexts/AppContext';
import { getCampanhas } from '../services/dashboardService';

interface FormattedCampaign {
  id: string;
  name: string;
  tipo: string;
  status: string;
  ultimoEnvio: string;
}

const formatDate = (dateString?: string | null): string => {
  if (!dateString) return '-';

  try {
    const date = new Date(dateString);
    if (Number.isNaN(date.getTime())) return '-';
    return date.toLocaleDateString('pt-BR');
  } catch {
    return '-';
  }
};

export default function RecentCampaigns() {
  const { setLoading: setGlobalLoading } = useAppContext();
  const [campaigns, setCampaigns] = useState<FormattedCampaign[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [sortField, setSortField] =
    useState<keyof FormattedCampaign>('ultimoEnvio');
  const [sortDirection, setSortDirection] = useState<'asc' | 'desc'>('desc');

  useEffect(() => {
    const fetchCampaigns = async () => {
      try {
        setLoading(true);
        setGlobalLoading(true);

        const campaignsData = await getCampanhas();

        // Format the data
        const formattedData: FormattedCampaign[] = campaignsData.map(
          (campaign) => ({
            id: campaign.codigo || 'N/A',
            name: campaign.nome || 'N/A',
            tipo: campaign.tipo || 'Geral',
            status: campaign.status || (campaign.ativa ? 'Ativo' : 'Inativo'),
            ultimoEnvio: formatDate(campaign.ultimoEnvio || null),
          })
        );

        setCampaigns(formattedData);
      } catch (error) {
        console.error('Error fetching campaigns:', error);
        setError(
          error instanceof Error ? error.message : 'Falha ao carregar campanhas'
        );
      } finally {
        setLoading(false);
        setGlobalLoading(false);
      }
    };

    fetchCampaigns();
  }, [setGlobalLoading]);

  // Handle sorting
  const handleSort = (field: keyof FormattedCampaign) => {
    if (field === sortField) {
      setSortDirection(sortDirection === 'asc' ? 'desc' : 'asc');
    } else {
      setSortField(field);
      setSortDirection('asc');
    }
  };

  // Get sorted campaigns
  const getSortedCampaigns = (): FormattedCampaign[] => {
    return [...campaigns].sort((a, b) => {
      if (a[sortField] < b[sortField]) {
        return sortDirection === 'asc' ? -1 : 1;
      }
      if (a[sortField] > b[sortField]) {
        return sortDirection === 'asc' ? 1 : -1;
      }
      return 0;
    });
  };

  // Render sort indicator
  const renderSortIndicator = (field: keyof FormattedCampaign) => {
    if (field !== sortField) return null;

    return <span className="ml-1">{sortDirection === 'asc' ? '▲' : '▼'}</span>;
  };

  if (loading) {
    return (
      <div className="bg-white rounded-lg shadow-sm border border-gray-100 p-6">
        <h3 className="text-lg font-semibold text-gray-800 mb-4">
          Campanhas Recentes
        </h3>
        <div className="animate-pulse space-y-4">
          {[1, 2, 3, 4, 5].map((i) => (
            <div key={i} className="h-10 bg-gray-200 rounded"></div>
          ))}
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="bg-white rounded-lg shadow-sm border border-gray-100 p-6">
        <h3 className="text-lg font-semibold text-gray-800 mb-4">
          Campanhas Recentes
        </h3>
        <div className="p-4 bg-red-50 text-red-600 rounded-md">
          <p className="font-medium">Erro ao carregar campanhas</p>
          <p className="text-sm mt-1">{error}</p>
          <button
            className="mt-3 px-4 py-2 bg-red-100 hover:bg-red-200 text-red-700 rounded-md text-sm transition-colors"
            onClick={() => window.location.reload()}
          >
            Tentar novamente
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="bg-white rounded-lg shadow-sm border border-gray-100 overflow-hidden">
      <div className="p-6">
        <h3 className="text-lg font-semibold text-gray-800 mb-4">
          Campanhas Recentes
        </h3>
      </div>
      <div className="overflow-x-auto">
        <table className="min-w-full divide-y divide-gray-200">
          <thead className="bg-gray-50">
            <tr>
              <th
                scope="col"
                className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider cursor-pointer"
                onClick={() => handleSort('id')}
              >
                ID {renderSortIndicator('id')}
              </th>
              <th
                scope="col"
                className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider cursor-pointer"
                onClick={() => handleSort('name')}
              >
                Nome {renderSortIndicator('name')}
              </th>
              <th
                scope="col"
                className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider cursor-pointer"
                onClick={() => handleSort('tipo')}
              >
                Tipo {renderSortIndicator('tipo')}
              </th>
              <th
                scope="col"
                className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider cursor-pointer"
                onClick={() => handleSort('status')}
              >
                Status {renderSortIndicator('status')}
              </th>
              <th
                scope="col"
                className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider cursor-pointer"
                onClick={() => handleSort('ultimoEnvio')}
              >
                Último Envio {renderSortIndicator('ultimoEnvio')}
              </th>
              <th scope="col" className="relative px-6 py-3">
                <span className="sr-only">Ações</span>
              </th>
            </tr>
          </thead>
          <tbody className="bg-white divide-y divide-gray-200">
            {getSortedCampaigns().map((campaign) => (
              <tr
                key={campaign.id}
                className="hover:bg-gray-50 transition-colors"
              >
                <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                  {campaign.id}
                </td>
                <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                  {campaign.name}
                </td>
                <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                  <span
                    className={`px-2 py-1 inline-flex text-xs leading-5 font-semibold rounded-full ${
                      campaign.tipo === 'ANI'
                        ? 'bg-purple-100 text-purple-800'
                        : campaign.tipo === 'CDB'
                        ? 'bg-blue-100 text-blue-800'
                        : campaign.tipo === 'ATRCDB'
                        ? 'bg-yellow-100 text-yellow-800'
                        : campaign.tipo === 'SUS'
                        ? 'bg-red-100 text-red-800'
                        : 'bg-gray-100 text-gray-800'
                    }`}
                  >
                    {campaign.tipo}
                  </span>
                </td>
                <td className="px-6 py-4 whitespace-nowrap">
                  <span
                    className={`px-2 py-1 inline-flex text-xs leading-5 font-semibold rounded-full ${
                      campaign.status === 'Ativo'
                        ? 'bg-green-100 text-green-800'
                        : 'bg-gray-100 text-gray-800'
                    }`}
                  >
                    {campaign.status}
                  </span>
                </td>
                <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                  {campaign.ultimoEnvio}
                </td>
                <td className="px-6 py-4 whitespace-nowrap text-right text-sm font-medium">
                  <button className="text-indigo-600 hover:text-indigo-900 mr-3">
                    Detalhes
                  </button>
                  <button className="text-green-600 hover:text-green-900">
                    Testar
                  </button>
                </td>
              </tr>
            ))}
            {campaigns.length === 0 && (
              <tr>
                <td
                  colSpan={6}
                  className="px-6 py-10 text-center text-sm text-gray-500"
                >
                  <div className="flex flex-col items-center justify-center">
                    <svg
                      className="w-12 h-12 text-gray-400 mb-4"
                      fill="none"
                      stroke="currentColor"
                      viewBox="0 0 24 24"
                    >
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        strokeWidth="2"
                        d="M9.663 17h4.673M12 3v1m6.364 1.636l-.707.707M21 12h-1M4 12H3m3.343-5.657l-.707-.707m2.828 9.9a5 5 0 117.072 0l-.548.547A3.374 3.374 0 0014 18.469V19a2 2 0 11-4 0v-.531c0-.895-.356-1.754-.988-2.386l-.548-.547z"
                      />
                    </svg>
                    <p className="font-medium">Nenhuma campanha encontrada</p>
                    <p className="text-sm text-gray-500 mt-1">
                      Não existem campanhas configuradas no sistema.
                    </p>
                  </div>
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
