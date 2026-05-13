import api from './apiClient';

export type DispatchJobStatus = 'queued' | 'running' | 'retry' | 'failed' | 'done';

export type DispatchJob = {
  id: number;
  tipo: string;
  payload: {
    numeroTeste?: string | null;
    limitePorCampanha?: number;
    campanhaId?: string | null;
    enviarRelatorioAoFinal?: boolean;
  };
  status: DispatchJobStatus;
  attempts: number;
  max_attempts: number;
  locked_at?: string | null;
  started_at?: string | null;
  finished_at?: string | null;
  error_message?: string | null;
  result?: {
    total?: number;
    enviados?: number;
    erros?: number;
    pulados?: number;
  } | null;
  created_at: string;
  updated_at: string;
};

export type DispatchJobSummary = Record<DispatchJobStatus, number>;

export type DispatchJobListResponse = {
  resumo: DispatchJobSummary;
  jobs: DispatchJob[];
  pagination: {
    limit: number;
    offset: number;
    returned: number;
  };
};

export async function getDispatchJobs(params: {
  status?: DispatchJobStatus | 'all';
  limit?: number;
  offset?: number;
} = {}): Promise<DispatchJobListResponse> {
  const { status = 'all', limit = 50, offset = 0 } = params;
  const response = await api.get<DispatchJobListResponse>('/dispatch-jobs', {
    params: {
      status: status === 'all' ? undefined : status,
      limit,
      offset,
    },
  });

  return response.data;
}
