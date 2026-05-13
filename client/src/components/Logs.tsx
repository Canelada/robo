'use client';

import React, { useState, useEffect } from 'react';
import { useAppContext } from '../contexts/AppContext';
import api from '../services/apiClient';

// Definir o tipo para os logs unificados
interface UnifiedLog {
  _id: string;
  id?: number;
  logTipo: 'envio' | 'processamento' | 'erro' | 'sincronizacao';
  campanhaId?: string;
  campanhaNome?: string;
  numero_contrato?: string;
  contratante?: string;
  numero?: string;
  mensagem?: string;
  status: string;
  dataEnvio?: string;
  dataProcessamento?: string;
  dataVencimento?: string;
  origem?: string;
  erro?: string;
  createdAt: string;
  created_at?: string;
  tipo_campanha?: string;
}

interface ApiMessageLog {
  id?: number;
  _id?: string;
  traceid?: string;
  campanhaid?: string;
  campanhaId?: string;
  campanhanome?: string;
  campanhaNome?: string;
  numero?: string;
  celular?: string;
  numero_contrato?: string;
  contratante?: string;
  mensagem?: string;
  status?: string;
  created_at?: string;
  createdAt?: string;
  tipo_campanha?: string;
}

// Interface para os parâmetros de paginação
interface PaginationInfo {
  total: number;
  page: number;
  limit: number;
  pages: number;
}

export default function UnifiedLogs() {
  const { setLoading: setGlobalLoading, addNotification } = useAppContext();
  const [logs, setLogs] = useState<UnifiedLog[]>([]);
  const [filteredLogs, setFilteredLogs] = useState<UnifiedLog[]>([]);
  const [loading, setLoading] = useState(true);
  const [pagination, setPagination] = useState<PaginationInfo>({
    total: 0,
    page: 1,
    limit: 20,
    pages: 0
  });
  
  // Estados para filtros
  const [filters, setFilters] = useState({
    tipo: '',
    status: '',
    dataInicio: '',
    dataFim: '',
    numero_contrato: '',
    numero: '',
    campanhaId: ''
  });
  const [searchTerm, setSearchTerm] = useState('');
  
  // Função para buscar logs
  const fetchLogs = async (page = pagination.page) => {
    setLoading(true);
    setGlobalLoading(true);
    
    try {
      const params = new URLSearchParams();
      params.append('limit', pagination.limit.toString());
      params.append('skip', ((page - 1) * pagination.limit).toString());
      params.append('withMetadata', 'true');
      if (filters.dataInicio) params.append('dataInicio', filters.dataInicio);
      if (filters.dataFim) params.append('dataFim', filters.dataFim);
      if (filters.numero_contrato) params.append('contrato', filters.numero_contrato);
      if (filters.numero) params.append('celular', filters.numero);

      const response = await api.get(`/dashboard/messages?${params.toString()}`);
      const rows: ApiMessageLog[] = response.data?.data || [];
      const metadata = response.data?.pagination;
      const normalizedLogs: UnifiedLog[] = rows.map((log, index) => ({
        ...log,
        _id: String(log.id || log._id || log.traceid || index),
        logTipo: 'envio',
        campanhaId: log.campanhaid || log.campanhaId,
        campanhaNome: log.campanhanome || log.campanhaNome,
        numero: log.numero || log.celular,
        status: log.status || 'desconhecido',
        createdAt: log.created_at || log.createdAt || '',
      }));

      setLogs(normalizedLogs);
      setFilteredLogs(normalizedLogs);
      setPagination((prev) => ({
        ...prev,
        page,
        total: metadata?.total || normalizedLogs.length,
        pages: Math.ceil((metadata?.total || normalizedLogs.length) / prev.limit),
      }));
    } catch (error) {
      console.error('Erro ao buscar logs:', error);
      addNotification('error', 'Erro ao carregar os logs');
    } finally {
      setLoading(false);
      setGlobalLoading(false);
    }
  };

  // Carregar logs iniciais
  useEffect(() => {
    fetchLogs(pagination.page);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pagination.page]);

  // Aplicar filtros aos logs
  const handleApplyFilters = () => {
    setSearchTerm('');
    setPagination((prev) => ({ ...prev, page: 1 }));
    fetchLogs(1);
  };

  // Limpar todos os filtros
  const handleClearFilters = () => {
    setFilters({
      tipo: '',
      status: '',
      dataInicio: '',
      dataFim: '',
      numero_contrato: '',
      numero: '',
      campanhaId: ''
    });
    setSearchTerm('');
    setPagination((prev) => ({ ...prev, page: 1 }));
    fetchLogs(1);
  };

  // Atualizar filtro individual
  const handleFilterChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
    const { name, value } = e.target;
    setFilters(prev => ({ ...prev, [name]: value }));
  };

  // Filtrar localmente pelo termo de busca
  const handleSearch = () => {
    if (!searchTerm.trim()) {
      setFilteredLogs(logs);
      return;
    }

    const term = searchTerm.toLowerCase();
    const filtered = logs.filter(log => {
      return (
        (log.numero_contrato && log.numero_contrato.toLowerCase().includes(term)) ||
        (log.contratante && log.contratante.toLowerCase().includes(term)) ||
        (log.numero && log.numero.toLowerCase().includes(term)) ||
        (log.campanhaNome && log.campanhaNome.toLowerCase().includes(term)) ||
        (log.mensagem && log.mensagem.toLowerCase().includes(term))
      );
    });
    
    setFilteredLogs(filtered);
  };

  // Alterar página
  const handlePageChange = (newPage: number) => {
    setPagination(prev => ({ ...prev, page: newPage }));
  };

  // Formatação de data
  const formatDate = (dateString?: string) => {
    if (!dateString) return '-';
    
    try {
      const date = new Date(dateString);
      return date.toLocaleString('pt-BR');
    } catch {
      return '-';
    }
  };

  // Classes para status
  const getStatusClass = (status: string) => {
    switch (status?.toLowerCase()) {
      case 'enviado':
      case 'entregue':
      case 'lido':
      case 'sucesso':
        return 'bg-green-100 text-green-800';
      case 'erro':
      case 'falha':
        return 'bg-red-100 text-red-800';
      case 'pendente':
      case 'processando':
        return 'bg-yellow-100 text-yellow-800';
      default:
        return 'bg-gray-100 text-gray-800';
    }
  };

  // Classes para tipo de log
  const getLogTypeClass = (tipo: string) => {
    switch (tipo) {
      case 'envio':
        return 'bg-blue-100 text-blue-800';
      case 'processamento':
        return 'bg-purple-100 text-purple-800';
      case 'erro':
        return 'bg-red-100 text-red-800';
      case 'sincronizacao':
        return 'bg-teal-100 text-teal-800';
      default:
        return 'bg-gray-100 text-gray-800';
    }
  };

  return (
    <div className="bg-white shadow rounded-lg overflow-hidden">
      <div className="p-5 border-b border-gray-200">
        <h2 className="text-xl font-semibold text-gray-800">Logs do Sistema</h2>
        <p className="text-gray-600 mt-1">Visualize e pesquise todos os logs de operações do sistema</p>
      </div>

      {/* Filtros */}
      <div className="p-5 border-b border-gray-200 bg-gray-50">
        <div className="flex flex-wrap gap-4">
          <div className="w-full md:w-auto flex-1">
            <label className="block text-sm font-medium text-gray-700 mb-1">Busca rápida</label>
            <div className="mt-1 flex rounded-md shadow-sm">
              <input
                type="text"
                className="focus:ring-blue-500 focus:border-blue-500 flex-1 block w-full rounded-md sm:text-sm border-gray-300"
                placeholder="Buscar nos resultados atuais..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
              />
              <button
                type="button"
                className="ml-3 inline-flex items-center px-3 py-2 border border-transparent shadow-sm text-sm leading-4 font-medium rounded-md text-white bg-blue-600 hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500"
                onClick={handleSearch}
              >
                Buscar
              </button>
            </div>
          </div>
        </div>
        
        <details className="mt-3">
          <summary className="cursor-pointer text-sm font-medium text-blue-600">Filtros avançados</summary>
          <div className="mt-3 grid grid-cols-1 gap-y-6 gap-x-4 sm:grid-cols-6">
            <div className="sm:col-span-1">
              <label className="block text-sm font-medium text-gray-700">Tipo de log</label>
              <select
                name="tipo"
                className="mt-1 block w-full py-2 px-3 border border-gray-300 bg-white rounded-md shadow-sm focus:outline-none focus:ring-blue-500 focus:border-blue-500 sm:text-sm"
                value={filters.tipo}
                onChange={handleFilterChange}
              >
                <option value="">Todos</option>
                <option value="envio">Envio</option>
                <option value="processamento">Processamento</option>
                <option value="erro">Erro</option>
                <option value="sincronizacao">Sincronização</option>
              </select>
            </div>

            <div className="sm:col-span-1">
              <label className="block text-sm font-medium text-gray-700">Status</label>
              <select
                name="status"
                className="mt-1 block w-full py-2 px-3 border border-gray-300 bg-white rounded-md shadow-sm focus:outline-none focus:ring-blue-500 focus:border-blue-500 sm:text-sm"
                value={filters.status}
                onChange={handleFilterChange}
              >
                <option value="">Todos</option>
                <option value="pendente">Pendente</option>
                <option value="enviado">Enviado</option>
                <option value="entregue">Entregue</option>
                <option value="erro">Erro</option>
                <option value="sucesso">Sucesso</option>
              </select>
            </div>

            <div className="sm:col-span-1">
              <label className="block text-sm font-medium text-gray-700">Contrato</label>
              <input
                type="text"
                name="numero_contrato"
                className="mt-1 block w-full py-2 px-3 border border-gray-300 bg-white rounded-md shadow-sm focus:outline-none focus:ring-blue-500 focus:border-blue-500 sm:text-sm"
                placeholder="Número do contrato"
                value={filters.numero_contrato}
                onChange={handleFilterChange}
              />
            </div>

            <div className="sm:col-span-1">
              <label className="block text-sm font-medium text-gray-700">Celular</label>
              <input
                type="text"
                name="numero"
                className="mt-1 block w-full py-2 px-3 border border-gray-300 bg-white rounded-md shadow-sm focus:outline-none focus:ring-blue-500 focus:border-blue-500 sm:text-sm"
                placeholder="Número de celular"
                value={filters.numero}
                onChange={handleFilterChange}
              />
            </div>

            <div className="sm:col-span-1">
              <label className="block text-sm font-medium text-gray-700">Data início</label>
              <input
                type="date"
                name="dataInicio"
                className="mt-1 block w-full py-2 px-3 border border-gray-300 bg-white rounded-md shadow-sm focus:outline-none focus:ring-blue-500 focus:border-blue-500 sm:text-sm"
                value={filters.dataInicio}
                onChange={handleFilterChange}
              />
            </div>

            <div className="sm:col-span-1">
              <label className="block text-sm font-medium text-gray-700">Data fim</label>
              <input
                type="date"
                name="dataFim"
                className="mt-1 block w-full py-2 px-3 border border-gray-300 bg-white rounded-md shadow-sm focus:outline-none focus:ring-blue-500 focus:border-blue-500 sm:text-sm"
                value={filters.dataFim}
                onChange={handleFilterChange}
              />
            </div>
          </div>

          <div className="mt-4 flex justify-end space-x-3">
            <button
              type="button"
              className="inline-flex items-center px-4 py-2 border border-gray-300 text-sm font-medium rounded-md shadow-sm text-gray-700 bg-white hover:bg-gray-50 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500"
              onClick={handleClearFilters}
            >
              Limpar
            </button>
            <button
              type="button"
              className="inline-flex items-center px-4 py-2 border border-transparent text-sm font-medium rounded-md shadow-sm text-white bg-blue-600 hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500"
              onClick={handleApplyFilters}
            >
              Aplicar Filtros
            </button>
          </div>
        </details>
      </div>

      {/* Tabela de logs */}
      <div className="overflow-x-auto">
        {loading ? (
          <div className="p-6 text-center">
            <div className="inline-block h-8 w-8 animate-spin rounded-full border-4 border-solid border-current border-r-transparent align-[-0.125em] motion-reduce:animate-[spin_1.5s_linear_infinite]" role="status">
              <span className="!absolute !-m-px !h-px !w-px !overflow-hidden !whitespace-nowrap !border-0 !p-0 ![clip:rect(0,0,0,0)]">Carregando...</span>
            </div>
            <p className="mt-2 text-gray-600">Carregando logs...</p>
          </div>
        ) : filteredLogs.length === 0 ? (
          <div className="p-10 text-center text-gray-500">
            <svg className="mx-auto h-12 w-12 text-gray-400" fill="none" viewBox="0 0 24 24" stroke="currentColor" aria-hidden="true">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
            </svg>
            <p className="mt-2 text-sm font-medium text-gray-900">Nenhum log encontrado</p>
            <p className="mt-1 text-sm text-gray-500">Tente alterar os filtros ou critérios de busca.</p>
          </div>
        ) : (
          <table className="min-w-full divide-y divide-gray-200">
            <thead className="bg-gray-50">
              <tr>
                <th scope="col" className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Tipo
                </th>
                <th scope="col" className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Data/Hora
                </th>
                <th scope="col" className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Contrato
                </th>
                <th scope="col" className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Celular
                </th>
                <th scope="col" className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Status
                </th>
                <th scope="col" className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Campanha
                </th>
                <th scope="col" className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Detalhes
                </th>
              </tr>
            </thead>
            <tbody className="bg-white divide-y divide-gray-200">
              {filteredLogs.map((log) => (
                <tr key={log._id} className="hover:bg-gray-50">
                  <td className="px-6 py-4 whitespace-nowrap">
                    <span className={`px-2 py-1 text-xs rounded-full font-medium ${getLogTypeClass(log.logTipo)}`}>
                      {log.logTipo}
                    </span>
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                    {formatDate(log.createdAt)}
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap text-sm font-medium text-gray-900">
                    {log.numero_contrato || '-'}
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                    {log.numero || '-'}
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap">
                    <span className={`px-2 py-1 text-xs rounded-full font-medium ${getStatusClass(log.status)}`}>
                      {log.status}
                    </span>
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                    {log.campanhaNome || log.tipo_campanha || '-'}
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap text-right text-sm font-medium">
                    <button
                      className="text-blue-600 hover:text-blue-900"
                      onClick={() => {/* Abrir modal com detalhes */}}
                    >
                      Detalhes
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {/* Paginação */}
      {pagination.pages > 1 && (
        <div className="bg-white px-4 py-3 flex items-center justify-between border-t border-gray-200 sm:px-6">
          <div className="flex-1 flex justify-between sm:hidden">
            <button
              onClick={() => handlePageChange(pagination.page - 1)}
              disabled={pagination.page === 1}
              className="relative inline-flex items-center px-4 py-2 border border-gray-300 text-sm font-medium rounded-md text-gray-700 bg-white hover:bg-gray-50 disabled:opacity-50"
            >
              Anterior
            </button>
            <button
              onClick={() => handlePageChange(pagination.page + 1)}
              disabled={pagination.page === pagination.pages}
              className="ml-3 relative inline-flex items-center px-4 py-2 border border-gray-300 text-sm font-medium rounded-md text-gray-700 bg-white hover:bg-gray-50 disabled:opacity-50"
            >
              Próximo
            </button>
          </div>
          <div className="hidden sm:flex-1 sm:flex sm:items-center sm:justify-between">
            <div>
              <p className="text-sm text-gray-700">
                Mostrando <span className="font-medium">{(pagination.page - 1) * pagination.limit + 1}</span> a <span className="font-medium">{Math.min(pagination.page * pagination.limit, pagination.total)}</span> de <span className="font-medium">{pagination.total}</span> resultados
              </p>
            </div>
            <div>
              <nav className="relative z-0 inline-flex rounded-md shadow-sm -space-x-px" aria-label="Pagination">
                <button
                  onClick={() => handlePageChange(1)}
                  disabled={pagination.page === 1}
                  className="relative inline-flex items-center px-2 py-2 rounded-l-md border border-gray-300 bg-white text-sm font-medium text-gray-500 hover:bg-gray-50 disabled:opacity-50"
                >
                  <span className="sr-only">Primeira</span>
                  «
                </button>
                <button
                  onClick={() => handlePageChange(pagination.page - 1)}
                  disabled={pagination.page === 1}
                  className="relative inline-flex items-center px-2 py-2 border border-gray-300 bg-white text-sm font-medium text-gray-500 hover:bg-gray-50 disabled:opacity-50"
                >
                  <span className="sr-only">Anterior</span>
                  ‹
                </button>
                
                {/* Páginas numeradas */}
                {[...Array(Math.min(5, pagination.pages))].map((_, i) => {
                  let pageNum;
                  if (pagination.pages <= 5) {
                    pageNum = i + 1;
                  } else if (pagination.page <= 3) {
                    pageNum = i + 1;
                  } else if (pagination.page >= pagination.pages - 2) {
                    pageNum = pagination.pages - 4 + i;
                  } else {
                    pageNum = pagination.page - 2 + i;
                  }
                  
                  return (
                    <button
                      key={i}
                      onClick={() => handlePageChange(pageNum)}
                      className={`relative inline-flex items-center px-4 py-2 border ${
                        pagination.page === pageNum
                          ? 'z-10 bg-blue-50 border-blue-500 text-blue-600'
                          : 'border-gray-300 bg-white text-gray-500 hover:bg-gray-50'
                      } text-sm font-medium`}
                    >
                      {pageNum}
                    </button>
                  );
                })}
                
                <button
                  onClick={() => handlePageChange(pagination.page + 1)}
                  disabled={pagination.page === pagination.pages}
                  className="relative inline-flex items-center px-2 py-2 border border-gray-300 bg-white text-sm font-medium text-gray-500 hover:bg-gray-50 disabled:opacity-50"
                >
                  <span className="sr-only">Próximo</span>
                  ›
                </button>
                <button
                  onClick={() => handlePageChange(pagination.pages)}
                  disabled={pagination.page === pagination.pages}
                  className="relative inline-flex items-center px-2 py-2 rounded-r-md border border-gray-300 bg-white text-sm font-medium text-gray-500 hover:bg-gray-50 disabled:opacity-50"
                >
                  <span className="sr-only">Última</span>
                  »
                </button>
              </nav>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
