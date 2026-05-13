'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  DispatchJob,
  DispatchJobStatus,
  getDispatchJobs,
} from '../services/dispatchJobService';
import { useAppContext } from '../contexts/AppContext';

type StatusFilter = DispatchJobStatus | 'all';

const statusOptions: Array<{ value: StatusFilter; label: string }> = [
  { value: 'all', label: 'Todos' },
  { value: 'queued', label: 'Na fila' },
  { value: 'running', label: 'Rodando' },
  { value: 'retry', label: 'Retry' },
  { value: 'failed', label: 'Falhou' },
  { value: 'done', label: 'Concluído' },
];

const statusLabels: Record<DispatchJobStatus, string> = {
  queued: 'Na fila',
  running: 'Rodando',
  retry: 'Retry',
  failed: 'Falhou',
  done: 'Concluído',
};

const statusStyles: Record<DispatchJobStatus, string> = {
  queued: 'bg-yellow-50 text-yellow-800 border-yellow-200',
  running: 'bg-blue-50 text-blue-800 border-blue-200',
  retry: 'bg-orange-50 text-orange-800 border-orange-200',
  failed: 'bg-red-50 text-red-800 border-red-200',
  done: 'bg-green-50 text-green-800 border-green-200',
};

function formatDate(value?: string | null) {
  if (!value) return '-';
  return new Intl.DateTimeFormat('pt-BR', {
    dateStyle: 'short',
    timeStyle: 'short',
  }).format(new Date(value));
}

function formatPayload(job: DispatchJob) {
  const payload = job.payload || {};
  const parts = [
    payload.campanhaId ? `Campanha ${payload.campanhaId}` : null,
    payload.numeroTeste ? `Teste ${payload.numeroTeste}` : 'Produção',
    payload.limitePorCampanha ? `Limite ${payload.limitePorCampanha}` : null,
    payload.enviarRelatorioAoFinal ? 'Relatório ao final' : null,
  ].filter(Boolean);

  return parts.join(' · ') || '-';
}

export default function DispatchJobPanel() {
  const { addNotification } = useAppContext();
  const [jobs, setJobs] = useState<DispatchJob[]>([]);
  const [summary, setSummary] = useState<Record<DispatchJobStatus, number>>({
    queued: 0,
    running: 0,
    retry: 0,
    failed: 0,
    done: 0,
  });
  const [status, setStatus] = useState<StatusFilter>('all');
  const [loading, setLoading] = useState(true);

  const loadJobs = useCallback(async () => {
    try {
      setLoading(true);
      const data = await getDispatchJobs({ status, limit: 50 });
      setJobs(data.jobs);
      setSummary(data.resumo);
    } catch (error) {
      console.error('Erro ao carregar fila de disparos:', error);
      addNotification?.('error', 'Erro ao carregar fila de disparos');
    } finally {
      setLoading(false);
    }
  }, [addNotification, status]);

  useEffect(() => {
    loadJobs();
  }, [loadJobs]);

  const cards = useMemo(
    () =>
      statusOptions
        .filter((option) => option.value !== 'all')
        .map((option) => ({
          ...option,
          total: summary[option.value as DispatchJobStatus] || 0,
        })),
    [summary]
  );

  return (
    <section className="rounded-lg border border-gray-200 bg-white shadow-sm">
      <div className="flex flex-col gap-4 border-b border-gray-200 px-5 py-4 lg:flex-row lg:items-center lg:justify-between">
        <div>
          <h2 className="text-lg font-semibold text-gray-900">
            Fila de disparos
          </h2>
          <p className="text-sm text-gray-500">
            Acompanhe jobs enfileirados, em execução, concluídos e com falha.
          </p>
        </div>
        <div className="flex gap-3">
          <select
            className="rounded-md border border-gray-300 px-3 py-2 text-sm"
            value={status}
            onChange={(event) => setStatus(event.target.value as StatusFilter)}
          >
            {statusOptions.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
          <button
            className="rounded-md bg-gray-900 px-4 py-2 text-sm font-medium text-white disabled:opacity-60"
            onClick={loadJobs}
            disabled={loading}
          >
            {loading ? 'Atualizando...' : 'Atualizar'}
          </button>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3 p-5 md:grid-cols-5">
        {cards.map((card) => (
          <button
            key={card.value}
            className="rounded-md border border-gray-200 px-4 py-3 text-left transition hover:border-gray-400"
            onClick={() => setStatus(card.value)}
          >
            <p className="text-xs font-medium text-gray-500">{card.label}</p>
            <p className="mt-1 text-2xl font-semibold text-gray-900">
              {card.total}
            </p>
          </button>
        ))}
      </div>

      <div className="max-h-[420px] overflow-auto border-t border-gray-100">
        <table className="min-w-[1100px] divide-y divide-gray-200">
          <thead className="sticky top-0 z-10 bg-gray-50 shadow-sm">
            <tr>
              <th className="px-5 py-3 text-left text-xs font-medium uppercase text-gray-500">
                Job
              </th>
              <th className="px-5 py-3 text-left text-xs font-medium uppercase text-gray-500">
                Status
              </th>
              <th className="px-5 py-3 text-left text-xs font-medium uppercase text-gray-500">
                Payload
              </th>
              <th className="px-5 py-3 text-left text-xs font-medium uppercase text-gray-500">
                Tentativas
              </th>
              <th className="px-5 py-3 text-left text-xs font-medium uppercase text-gray-500">
                Criado
              </th>
              <th className="px-5 py-3 text-left text-xs font-medium uppercase text-gray-500">
                Finalizado
              </th>
              <th className="px-5 py-3 text-left text-xs font-medium uppercase text-gray-500">
                Resultado
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-100 bg-white">
            {loading && jobs.length === 0 ? (
              <tr>
                <td className="px-5 py-8 text-center text-sm text-gray-500" colSpan={7}>
                  Carregando jobs...
                </td>
              </tr>
            ) : jobs.length === 0 ? (
              <tr>
                <td className="px-5 py-8 text-center text-sm text-gray-500" colSpan={7}>
                  Nenhum job encontrado.
                </td>
              </tr>
            ) : (
              jobs.map((job) => (
                <tr key={job.id}>
                  <td className="px-5 py-4 text-sm font-medium text-gray-900">
                    #{job.id}
                    <span className="block text-xs font-normal text-gray-500">
                      {job.tipo}
                    </span>
                  </td>
                  <td className="px-5 py-4 text-sm">
                    <span
                      className={`inline-flex rounded-full border px-2 py-1 text-xs font-medium ${statusStyles[job.status]}`}
                    >
                      {statusLabels[job.status]}
                    </span>
                  </td>
                  <td className="max-w-xs px-5 py-4 text-sm text-gray-600">
                    {formatPayload(job)}
                    {job.error_message && (
                      <span className="mt-1 block text-xs text-red-600">
                        {job.error_message}
                      </span>
                    )}
                  </td>
                  <td className="px-5 py-4 text-sm text-gray-600">
                    {job.attempts}/{job.max_attempts}
                  </td>
                  <td className="px-5 py-4 text-sm text-gray-600">
                    {formatDate(job.created_at)}
                  </td>
                  <td className="px-5 py-4 text-sm text-gray-600">
                    {formatDate(job.finished_at)}
                  </td>
                  <td className="px-5 py-4 text-sm text-gray-600">
                    {job.result
                      ? `${job.result.enviados || 0}/${job.result.total || 0} enviados`
                      : '-'}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </section>
  );
}
