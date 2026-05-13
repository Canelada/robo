import api from './apiClient';
import axios, { AxiosError } from 'axios';

// Interfaces para tipagem
interface SyncResponse {
  total: number;
  novos: number;
  atualizados: number;
  importados?: number;
  ignorados?: number;
  duracao?: string | number;
  erro?: string;
}

interface ApiErrorResponse {
  erro?: string;
  mensagem?: string;
  message?: string;
}

export interface ServiceResponse<T = unknown> {
  status: 'sucesso' | 'erro';
  mensagem: string;
  dados?: T;
}

interface TestarDadosReaisOptions {
  numero: string;
  limite?: number;
  marcarComoEnviado?: boolean;
}

interface TestarDadosReaisResponse {
  campanhaId: string;
  campanhaNome: string;
  numeroRedirecionamento: string;
  registrosProcessados: number;
  dataRealMantida?: boolean;
  resultado?: unknown;
}

interface DisparoResponse {
  sucesso?: boolean;
  status?: 'queued' | 'running' | 'done' | 'failed' | string;
  jobId?: number | string;
  modo?: 'teste' | 'producao' | string;
  numeroTeste?: string;
  campanhasProcessadas?: number;
  mensagensEnviadas?: number;
  [key: string]: unknown;
}

// Operações de sincronização
export const sincronizarAniversarios = async (): Promise<
  ServiceResponse<SyncResponse>
> => {
  try {
    const response = await api.post<SyncResponse>('/sync/sincronizar/ani');
    return {
      status: 'sucesso',
      mensagem: `Sincronização concluída! ${response.data.total} registros processados.`,
      dados: response.data,
    };
  } catch (error: unknown) {
    console.error('Erro ao sincronizar aniversários:', error);
    if (axios.isAxiosError(error)) {
      const axiosError = error as AxiosError<ApiErrorResponse>;
      return {
        status: 'erro',
        mensagem:
          axiosError.response?.data?.erro ||
          axiosError.response?.data?.mensagem ||
          'Erro ao sincronizar aniversários',
      };
    }
    return {
      status: 'erro',
      mensagem: 'Erro ao sincronizar aniversários',
    };
  }
};

export const sincronizarLembretes = async (): Promise<
  ServiceResponse<SyncResponse>
> => {
  try {
    const response = await api.post<SyncResponse>('/sync/sincronizar/cdb');
    return {
      status: 'sucesso',
      mensagem: `Sincronização concluída! ${response.data.total} registros processados.`,
      dados: response.data,
    };
  } catch (error: unknown) {
    console.error('Erro ao sincronizar lembretes:', error);
    if (axios.isAxiosError(error)) {
      const axiosError = error as AxiosError<ApiErrorResponse>;
      return {
        status: 'erro',
        mensagem:
          axiosError.response?.data?.erro ||
          axiosError.response?.data?.mensagem ||
          'Erro ao sincronizar lembretes',
      };
    }
    return {
      status: 'erro',
      mensagem: 'Erro ao sincronizar lembretes',
    };
  }
};

export const sincronizarAtrasos = async (): Promise<
  ServiceResponse<SyncResponse>
> => {
  try {
    const response = await api.post<SyncResponse>('/sync/sincronizar/atrcdb');
    return {
      status: 'sucesso',
      mensagem: `Sincronização concluída! ${response.data.total} registros processados.`,
      dados: response.data,
    };
  } catch (error: unknown) {
    console.error('Erro ao sincronizar atrasos:', error);
    if (axios.isAxiosError(error)) {
      const axiosError = error as AxiosError<ApiErrorResponse>;
      return {
        status: 'erro',
        mensagem:
          axiosError.response?.data?.erro ||
          axiosError.response?.data?.mensagem ||
          'Erro ao sincronizar atrasos',
      };
    }
    return {
      status: 'erro',
      mensagem: 'Erro ao sincronizar atrasos',
    };
  }
};

export const sincronizarSuspensos = async (): Promise<
  ServiceResponse<SyncResponse>
> => {
  try {
    const response = await api.post<SyncResponse>('/sync/sincronizar/sus');
    return {
      status: 'sucesso',
      mensagem: `Sincronização concluída! ${response.data.total} registros processados.`,
      dados: response.data,
    };
  } catch (error: unknown) {
    console.error('Erro ao sincronizar suspensos:', error);
    if (axios.isAxiosError(error)) {
      const axiosError = error as AxiosError<ApiErrorResponse>;
      return {
        status: 'erro',
        mensagem:
          axiosError.response?.data?.erro ||
          axiosError.response?.data?.mensagem ||
          'Erro ao sincronizar suspensos',
      };
    }
    return {
      status: 'erro',
      mensagem: 'Erro ao sincronizar suspensos',
    };
  }
};

// Sincronizar todos (método agregador)
export const sincronizarTodos = async (): Promise<ServiceResponse<Record<string, SyncResponse>>> => {
  try {
    const response = await api.post<{ resultados: Record<string, SyncResponse> }>(
      '/sync/sincronizar-todos'
    );
    return {
      status: 'sucesso',
      mensagem: 'Sincronização de todos os tipos concluída com sucesso.',
      dados: response.data.resultados,
    };
  } catch (error: unknown) {
    console.error('Erro ao sincronizar todos os tipos:', error);
    if (axios.isAxiosError(error)) {
      const axiosError = error as AxiosError<ApiErrorResponse>;
      return {
        status: 'erro',
        mensagem:
          axiosError.response?.data?.erro ||
          axiosError.response?.data?.mensagem ||
          'Erro ao sincronizar todos os tipos',
      };
    }
    return {
      status: 'erro',
      mensagem: 'Erro ao sincronizar todos os tipos',
    };
  }
};

// Função para verificar se uma string é um ID de campanha válido
const isValidCampaignId = (id: string): boolean => {
  // Aceita códigos internos legados e identificadores alfanuméricos curtos.
  return /^[a-zA-Z0-9]{10}$/.test(id);
};

// Operações do robô
export const dispararTodasCampanhas = async (
  numeroTeste: string = '',
  limite: number = 1
): Promise<ServiceResponse<DisparoResponse>> => {
  try {
    const payload = numeroTeste
      ? { numeroTeste, limitePorCampanha: limite }
      : { confirmarEnvioReal: true };

    const response = await api.post<DisparoResponse>('/robot/disparar-todos', payload);
    return {
      status: 'sucesso',
      mensagem: response.data.jobId
        ? `Disparo enfileirado com sucesso. Job #${response.data.jobId}.`
        : 'Campanhas disparadas com sucesso!',
      dados: response.data,
    };
  } catch (error: unknown) {
    console.error('Erro ao disparar campanhas:', error);
    if (axios.isAxiosError(error)) {
      const axiosError = error as AxiosError<ApiErrorResponse>;
      return {
        status: 'erro',
        mensagem:
          axiosError.response?.data?.erro ||
          axiosError.response?.data?.mensagem ||
          'Erro ao disparar campanhas',
      };
    }
    return {
      status: 'erro',
      mensagem: 'Erro ao disparar campanhas',
    };
  }
};

export const testarDadosReais = async (
  idOuNome: string,
  options: TestarDadosReaisOptions
): Promise<ServiceResponse<TestarDadosReaisResponse>> => {
  try {
    const { numero, limite = 1, marcarComoEnviado = false } = options;

    // Verifica se é um ID válido ou um nome de campanha
    const isId = isValidCampaignId(idOuNome);

    const endpoint = isId
      ? `/robot/testar-dados-reais/${idOuNome}`
      : `/robot/testar-dados-reais`;

    const payload = {
      numero,
      nome: isId ? undefined : idOuNome,
      limite,
      marcarComoEnviado,
    };

    const response = await api.post<TestarDadosReaisResponse>(endpoint, payload);
    return {
      status: 'sucesso',
      mensagem: 'Teste realizado com sucesso!',
      dados: response.data,
    };
  } catch (error: unknown) {
    console.error('Erro ao testar dados reais:', error);
    if (axios.isAxiosError(error)) {
      const axiosError = error as AxiosError<ApiErrorResponse>;
      return {
        status: 'erro',
        mensagem:
          axiosError.response?.data?.mensagem ||
          axiosError.response?.data?.erro ||
          'Erro ao testar dados reais',
      };
    }
    return {
      status: 'erro',
      mensagem: 'Erro ao testar dados reais',
    };
  }
};
