'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import FilterBar from './FilterBar';
import LoadingScreen from './LoadingScreen';
import { useFilter } from '../contexts/FilterContext';
import {
  DEFAULT_KPI_DATA,
  DashboardData,
  MessageLog,
  getDashboardData,
  getEnviosPorPeriodo,
} from '../services/dashboardService';

type DailyShipment = {
  data: string;
  dataFormatada?: string;
  quantidade: number;
  sucessos: number;
  espera?: number;
  erros?: number;
};

const successStatuses = new Set(['delivered', 'success', 'read', 'enviado']);
const errorStatuses = new Set(['erro', 'falha', 'failed', 'error']);

const statusMeta = {
  sucesso: { label: 'Sucesso', color: '#16a34a' },
  espera: { label: 'Espera', color: '#f59e0b' },
  erro: { label: 'Erro', color: '#dc2626' },
} as const;

type StatusCategory = keyof typeof statusMeta;

type ChartPayload = {
  name?: string;
  value?: number;
  color?: string;
  payload?: Record<string, unknown>;
};

type ChartTooltipProps = {
  active?: boolean;
  label?: string | number;
  payload?: ChartPayload[];
};

function getRangeDates(option: string) {
  if (option === 'custom') return {};
  const days = Number(option.replace('d', ''));
  if (!Number.isFinite(days)) return {};

  const end = new Date();
  const start = new Date();
  start.setDate(end.getDate() - days);
  start.setHours(0, 0, 0, 0);
  end.setHours(23, 59, 59, 999);

  return {
    dataInicio: start.toISOString(),
    dataFim: end.toISOString(),
    dias: days,
  };
}

function getMessageKey(message: MessageLog, index: number) {
  return String(message.id || message._id || message.traceid || index);
}

function getCampaignName(message: MessageLog) {
  return message.campanhanome || message.campanhaNome || message.ref || '-';
}

function getPhone(message: MessageLog) {
  return message.numero || message.celular || '-';
}

function getStatusCategory(status?: string): StatusCategory {
  const normalized = String(status || '').toLowerCase();
  if (successStatuses.has(normalized)) return 'sucesso';
  if (errorStatuses.has(normalized)) return 'erro';
  return 'espera';
}

function getMessageDateKey(message: MessageLog) {
  const value = message.created_at || message.createdAt;
  if (!value) return '';
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? '' : date.toISOString().slice(0, 10);
}

function formatShortDate(value: string) {
  return value.length >= 10 ? `${value.slice(8, 10)}/${value.slice(5, 7)}` : value;
}

function formatDate(value?: string) {
  if (!value) return '-';
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? '-' : date.toLocaleString('pt-BR');
}

function CampaignStatusTooltip({ active, payload }: ChartTooltipProps) {
  if (!active || !payload?.length) return null;
  const data = payload[0]?.payload || {};

  return (
    <div className="rounded-md border border-gray-200 bg-white px-3 py-2 text-sm shadow-lg">
      <p className="max-w-xs font-semibold text-gray-900">
        {String(data.campanha || '-')}
      </p>
      <div className="mt-2 space-y-1">
        {payload.map((item) => (
          <p key={item.name} className="flex items-center gap-2 text-gray-700">
            <span
              className="h-2.5 w-2.5 rounded-full"
              style={{ backgroundColor: item.color }}
            />
            {item.name}: {Number(item.value || 0).toLocaleString('pt-BR')}
          </p>
        ))}
      </div>
      <p className="mt-2 text-xs text-gray-500">
        Total: {Number(data.total || 0).toLocaleString('pt-BR')}
      </p>
    </div>
  );
}

export default function Dashboard() {
  const { dateRangeOption, searchQuery } = useFilter();
  const [dashboard, setDashboard] = useState<DashboardData>({
    kpi: DEFAULT_KPI_DATA,
    messages: [],
  });
  const [dailyShipments, setDailyShipments] = useState<DailyShipment[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [campaignFilters, setCampaignFilters] = useState<string[]>([]);
  const [resultFilters, setResultFilters] = useState<StatusCategory[]>([]);
  const [providerFilters, setProviderFilters] = useState<string[]>([]);

  const loadDashboard = useCallback(async () => {
    setLoading(true);
    setError(null);

    try {
      const range = getRangeDates(dateRangeOption);
      const [dashboardData, shipments] = await Promise.all([
        getDashboardData(range.dataInicio, range.dataFim),
        getEnviosPorPeriodo(range.dias, range.dataInicio, range.dataFim),
      ]);

      setDashboard(dashboardData);
      setDailyShipments(Array.isArray(shipments) ? shipments : []);
    } catch (requestError) {
      console.error('Erro ao buscar dashboard:', requestError);
      setError('Não foi possível carregar os dados do dashboard.');
    } finally {
      setLoading(false);
    }
  }, [dateRangeOption]);

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);

  const searchedMessages = useMemo(() => {
    const messages = dashboard.messages || [];
    const term = searchQuery.trim().toLowerCase();

    if (!term) return messages;

    return messages.filter((message) =>
      [
        getCampaignName(message),
        getPhone(message),
        message.contratante,
        message.contrato,
        message.numero_contrato,
        message.mensagem,
        message.status,
      ]
        .filter(Boolean)
        .some((value) => String(value).toLowerCase().includes(term))
    );
  }, [dashboard.messages, searchQuery]);

  const derivedFilters = useMemo(() => {
    const campaigns = new Map<string, number>();
    const providers = new Map<string, number>();

    searchedMessages.forEach((message) => {
      const campaign = getCampaignName(message);
      const provider = message.provider || 'sem provedor';

      campaigns.set(campaign, (campaigns.get(campaign) || 0) + 1);
      providers.set(provider, (providers.get(provider) || 0) + 1);
    });

    const toOptions = (items: Map<string, number>) =>
      Array.from(items.entries())
        .map(([value, count]) => ({ value, count }))
        .sort((a, b) => b.count - a.count || a.value.localeCompare(b.value));

    return {
      campaigns: toOptions(campaigns),
      providers: toOptions(providers),
      results: (Object.keys(statusMeta) as StatusCategory[]).map((key) => ({
        value: key,
        label: statusMeta[key].label,
        count: searchedMessages.filter(
          (message) => getStatusCategory(message.status) === key
        ).length,
      })),
    };
  }, [searchedMessages]);

  const filteredMessages = useMemo(
    () =>
      searchedMessages.filter((message) => {
        if (
          campaignFilters.length > 0 &&
          !campaignFilters.includes(getCampaignName(message))
        ) {
          return false;
        }

        if (
          resultFilters.length > 0 &&
          !resultFilters.includes(getStatusCategory(message.status))
        ) {
          return false;
        }

        if (
          providerFilters.length > 0 &&
          !providerFilters.includes(message.provider || 'sem provedor')
        ) {
          return false;
        }

        return true;
      }),
    [
      campaignFilters,
      providerFilters,
      resultFilters,
      searchedMessages,
    ]
  );

  const statusScopeMessages = useMemo(
    () =>
      searchedMessages.filter((message) => {
        if (
          campaignFilters.length > 0 &&
          !campaignFilters.includes(getCampaignName(message))
        ) {
          return false;
        }

        if (
          providerFilters.length > 0 &&
          !providerFilters.includes(message.provider || 'sem provedor')
        ) {
          return false;
        }

        return true;
      }),
    [campaignFilters, providerFilters, searchedMessages]
  );

  const activeDerivedFilters = [
    campaignFilters.length > 0,
    resultFilters.length > 0,
    providerFilters.length > 0,
  ].filter(Boolean).length;

  const clearDerivedFilters = () => {
    setCampaignFilters([]);
    setResultFilters([]);
    setProviderFilters([]);
  };

  const periodChartData = useMemo(() => {
    const days = new Map<
      string,
      {
        data: string;
        dataFormatada: string;
        sucesso: number;
        espera: number;
        erro: number;
        quantidade: number;
      }
    >();

    dailyShipments.forEach((item) => {
      days.set(item.data, {
        data: item.data,
        dataFormatada: item.dataFormatada || item.data,
        sucesso: 0,
        espera: 0,
        erro: 0,
        quantidade: 0,
      });
    });

    filteredMessages.forEach((message) => {
      const key = getMessageDateKey(message);
      if (!key) return;

      const current =
        days.get(key) ||
        {
          data: key,
          dataFormatada: formatShortDate(key),
          sucesso: 0,
          espera: 0,
          erro: 0,
          quantidade: 0,
        };
      const category = getStatusCategory(message.status);

      current[category] += 1;
      current.quantidade += 1;
      days.set(key, current);
    });

    return Array.from(days.values()).sort((a, b) => a.data.localeCompare(b.data));
  }, [dailyShipments, filteredMessages]);

  const filteredKpi = useMemo(() => {
    const total = filteredMessages.length;
    const sucessos = filteredMessages.filter(
      (message) => getStatusCategory(message.status) === 'sucesso'
    ).length;
    const campanhas = new Set(filteredMessages.map(getCampaignName));

    return {
      total,
      taxaSucesso: total ? (sucessos / total) * 100 : 0,
      campanhas: campanhas.size,
    };
  }, [filteredMessages]);

  const statusTotals = useMemo(() => {
    const totals: Record<StatusCategory, number> = {
      sucesso: 0,
      espera: 0,
      erro: 0,
    };

    statusScopeMessages.forEach((message) => {
      totals[getStatusCategory(message.status)] += 1;
    });

    return (Object.keys(statusMeta) as StatusCategory[]).map((key) => ({
      key,
      name: statusMeta[key].label,
      value: totals[key],
      color: statusMeta[key].color,
    }));
  }, [statusScopeMessages]);

  const campaignStatusData = useMemo(() => {
    const campaigns = new Map<
      string,
      {
        campanha: string;
        sucesso: number;
        espera: number;
        erro: number;
        total: number;
      }
    >();

    filteredMessages.forEach((message) => {
      const campanha = getCampaignName(message);
      const current =
        campaigns.get(campanha) ||
        {
          campanha,
          sucesso: 0,
          espera: 0,
          erro: 0,
          total: 0,
        };

      current[getStatusCategory(message.status)] += 1;
      current.total += 1;
      campaigns.set(campanha, current);
    });

    return Array.from(campaigns.values())
      .sort((a, b) => b.total - a.total)
      .slice(0, 10);
  }, [filteredMessages]);

  const selectedResultLabel =
    resultFilters.length === 0
      ? 'Todos os resultados'
      : resultFilters.map((result) => statusMeta[result].label).join(', ');

  if (loading) {
    return <LoadingScreen message="Carregando dashboard..." />;
  }

  return (
    <div className="space-y-6">
      <FilterBar />

      {error && (
        <div className="rounded-md border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {error}
        </div>
      )}

      <section className="rounded-lg border border-gray-200 bg-white p-5 shadow-sm">
        <div className="mb-4 flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-base font-semibold text-gray-900">
              Filtros derivados
            </h2>
            <p className="text-sm text-gray-500">
              {filteredMessages.length.toLocaleString('pt-BR')} de{' '}
              {searchedMessages.length.toLocaleString('pt-BR')} mensagens no
              período atual
            </p>
          </div>
          {activeDerivedFilters > 0 && (
            <button
              type="button"
              onClick={clearDerivedFilters}
              className="inline-flex h-9 items-center justify-center rounded-md border border-gray-300 px-3 text-sm font-medium text-gray-700 hover:bg-gray-50"
            >
              Limpar derivados
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
          <CampaignMultiSelect
            label="Campanha"
            selected={campaignFilters}
            onChange={setCampaignFilters}
            options={derivedFilters.campaigns}
            emptyLabel="Todas as campanhas"
            resetLabel="Todas"
          />
          <CampaignMultiSelect
            label="Resultado"
            selected={resultFilters}
            onChange={(value) => setResultFilters(value as StatusCategory[])}
            options={derivedFilters.results}
            emptyLabel="Todos os resultados"
            resetLabel="Todos"
          />
          <CampaignMultiSelect
            label="Provedor"
            selected={providerFilters}
            onChange={setProviderFilters}
            options={derivedFilters.providers}
            emptyLabel="Todos os provedores"
            resetLabel="Todos"
          />
        </div>
      </section>

      <section className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-4">
        <KpiCard
          label="Mensagens enviadas"
          value={filteredKpi.total.toLocaleString('pt-BR')}
          tone="blue"
        />
        <KpiCard
          label="Taxa de sucesso"
          value={`${filteredKpi.taxaSucesso.toFixed(1)}%`}
          tone="green"
        />
        <KpiCard
          label="Campanhas ativas"
          value={(dashboard.kpi.campanhasAtivas || 0).toLocaleString('pt-BR')}
          tone="amber"
        />
        <KpiCard
          label="Campanhas no filtro"
          value={filteredKpi.campanhas.toLocaleString('pt-BR')}
          tone="slate"
        />
      </section>

      <section className="grid grid-cols-1 gap-6 xl:grid-cols-3">
        <div className="rounded-lg border border-gray-200 bg-white p-5 shadow-sm xl:col-span-2">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-base font-semibold text-gray-900">
              Envios por período
            </h2>
            <span className="text-sm text-gray-500">
              {dailyShipments.length} dias
            </span>
          </div>
          <div className="h-80">
            {periodChartData.length === 0 ? (
              <div className="flex h-full w-full items-center justify-center text-sm text-gray-500">
                Nenhum envio no período selecionado
              </div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={periodChartData}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} />
                  <XAxis
                    dataKey="dataFormatada"
                    tick={{ fontSize: 12 }}
                    tickLine={false}
                  />
                  <YAxis allowDecimals={false} tick={{ fontSize: 12 }} />
                  <Tooltip content={<PeriodTooltip />} />
                  <Legend />
                  <Bar
                    dataKey="sucesso"
                    fill={statusMeta.sucesso.color}
                    name="Sucesso"
                    stackId="status"
                  />
                  <Bar
                    dataKey="espera"
                    fill={statusMeta.espera.color}
                    name="Espera"
                    stackId="status"
                  />
                  <Bar
                    dataKey="erro"
                    fill={statusMeta.erro.color}
                    name="Erro"
                    stackId="status"
                  />
                </BarChart>
              </ResponsiveContainer>
            )}
          </div>
        </div>

        <div className="rounded-lg border border-gray-200 bg-white p-5 shadow-sm">
          <div className="mb-4 flex items-start justify-between gap-3">
            <div>
              <h2 className="text-base font-semibold text-gray-900">
                Distribuição por status
              </h2>
              <p className="text-sm text-gray-500">
                Clique em um status para filtrar as mensagens
              </p>
            </div>
          </div>
          <div className="h-80">
            {statusScopeMessages.length === 0 ? (
              <div className="flex h-full w-full items-center justify-center text-sm text-gray-500">
                Nenhuma mensagem encontrada.
              </div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <PieChart onClick={() => setResultFilters([])}>
                  <Pie
                    data={statusTotals}
                    dataKey="value"
                    innerRadius={60}
                    nameKey="name"
                    outerRadius={95}
                    paddingAngle={3}
                  >
                    {statusTotals.map((entry) => (
                      <Cell
                        key={entry.key}
                        className="cursor-pointer outline-none"
                        fill={entry.color}
                        opacity={
                          resultFilters.length === 0 ||
                          resultFilters.includes(entry.key)
                            ? 1
                            : 0.35
                        }
                        onClick={(event) => {
                          event.stopPropagation();
                          setResultFilters((current) =>
                            current.includes(entry.key)
                              ? current.filter((item) => item !== entry.key)
                              : [...current, entry.key]
                          );
                        }}
                      />
                    ))}
                  </Pie>
                  <Tooltip content={<StatusTooltip />} />
                  <Legend />
                </PieChart>
              </ResponsiveContainer>
            )}
          </div>
        </div>
      </section>

      <section className="rounded-lg border border-gray-200 bg-white p-5 shadow-sm">
        <div className="mb-4 flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between">
          <h2 className="text-base font-semibold text-gray-900">
            Campanhas por status
          </h2>
          <span className="text-sm text-gray-500">
            Top 10 campanhas no filtro atual
          </span>
        </div>
        <div className="h-80">
          {campaignStatusData.length === 0 ? (
            <div className="flex h-full w-full items-center justify-center text-sm text-gray-500">
              Nenhuma campanha encontrada no filtro atual
            </div>
          ) : (
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={campaignStatusData}
                layout="vertical"
                margin={{ top: 10, right: 24, bottom: 8, left: 24 }}
              >
                <CartesianGrid horizontal={false} strokeDasharray="3 3" />
                <XAxis
                  allowDecimals={false}
                  tick={{ fontSize: 12 }}
                  type="number"
                />
                <YAxis
                  dataKey="campanha"
                  tick={{ fontSize: 12 }}
                  type="category"
                  width={160}
                />
                <Tooltip content={<CampaignStatusTooltip />} />
                <Legend />
                <Bar
                  dataKey="sucesso"
                  fill={statusMeta.sucesso.color}
                  name="Sucesso"
                  stackId="status"
                />
                <Bar
                  dataKey="espera"
                  fill={statusMeta.espera.color}
                  name="Espera"
                  stackId="status"
                />
                <Bar
                  dataKey="erro"
                  fill={statusMeta.erro.color}
                  name="Erro"
                  stackId="status"
                />
              </BarChart>
            </ResponsiveContainer>
          )}
        </div>
      </section>

      <section className="rounded-lg border border-gray-200 bg-white shadow-sm">
        <div className="flex flex-col gap-1 border-b border-gray-200 px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-base font-semibold text-gray-900">
              Últimas mensagens
            </h2>
            <p className="text-sm text-gray-500">{selectedResultLabel}</p>
          </div>
          {resultFilters.length > 0 && (
            <button
              type="button"
              onClick={() => setResultFilters([])}
              className="inline-flex h-8 items-center justify-center rounded-md border border-gray-300 px-3 text-sm font-medium text-gray-700 hover:bg-gray-50"
            >
              Ver todos os status
            </button>
          )}
        </div>
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-gray-200 text-sm">
            <thead className="bg-gray-50">
              <tr>
                <TableHead>Campanha</TableHead>
                <TableHead>Celular</TableHead>
                <TableHead>Contratante</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Data</TableHead>
                <TableHead>Mensagem</TableHead>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100 bg-white">
              {filteredMessages.slice(0, 20).map((message, index) => (
                <tr key={getMessageKey(message, index)} className="hover:bg-gray-50">
                  <TableCell>{getCampaignName(message)}</TableCell>
                  <TableCell>{getPhone(message)}</TableCell>
                  <TableCell>{message.contratante || '-'}</TableCell>
                  <TableCell>
                    <StatusBadge status={message.status} />
                  </TableCell>
                  <TableCell>
                    {formatDate(message.created_at || message.createdAt)}
                  </TableCell>
                  <TableCell className="max-w-md truncate">
                    {message.mensagem || '-'}
                  </TableCell>
                </tr>
              ))}
            </tbody>
          </table>
          {filteredMessages.length === 0 && (
            <div className="p-8 text-center text-sm text-gray-500">
              Nenhum log encontrado
            </div>
          )}
        </div>
      </section>
    </div>
  );
}

function PeriodTooltip({ active, label, payload }: ChartTooltipProps) {
  if (!active || !payload?.length) return null;
  const data = payload[0]?.payload || {};

  return (
    <div className="rounded-md border border-gray-200 bg-white px-3 py-2 text-sm shadow-lg">
      <p className="font-semibold text-gray-900">
        {String(data.data || label || '-')}
      </p>
      <div className="mt-2 space-y-1">
        {payload.map((item) => (
          <p key={item.name} className="flex items-center gap-2 text-gray-700">
            <span
              className="h-2.5 w-2.5 rounded-full"
              style={{ backgroundColor: item.color }}
            />
            {item.name}: {Number(item.value || 0).toLocaleString('pt-BR')}
          </p>
        ))}
      </div>
    </div>
  );
}

function StatusTooltip({ active, payload }: ChartTooltipProps) {
  if (!active || !payload?.length) return null;
  const item = payload[0];

  return (
    <div className="rounded-md border border-gray-200 bg-white px-3 py-2 text-sm shadow-lg">
      <p className="font-semibold text-gray-900">{item.name}</p>
      <p className="mt-1 text-gray-700">
        {Number(item.value || 0).toLocaleString('pt-BR')} mensagens
      </p>
    </div>
  );
}

function CampaignMultiSelect({
  label,
  selected,
  onChange,
  options,
  emptyLabel,
  resetLabel,
}: {
  label: string;
  selected: string[];
  onChange: (value: string[]) => void;
  options: { value: string; label?: string; count: number }[];
  emptyLabel: string;
  resetLabel: string;
}) {
  const toggle = (value: string) => {
    onChange(
      selected.includes(value)
        ? selected.filter((item) => item !== value)
        : [...selected, value]
    );
  };

  return (
    <div className="flex h-36 min-h-36 flex-col">
      <div className="mb-1 flex items-center justify-between gap-2">
        <span className="block text-xs font-semibold uppercase text-gray-500">
          {label}
        </span>
        {selected.length > 0 && (
          <button
            className="text-xs font-medium text-blue-600 hover:text-blue-800"
            onClick={() => onChange([])}
            type="button"
          >
            {resetLabel}
          </button>
        )}
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto overflow-x-hidden rounded-md border border-gray-300 bg-white px-3 py-2 shadow-sm">
        {options.length === 0 ? (
          <p className="text-sm text-gray-500">Nenhuma campanha</p>
        ) : (
          <div className="space-y-2">
            {options.map((option) => (
              <label
                key={option.value}
                className="flex h-6 cursor-pointer items-center gap-2 text-sm text-gray-800"
              >
                <input
                  checked={selected.includes(option.value)}
                  className="h-4 w-4 shrink-0 rounded border-gray-300 text-blue-600 focus:ring-blue-500"
                  onChange={() => toggle(option.value)}
                  type="checkbox"
                />
                <span className="min-w-0 flex-1 truncate">
                  {option.label || option.value}
                </span>
                <span className="text-xs text-gray-500">
                  {option.count.toLocaleString('pt-BR')}
                </span>
              </label>
            ))}
          </div>
        )}
      </div>
      <p className="mt-1 h-4 truncate text-xs text-gray-500">
        {selected.length === 0
          ? emptyLabel
          : `${selected.length} selecionado${selected.length > 1 ? 's' : ''}`}
      </p>
    </div>
  );
}

function KpiCard({
  label,
  value,
  tone,
}: {
  label: string;
  value: string;
  tone: 'blue' | 'green' | 'amber' | 'slate';
}) {
  const tones = {
    blue: 'border-blue-200 bg-blue-50 text-blue-900',
    green: 'border-green-200 bg-green-50 text-green-900',
    amber: 'border-amber-200 bg-amber-50 text-amber-900',
    slate: 'border-slate-200 bg-slate-50 text-slate-900',
  };

  return (
    <div className={`rounded-lg border p-5 shadow-sm ${tones[tone]}`}>
      <p className="text-sm font-medium opacity-80">{label}</p>
      <p className="mt-2 text-3xl font-bold">{value}</p>
    </div>
  );
}

function StatusBadge({ status }: { status?: string }) {
  const normalized = status?.toLowerCase() || 'desconhecido';
  const isSuccess = successStatuses.has(normalized);
  const isError = errorStatuses.has(normalized);
  const className = isSuccess
    ? 'bg-green-100 text-green-800'
    : isError
    ? 'bg-red-100 text-red-800'
    : 'bg-gray-100 text-gray-800';

  return (
    <span className={`rounded-full px-2 py-1 text-xs font-medium ${className}`}>
      {status || 'desconhecido'}
    </span>
  );
}

function TableHead({ children }: { children: React.ReactNode }) {
  return (
    <th className="px-5 py-3 text-left text-xs font-semibold uppercase text-gray-500">
      {children}
    </th>
  );
}

function TableCell({
  children,
  className = '',
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <td className={`whitespace-nowrap px-5 py-3 text-gray-700 ${className}`}>
      {children}
    </td>
  );
}
