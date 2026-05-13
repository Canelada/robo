import React, { useState, lazy, Suspense } from 'react';
import { useAppContext } from '../contexts/AppContext';
import {
  sincronizarAniversarios,
  sincronizarLembretes,
  sincronizarAtrasos,
  sincronizarSuspensos,
  sincronizarTodos,
  dispararTodasCampanhas,
  testarDadosReais,
  ServiceResponse,
} from '../services/robotService';

// Carregamento condicional do componente de logs
const UnifiedLogs = lazy(() => import('./Logs'));

// Tipos para melhorar a tipagem e legibilidade
type SyncType = 'ani' | 'cdb' | 'atrcdb' | 'sus' | 'todos';
type ActionType = SyncType | 'disparo' | 'teste';
type TabType = 'robo' | 'logs';

interface SyncButtonProps {
  label: string;
  loading: boolean;
  onClick: () => void;
  resultado?: ServiceResponse<unknown>;
}

type OperationData = {
  total?: number;
  novos?: number;
  atualizados?: number;
  jobId?: number | string;
  status?: string;
  modo?: string;
  campanhasProcessadas?: number;
  mensagensEnviadas?: number;
  campanhaNome?: string;
  registrosProcessados?: number;
  numeroRedirecionamento?: string;
};

const getOperationData = (
  resultado?: ServiceResponse<unknown>
): OperationData => {
  return (resultado?.dados || {}) as OperationData;
};

// Componente para botão de sincronização reutilizável
const SyncButton = ({
  label,
  loading,
  onClick,
  resultado,
}: SyncButtonProps) => {
  const dados = resultado?.dados as OperationData | undefined;

  return (
    <div>
      <button
        className="bg-blue-500 hover:bg-blue-600 text-white px-4 py-2 rounded-md w-full transition-colors"
        onClick={onClick}
        disabled={loading}
      >
        {loading ? 'Sincronizando...' : label}
      </button>
      {resultado && (
        <div
          className={`mt-2 p-3 rounded ${
            resultado.status === 'sucesso' ? 'bg-green-100' : 'bg-red-100'
          }`}
        >
          {resultado.mensagem}
          {resultado.status === 'sucesso' && dados && (
            <div className="mt-1 text-sm">
              <div>Total: {dados.total || 0}</div>
              <div>Novos: {dados.novos || 0}</div>
              <div>Atualizados: {dados.atualizados || 0}</div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};

// Componente de loading para usar com Suspense
const LoadingFallback = () => (
  <div className="flex items-center justify-center p-12">
    <div
      className="inline-block h-8 w-8 animate-spin rounded-full border-4 border-solid border-current border-r-transparent align-[-0.125em] text-blue-600"
      role="status"
    >
      <span className="!absolute !-m-px !h-px !w-px !overflow-hidden !whitespace-nowrap !border-0 !p-0 ![clip:rect(0,0,0,0)]">
        Carregando...
      </span>
    </div>
    <span className="ml-2 text-gray-700">Carregando componente...</span>
  </div>
);

export default function RobotAdmin() {
  const { addNotification, setLoading: setGlobalLoading } = useAppContext();
  const [loading, setLoading] = useState<Record<string, boolean>>({});
  const [resultados, setResultados] = useState<
    Partial<Record<ActionType, ServiceResponse<unknown>>>
  >({});
  const [activeTab, setActiveTab] = useState<TabType>('robo');
  const [formTeste, setFormTeste] = useState({
    idOuNome: '',
    numero: '',
    limite: 1,
    marcarComoEnviado: false,
  });

  // Função genérica para lidar com o estado de carregamento
  const withLoading = async (
    key: ActionType,
    action: () => Promise<ServiceResponse<unknown>>
  ) => {
    setLoading((prev) => ({ ...prev, [key]: true }));
    setGlobalLoading(true);

    try {
      const resultado = await action();
      setResultados((prev) => ({ ...prev, [key]: resultado }));

      // Notificação global
      if (resultado.status === 'sucesso') {
        addNotification?.('success', resultado.mensagem);
      } else {
        addNotification?.('error', resultado.mensagem);
      }

      return resultado;
    } catch (error) {
      console.error(`Erro na operação ${key}:`, error);
      const errorMessage =
        error instanceof Error ? error.message : 'Erro desconhecido';

      setResultados((prev) => ({
        ...prev,
        [key]: { status: 'erro', mensagem: errorMessage },
      }));

      addNotification?.('error', `Falha na operação: ${errorMessage}`);
      return { status: 'erro', mensagem: errorMessage };
    } finally {
      setLoading((prev) => ({ ...prev, [key]: false }));
      setGlobalLoading(false);
    }
  };

  // Funções específicas para cada tipo de sincronização
  const handleSincronizar = async (tipo: SyncType) => {
    switch (tipo) {
      case 'ani':
        return withLoading('ani', sincronizarAniversarios);
      case 'cdb':
        return withLoading('cdb', sincronizarLembretes);
      case 'atrcdb':
        return withLoading('atrcdb', sincronizarAtrasos);
      case 'sus':
        return withLoading('sus', sincronizarSuspensos);
      case 'todos':
        return withLoading('todos', sincronizarTodos);
    }
  };

  const handleDisparar = () => withLoading('disparo', dispararTodasCampanhas);

  const handleTestar = async (e: React.FormEvent) => {
    e.preventDefault();

    // Validações básicas
    if (!formTeste.idOuNome.trim()) {
      addNotification?.('warning', 'Informe o ID ou nome da campanha');
      return;
    }

    if (!formTeste.numero.trim()) {
      addNotification?.('warning', 'Informe o número para redirecionamento');
      return;
    }

    await withLoading('teste', () =>
      testarDadosReais(formTeste.idOuNome, {
        numero: formTeste.numero,
        limite: formTeste.limite,
        marcarComoEnviado: formTeste.marcarComoEnviado,
      })
    );
  };

  const handleFormChange = (
    e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>
  ) => {
    const { name, value, type } = e.target;
    const checked = (e.target as HTMLInputElement).checked;

    setFormTeste((prev) => ({
      ...prev,
      [name]: type === 'checkbox' ? checked : value,
    }));
  };

  const handleLimparResultados = () => {
    setResultados({});
    addNotification?.('info', 'Resultados limpos');
  };

  // Renderização condicional baseada na aba ativa
  const renderContent = () => {
    if (activeTab === 'robo') {
      return (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {/* Sincronizações */}
          <div className="bg-gray-50 p-4 rounded-lg">
            <h3 className="text-lg font-medium mb-4">Sincronização</h3>
            <div className="space-y-4">
              <SyncButton
                label="Sincronizar Todos os Dados"
                loading={loading.todos || false}
                onClick={() => handleSincronizar('todos')}
                resultado={resultados.todos}
              />

              <div className="border-t border-gray-200 pt-4">
                <h4 className="text-sm font-medium text-gray-500 mb-3">
                  Sincronização Individual
                </h4>

                <SyncButton
                  label="Sincronizar Aniversários"
                  loading={loading.ani || false}
                  onClick={() => handleSincronizar('ani')}
                  resultado={resultados.ani}
                />

                <div className="mt-3">
                  <SyncButton
                    label="Sincronizar Lembretes"
                    loading={loading.cdb || false}
                    onClick={() => handleSincronizar('cdb')}
                    resultado={resultados.cdb}
                  />
                </div>

                <div className="mt-3">
                  <SyncButton
                    label="Sincronizar Atrasos"
                    loading={loading.atrcdb || false}
                    onClick={() => handleSincronizar('atrcdb')}
                    resultado={resultados.atrcdb}
                  />
                </div>

                <div className="mt-3">
                  <SyncButton
                    label="Sincronizar Suspensos"
                    loading={loading.sus || false}
                    onClick={() => handleSincronizar('sus')}
                    resultado={resultados.sus}
                  />
                </div>
              </div>
            </div>
          </div>

          {/* Operações do Robô */}
          <div className="space-y-6">
            <div className="bg-gray-50 p-4 rounded-lg">
              <h3 className="text-lg font-medium mb-4">Disparo de Campanhas</h3>
              <div>
                <button
                  className="bg-green-500 hover:bg-green-600 text-white px-4 py-2 rounded-md w-full transition-colors"
                  onClick={handleDisparar}
                  disabled={loading.disparo}
                >
                  {loading.disparo
                    ? 'Disparando...'
                    : 'Disparar Todas Campanhas'}
                </button>
                {resultados.disparo && (() => {
                  const dados = getOperationData(resultados.disparo);
                  return (
                  <div
                    className={`mt-2 p-3 rounded ${
                      resultados.disparo.status === 'sucesso'
                        ? 'bg-green-100'
                        : 'bg-red-100'
                    }`}
                  >
                    <p className="font-medium">{resultados.disparo.mensagem}</p>
                    {resultados.disparo.status === 'sucesso' &&
                      Boolean(resultados.disparo.dados) && (
                        <div className="mt-2 text-sm">
                          <p>
                            Job:{' '}
                            {dados.jobId ? `#${dados.jobId}` : 'N/A'}
                          </p>
                          <p>
                            Status:{' '}
                            {dados.status || 'queued'}
                          </p>
                          <p>
                            Modo:{' '}
                            {dados.modo || 'N/A'}
                          </p>
                        </div>
                      )}
                  </div>
                  );
                })()}
              </div>
            </div>

            <div className="bg-gray-50 p-4 rounded-lg">
              <h3 className="text-lg font-medium mb-4">Testar Campanha</h3>
              <form onSubmit={handleTestar} className="space-y-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700">
                    ID ou Nome da Campanha
                  </label>
                  <input
                    type="text"
                    name="idOuNome"
                    value={formTeste.idOuNome}
                    onChange={handleFormChange}
                    className="mt-1 block w-full border border-gray-300 rounded-md shadow-sm px-3 py-2 focus:outline-none focus:ring-indigo-500 focus:border-indigo-500"
                    required
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700">
                    Número para Redirecionamento
                  </label>
                  <input
                    type="text"
                    name="numero"
                    value={formTeste.numero}
                    onChange={handleFormChange}
                    className="mt-1 block w-full border border-gray-300 rounded-md shadow-sm px-3 py-2 focus:outline-none focus:ring-indigo-500 focus:border-indigo-500"
                    placeholder="5511999999999"
                    required
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700">
                    Limite de Registros
                  </label>
                  <input
                    type="number"
                    name="limite"
                    value={formTeste.limite}
                    onChange={handleFormChange}
                    min="1"
                    max="10"
                    className="mt-1 block w-full border border-gray-300 rounded-md shadow-sm px-3 py-2 focus:outline-none focus:ring-indigo-500 focus:border-indigo-500"
                  />
                </div>

                <div className="flex items-center">
                  <input
                    type="checkbox"
                    name="marcarComoEnviado"
                    checked={formTeste.marcarComoEnviado}
                    onChange={handleFormChange}
                    className="h-4 w-4 text-indigo-600 focus:ring-indigo-500 border-gray-300 rounded"
                  />
                  <label className="ml-2 block text-sm text-gray-700">
                    Marcar como enviado
                  </label>
                </div>

                <button
                  type="submit"
                  className="bg-yellow-500 hover:bg-yellow-600 text-white px-4 py-2 rounded-md w-full transition-colors"
                  disabled={loading.teste}
                >
                  {loading.teste ? 'Enviando teste...' : 'Enviar Teste'}
                </button>
              </form>
              {resultados.teste && (() => {
                const dados = getOperationData(resultados.teste);
                return (
                <div
                  className={`mt-4 p-3 rounded ${
                    resultados.teste.status === 'sucesso'
                      ? 'bg-green-100'
                      : 'bg-red-100'
                  }`}
                >
                  <p className="font-medium">{resultados.teste.mensagem}</p>
                  {resultados.teste.status === 'sucesso' &&
                    Boolean(resultados.teste.dados) && (
                      <div className="mt-2 text-sm">
                        <p>
                          Campanha:{' '}
                          {dados.campanhaNome || 'N/A'}
                        </p>
                        <p>
                          Registros processados:{' '}
                          {dados.registrosProcessados || 0}
                        </p>
                        <p>
                          Enviado para:{' '}
                          {dados.numeroRedirecionamento || 'N/A'}
                        </p>
                      </div>
                    )}
                </div>
                );
              })()}
            </div>
          </div>
        </div>
      );
    } else if (activeTab === 'logs') {
      return (
        <Suspense fallback={<LoadingFallback />}>
          <UnifiedLogs />
        </Suspense>
      );
    }
  };

  return (
    <div className="bg-white shadow rounded-lg">
      {/* Navegação por abas */}
      <div className="border-b border-gray-200">
        <nav className="flex space-x-4 px-6" aria-label="Tabs">
          <button
            onClick={() => setActiveTab('robo')}
            className={`py-4 px-1 border-b-2 font-medium text-sm ${
              activeTab === 'robo'
                ? 'border-blue-500 text-blue-600'
                : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'
            }`}
          >
            Controle do Robô
          </button>
          <button
            onClick={() => setActiveTab('logs')}
            className={`py-4 px-1 border-b-2 font-medium text-sm ${
              activeTab === 'logs'
                ? 'border-blue-500 text-blue-600'
                : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'
            }`}
          >
            Logs do Sistema
          </button>
        </nav>
      </div>

      {/* Conteúdo */}
      <div className="p-6">
        {activeTab === 'robo' && (
          <div className="flex justify-between items-center mb-6">
            <h2 className="text-xl font-semibold">Controle do Robô</h2>
            <button
              onClick={handleLimparResultados}
              className="text-sm text-gray-500 hover:text-gray-700"
            >
              Limpar resultados
            </button>
          </div>
        )}
        {renderContent()}
      </div>
    </div>
  );
}
