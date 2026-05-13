import axios, { AxiosResponse } from 'axios';

const API_URL =
  process.env.NEXT_PUBLIC_API_URL ||
  (process.env.NODE_ENV === 'production'
    ? '/api'
    : 'http://localhost:5050/api');

// Interfaces para tipagem
interface MessageParams {
  page?: number;
  limit?: number;
  contrato?: string;
  celular?: string;
  dataInicio?: string;
  dataFim?: string;
}

interface TestarDadosReaisPayload {
  numero: string;
  nome?: string;
  limite?: number;
  marcarComoEnviado?: boolean;
}

// Cria uma instância do Axios com configurações base
const api = axios.create({
  baseURL: API_URL,
  headers: {
    'Content-Type': 'application/json',
  },
  timeout: 30000, // Timeout de 30 segundos para evitar esperas infinitas
});

api.interceptors.request.use((config) => {
  if (typeof window !== 'undefined') {
    const token = window.localStorage.getItem('auth_token');
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
  }

  return config;
});

// Interceptor para tratamento global de erros
api.interceptors.response.use(
  (response) => {
    return response;
  },
  (error) => {
    // Capturar erros de rede ou timeout
    if (!error.response) {
      console.error('Erro de rede ou servidor não disponível:', error.message);
      // Você pode implementar notificações aqui com uma biblioteca como react-toastify
    }

    // Tratamento especial para erros de autenticação
    if (error.response && error.response.status === 401) {
      console.error('Erro de autenticação. Redirecionando para login...');
      if (typeof window !== 'undefined' && window.location.pathname !== '/login') {
        window.localStorage.removeItem('auth_token');
        window.location.href = '/login';
      }
    }

    return Promise.reject(error);
  }
);

export default api;

// Funções auxiliares para endpoints específicos
export const dashboardService = {
  getSummary: (): Promise<AxiosResponse> => api.get('/dashboard/summary'),
  getEnviosPorPeriodo: (): Promise<AxiosResponse> =>
    api.get('/dashboard/envios'),
  getEnviosPorTipo: (): Promise<AxiosResponse> =>
    api.get('/dashboard/envios-por-tipo'),
  getCampanhas: (): Promise<AxiosResponse> => api.get('/dashboard/campanhas'),
  getLogsEnvio: (limit: number = 500): Promise<AxiosResponse> =>
    api.get(`/dashboard/logs-envio?limit=${limit}`),
  getMessages: (params: MessageParams = {}): Promise<AxiosResponse> =>
    api.get('/dashboard/messages', { params }),
  getSystemStatus: (): Promise<AxiosResponse> =>
    api.get('/dashboard/system-status'),
};

export const robotService = {
  dispararTodos: (): Promise<AxiosResponse> =>
    api.post('/robot/disparar-todos'),
  testarDadosReais: (
    id: string | null,
    data: TestarDadosReaisPayload
  ): Promise<AxiosResponse> =>
    api.post(`/robot/testar-dados-reais/${id || ''}`, data),
};

export const syncService = {
  sincronizarTudo: (): Promise<AxiosResponse> =>
    api.post('/sync/sincronizar-todos'),
  sincronizarTipo: (tipo: string): Promise<AxiosResponse> =>
    api.post(`/sync/sincronizar/${tipo}`),
  sincronizarAni: (): Promise<AxiosResponse> =>
    api.post('/sync/sincronizar/ani'),
  sincronizarCdb: (): Promise<AxiosResponse> =>
    api.post('/sync/sincronizar/cdb'),
  sincronizarAtrCdb: (): Promise<AxiosResponse> =>
    api.post('/sync/sincronizar/atrcdb'),
  sincronizarSus: (): Promise<AxiosResponse> =>
    api.post('/sync/sincronizar/sus'),
};
