import apiClient from './apiClient';

// Tipos
export type KpiData = {
  totalEnviados: number;
  taxaSucesso: number;
  alertas?: number;
  totalMensalidadesAtuais?: number;
  taxaConversao?: number;
  totalCampanhas?: number;
  campanhasAtivas?: number;
  variacao?: {
    campanhas: number;
    enviados: number;
    ativas: number;
    sucesso: number;
  };
};

export type MessageLog = {
  id?: number;
  _id?: string;
  campanhaid?: string;
  campanhaId?: string;
  campanhanome?: string;
  campanhaNome?: string;
  numero?: string;
  celular: string;
  status: string;
  mensagem?: string;
  ref?: string;
  contrato?: string;
  numeroContrato?: string;
  numero_contrato?: string;
  inscricao?: string;
  createdAt?: string;
  enviada?: string;
  contratante?: string;
  created_at?: string;
  updated_at?: string;
  erro_tecnico?: string;
  contexto?: string;
  provider?: string;
  dispatchid?: string;
  traceid?: string;
  response?: string;
};

export type DashboardData = {
  kpi: KpiData;
  messages?: MessageLog[];
};

export type CampanhaData = {
  id?: number;
  nome?: string;
  codigo?: string;
  provider?: string;
  template_id?: string;
  template_mensagem?: string;
  canal?: string;
  tipo?: string;
  ativa?: boolean;
  status?: string;
  created_at?: string;
  updated_at?: string;
  ultimoEnvio?: string | null;
};

// Valores padrão
export const DEFAULT_KPI_DATA: KpiData = {
  totalEnviados: 0,
  taxaSucesso: 0,
  alertas: 0,
  totalMensalidadesAtuais: 0,
  taxaConversao: 0,
  totalCampanhas: 0,
  campanhasAtivas: 0,
  variacao: {
    campanhas: 0,
    enviados: 0,
    ativas: 0,
    sucesso: 0,
  },
};

// Auxiliar para cálculo local de KPIs (fallback)
const calculateKpisFromMessages = (messages: MessageLog[]): KpiData => {
  const totalEnviados = messages.length;
  const entregues = messages.filter((msg) =>
    ['delivered', 'success', 'read', 'enviado'].includes(msg.status)
  ).length;

  const taxaSucesso = totalEnviados > 0 ? (entregues / totalEnviados) * 100 : 0;

  const campanhasUnicas = new Set(
    messages.map((msg) => msg.ref || msg.contrato || msg.numeroContrato)
  );

  return {
    totalEnviados,
    taxaSucesso,
    alertas: 0,
    totalCampanhas: campanhasUnicas.size,
    campanhasAtivas: campanhasUnicas.size,
    variacao: {
      campanhas: 0,
      enviados: 0,
      ativas: 0,
      sucesso: 0,
    },
  };
};

// 🧠 GET /dashboard (principal)
export const getDashboardData = async (
  dataInicio?: string | null,
  dataFim?: string | null
): Promise<DashboardData> => {
  const params = new URLSearchParams();
  if (dataInicio) params.append('dataInicio', dataInicio);
  if (dataFim) params.append('dataFim', dataFim);

  try {
    const res = await apiClient.get(`/dashboard?${params.toString()}`);
    if (res.data?.kpi) return res.data;
    if (Array.isArray(res.data)) {
      const kpi = calculateKpisFromMessages(res.data);
      return { kpi };
    }
  } catch {
    console.warn('Erro no /dashboard, tentando fallback via /messages...');
    try {
      const msgRes = await apiClient.get(`/dashboard/messages`);
      const mensagens = msgRes.data?.data || msgRes.data || [];
      const kpi = calculateKpisFromMessages(mensagens);
      return { kpi };
    } catch (fallbackErr) {
      console.error('Fallback também falhou:', fallbackErr);
    }
  }

  return { kpi: DEFAULT_KPI_DATA };
};

// 📊 GET /dashboard/envios (dados para gráfico de barras)
export const getEnviosPorPeriodo = async (
  dias?: number | null,
  dataInicio?: string | null,
  dataFim?: string | null
) => {
  const params = new URLSearchParams();
  if (dias) params.append('dias', dias.toString());
  if (dataInicio) params.append('dataInicio', dataInicio);
  if (dataFim) params.append('dataFim', dataFim);

  const res = await apiClient.get(`/dashboard/envios?${params.toString()}`);
  return res.data;
};

// 📄 GET /dashboard/logs-envio (tabela de mensagens)
export const getMessageLogs = async (
  dataInicio?: string | null,
  dataFim?: string | null,
  limit = 1000
): Promise<MessageLog[]> => {
  const params = new URLSearchParams();
  if (dataInicio) params.append('dataInicio', dataInicio);
  if (dataFim) params.append('dataFim', dataFim);
  params.append('limit', limit.toString());

  try {
    const res = await apiClient.get(
      `/dashboard/logs-envio?${params.toString()}`
    );
    return Array.isArray(res.data) ? res.data : [];
  } catch (err) {
    console.error('Erro ao buscar logs de envio:', err);
    return [];
  }
};

// 📋 GET /dashboard/campanhas
export const getCampanhas = async (): Promise<CampanhaData[]> => {
  const res = await apiClient.get('/campaigns');
  return Array.isArray(res.data) ? res.data : [];
};

export const createCampanha = async (
  data: Pick<CampanhaData, 'nome' | 'codigo' | 'tipo'> &
    Partial<
      Pick<
        CampanhaData,
        'provider' | 'template_id' | 'template_mensagem' | 'canal' | 'ativa'
      >
    >
): Promise<CampanhaData> => {
  const res = await apiClient.post('/campaigns', data);
  return res.data;
};

export const updateCampanha = async (
  id: string | number,
  data: Partial<
    Pick<
      CampanhaData,
      'provider' | 'template_id' | 'template_mensagem' | 'canal' | 'ativa'
    >
  >
): Promise<CampanhaData> => {
  const res = await apiClient.put(`/campaigns/${id}`, data);
  return res.data;
};

export const deleteCampanha = async (
  id: string | number
): Promise<CampanhaData> => {
  const res = await apiClient.delete(`/campaigns/${id}`);
  return res.data;
};

// ✅ GET /dashboard/status
export const getSystemStatus = async () => {
  const res = await apiClient.get('/dashboard/status');
  return res.data;
};

// 🔍 GET /dashboard/messages com paginação
export const getMessages = async (
  page = 1,
  limit = 500,
  dataInicio?: string,
  dataFim?: string
) => {
  const params = new URLSearchParams();
  params.append('limit', limit.toString());
  params.append('skip', ((page - 1) * limit).toString());
  params.append('withMetadata', 'true');
  if (dataInicio) params.append('dataInicio', dataInicio);
  if (dataFim) params.append('dataFim', dataFim);

  const res = await apiClient.get(`/dashboard/messages?${params.toString()}`);
  return res.data;
};

// 🔍 Filtro por contrato/celular
export const getFilteredMessages = async (
  filtro: { contrato?: string; celular?: string },
  dataInicio?: string,
  dataFim?: string,
  page = 1,
  limit = 500
) => {
  const params = new URLSearchParams();
  if (filtro.contrato) params.append('contrato', filtro.contrato);
  if (filtro.celular) params.append('celular', filtro.celular);
  if (dataInicio) params.append('dataInicio', dataInicio);
  if (dataFim) params.append('dataFim', dataFim);
  params.append('limit', limit.toString());
  params.append('skip', ((page - 1) * limit).toString());
  params.append('withMetadata', 'true');

  const res = await apiClient.get(`/dashboard/messages?${params.toString()}`);
  return res.data;
};

// Helpers de data
export const formatDateForBackend = (date: Date): string => {
  return date.toISOString();
};

export const prepareDateRange = (
  startDate: Date,
  endDate: Date
): { startDateFormatted: string; endDateFormatted: string } => {
  const start = new Date(startDate);
  start.setHours(0, 0, 0, 0);
  const end = new Date(endDate);
  end.setHours(23, 59, 59, 999);

  return {
    startDateFormatted: formatDateForBackend(start),
    endDateFormatted: formatDateForBackend(end),
  };
};

// Aliases legados
export const getSummary = getDashboardData;
export const getEnvios = getEnviosPorPeriodo;
export const getMessagesLegacy = getMessageLogs;
