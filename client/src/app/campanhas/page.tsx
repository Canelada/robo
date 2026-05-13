'use client';

import { useEffect, useMemo, useState } from 'react';
import type React from 'react';
import axios from 'axios';
import Layout from '../../components/Layout';
import LoadingScreen from '../../components/LoadingScreen';
import CampaignTemplateAdmin from '../../components/CampaignTemplateAdmin';
import DispatchJobPanel from '../../components/DispatchJobPanel';
import { useAppContext } from '../../contexts/AppContext';
import { useAuth } from '../../contexts/AuthContext';
import {
  createCampanha,
  deleteCampanha,
  getCampanhas,
  CampanhaData,
} from '../../services/dashboardService';

function getCampaignId(campaign: CampanhaData) {
  return campaign.codigo || String(campaign.id || '');
}

function getCampaignStatus(campaign: CampanhaData) {
  if (campaign.status) return campaign.status;
  return campaign.ativa ? 'Ativa' : 'Inativa';
}

function normalizeCode(value: string) {
  return value.trim().toUpperCase().replace(/\s+/g, '_');
}

function validateCampaignForm(campaign: {
  nome: string;
  codigo: string;
  tipo: string;
}) {
  if (campaign.nome.trim().length < 2) {
    return 'Informe um nome com pelo menos 2 caracteres.';
  }

  if (normalizeCode(campaign.codigo).length < 2) {
    return 'Informe um código com pelo menos 2 caracteres.';
  }

  if (normalizeCode(campaign.codigo).length > 80) {
    return 'O código deve ter no máximo 80 caracteres.';
  }

  if (normalizeCode(campaign.tipo).length < 2) {
    return 'Informe um tipo com pelo menos 2 caracteres.';
  }

  if (normalizeCode(campaign.tipo).length > 50) {
    return 'O tipo deve ter no máximo 50 caracteres.';
  }

  return null;
}

export default function CampanhasPage() {
  const { addNotification } = useAppContext();
  const { user } = useAuth();
  const isAdmin = user?.role === 'admin';
  const [campaigns, setCampaigns] = useState<CampanhaData[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [showCreate, setShowCreate] = useState(false);
  const [creating, setCreating] = useState(false);
  const [deletingId, setDeletingId] = useState<string | number | null>(null);
  const [templatesKey, setTemplatesKey] = useState(0);
  const [newCampaign, setNewCampaign] = useState({
    nome: '',
    codigo: '',
    tipo: '',
    provider: 'zenvia',
    canal: 'whatsapp',
    ativa: true,
  });

  useEffect(() => {
    const loadCampaigns = async () => {
      setLoading(true);
      setError(null);

      try {
        setCampaigns(await getCampanhas());
      } catch (requestError) {
        console.error('Erro ao carregar campanhas:', requestError);
        setError('Não foi possível carregar as campanhas.');
      } finally {
        setLoading(false);
      }
    };

    loadCampaigns();
  }, []);

  const handleCreateCampaign = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!isAdmin) return;

    const validationMessage = validateCampaignForm(newCampaign);
    if (validationMessage) {
      addNotification?.('warning', validationMessage);
      return;
    }

    try {
      setCreating(true);
      const payload = {
        nome: newCampaign.nome.trim(),
        codigo: normalizeCode(newCampaign.codigo),
        tipo: normalizeCode(newCampaign.tipo),
        provider: newCampaign.provider,
        canal: newCampaign.canal,
        ativa: newCampaign.ativa,
      };
      const created = await createCampanha(payload);
      setCampaigns((current) =>
        [...current, created].sort((a, b) =>
          `${a.tipo || ''}${a.nome || ''}`.localeCompare(
            `${b.tipo || ''}${b.nome || ''}`
          )
        )
      );
      setTemplatesKey((key) => key + 1);
      setShowCreate(false);
      setNewCampaign({
        nome: '',
        codigo: '',
        tipo: '',
        provider: 'zenvia',
        canal: 'whatsapp',
        ativa: true,
      });
      addNotification?.('success', 'Campanha criada');
    } catch (requestError) {
      console.error('Erro ao criar campanha:', requestError);
      if (axios.isAxiosError(requestError)) {
        console.error('Resposta da API ao criar campanha:', requestError.response?.data);
      }
      const message = axios.isAxiosError(requestError)
        ? requestError.response?.data?.erro ||
          requestError.response?.data?.errors?.[0]?.msg ||
          'Erro ao criar campanha'
        : 'Erro ao criar campanha';
      addNotification?.('error', message);
    } finally {
      setCreating(false);
    }
  };

  const filteredCampaigns = useMemo(() => {
    const term = search.trim().toLowerCase();
    if (!term) return campaigns;

    return campaigns.filter((campaign) =>
      [campaign.nome, campaign.tipo, getCampaignId(campaign), getCampaignStatus(campaign)]
        .filter(Boolean)
        .some((value) => String(value).toLowerCase().includes(term))
    );
  }, [campaigns, search]);

  const handleDeleteCampaign = async (campaign: CampanhaData) => {
    if (!isAdmin) return;

    const campaignId = campaign.id || campaign.codigo;
    if (!campaignId) return;

    const confirmed = window.confirm(
      `Deseja apagar a campanha "${campaign.nome || campaign.codigo}"?`
    );
    if (!confirmed) return;

    try {
      setDeletingId(campaignId);
      await deleteCampanha(campaignId);
      setCampaigns((current) =>
        current.filter((item) => (item.id || item.codigo) !== campaignId)
      );
      setTemplatesKey((key) => key + 1);
      addNotification?.('success', 'Campanha apagada');
    } catch (requestError) {
      console.error('Erro ao apagar campanha:', requestError);
      const message = axios.isAxiosError(requestError)
        ? requestError.response?.data?.erro || 'Erro ao apagar campanha'
        : 'Erro ao apagar campanha';
      addNotification?.('error', message);
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <Layout>
      {loading ? (
        <LoadingScreen message="Carregando campanhas..." />
      ) : (
        <div className="space-y-6">
          <div className="flex flex-col gap-4 rounded-lg border border-gray-200 bg-white p-5 shadow-sm md:flex-row md:items-center md:justify-between">
            <div>
              <h1 className="text-2xl font-bold text-gray-900">Campanhas</h1>
              <p className="mt-1 text-sm text-gray-500">
                {isAdmin
                  ? 'Configuração, disparo, testes e acompanhamento das campanhas.'
                  : 'Acompanhamento das campanhas disponíveis.'}
              </p>
            </div>
            <div className="flex w-full flex-col gap-3 sm:flex-row md:w-auto">
              <input
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                className="w-full rounded-md border border-gray-300 px-3 py-2 text-sm shadow-sm focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500 md:w-72"
                placeholder="Buscar campanha..."
                type="search"
              />
              {isAdmin && (
                <button
                  className="rounded-md bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700"
                  onClick={() => setShowCreate((current) => !current)}
                  type="button"
                >
                  Nova campanha
                </button>
              )}
            </div>
          </div>

          {isAdmin && showCreate && (
            <form
              onSubmit={handleCreateCampaign}
              className="grid gap-3 rounded-lg border border-gray-200 bg-white p-5 shadow-sm lg:grid-cols-12"
            >
              <label className="lg:col-span-3">
                <span className="mb-1 block text-xs font-semibold uppercase text-gray-500">
                  Nome
                </span>
                <input
                  className="h-10 w-full rounded-md border border-gray-300 px-3 text-sm"
                  value={newCampaign.nome}
                  onChange={(event) =>
                    setNewCampaign({ ...newCampaign, nome: event.target.value })
                  }
                  required
                />
              </label>
              <label className="lg:col-span-2">
                <span className="mb-1 block text-xs font-semibold uppercase text-gray-500">
                  Código
                </span>
                <input
                  className="h-10 w-full rounded-md border border-gray-300 px-3 text-sm uppercase"
                  value={newCampaign.codigo}
                  onChange={(event) =>
                    setNewCampaign({
                      ...newCampaign,
                      codigo: event.target.value.toUpperCase(),
                    })
                  }
                  required
                />
              </label>
              <label className="lg:col-span-2">
                <span className="mb-1 block text-xs font-semibold uppercase text-gray-500">
                  Tipo
                </span>
                <input
                  className="h-10 w-full rounded-md border border-gray-300 px-3 text-sm uppercase"
                  value={newCampaign.tipo}
                  onChange={(event) =>
                    setNewCampaign({
                      ...newCampaign,
                      tipo: event.target.value.toUpperCase(),
                    })
                  }
                  required
                />
              </label>
              <label className="lg:col-span-2">
                <span className="mb-1 block text-xs font-semibold uppercase text-gray-500">
                  Provedor
                </span>
                <select
                  className="h-10 w-full rounded-md border border-gray-300 px-3 text-sm"
                  value={newCampaign.provider}
                  onChange={(event) =>
                    setNewCampaign({ ...newCampaign, provider: event.target.value })
                  }
                >
                  <option value="zenvia">zenvia</option>
                  <option value="blip">blip</option>
                  <option value="totalvoice">totalvoice</option>
                </select>
              </label>
              <label className="lg:col-span-1">
                <span className="mb-1 block text-xs font-semibold uppercase text-gray-500">
                  Canal
                </span>
                <select
                  className="h-10 w-full rounded-md border border-gray-300 px-3 text-sm"
                  value={newCampaign.canal}
                  onChange={(event) =>
                    setNewCampaign({ ...newCampaign, canal: event.target.value })
                  }
                >
                  <option value="whatsapp">whatsapp</option>
                  <option value="sms">sms</option>
                </select>
              </label>
              <div className="flex items-end gap-3 lg:col-span-2">
                <label className="flex h-10 items-center gap-2 text-sm text-gray-700">
                  <input
                    checked={newCampaign.ativa}
                    onChange={(event) =>
                      setNewCampaign({
                        ...newCampaign,
                        ativa: event.target.checked,
                      })
                    }
                    type="checkbox"
                  />
                  Ativa
                </label>
                <button
                  className="h-10 flex-1 rounded-md bg-gray-900 px-4 text-sm font-medium text-white disabled:opacity-60"
                  disabled={creating}
                  type="submit"
                >
                  {creating ? 'Criando...' : 'Criar'}
                </button>
              </div>
            </form>
          )}

          {error && (
            <div className="rounded-md border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
              {error}
            </div>
          )}

          <section className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <Metric label="Total" value={campaigns.length} />
            <Metric
              label="Ativas"
              value={campaigns.filter((campaign) => campaign.ativa).length}
            />
          </section>

          <section className="overflow-hidden rounded-lg border border-gray-200 bg-white shadow-sm">
            <div className="overflow-x-auto">
              <table className="min-w-full divide-y divide-gray-200 text-sm">
                <thead className="bg-gray-50">
                  <tr>
                    <Head>Nome</Head>
                    <Head>Código</Head>
                    <Head>Provedor</Head>
                    <Head>Tipo</Head>
                    <Head>Status</Head>
                    {isAdmin && <Head>Ações</Head>}
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100 bg-white">
                  {filteredCampaigns.map((campaign) => (
                    <tr key={getCampaignId(campaign)} className="hover:bg-gray-50">
                      <Cell className="font-medium text-gray-900">
                        {campaign.nome || '-'}
                      </Cell>
                      <Cell>{getCampaignId(campaign) || '-'}</Cell>
                      <Cell>{campaign.provider || '-'}</Cell>
                      <Cell>{campaign.tipo || '-'}</Cell>
                      <Cell>
                        <span
                          className={`rounded-full px-2 py-1 text-xs font-medium ${
                            campaign.ativa
                              ? 'bg-green-100 text-green-800'
                              : 'bg-gray-100 text-gray-800'
                          }`}
                        >
                          {getCampaignStatus(campaign)}
                        </span>
                      </Cell>
                      {isAdmin && (
                        <Cell>
                          <button
                            className="rounded-md border border-red-200 px-3 py-1.5 text-xs font-medium text-red-700 hover:bg-red-50 disabled:opacity-60"
                            disabled={deletingId === (campaign.id || campaign.codigo)}
                            onClick={() => handleDeleteCampaign(campaign)}
                            type="button"
                          >
                            {deletingId === (campaign.id || campaign.codigo)
                              ? 'Apagando...'
                              : 'Apagar'}
                          </button>
                        </Cell>
                      )}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {filteredCampaigns.length === 0 && (
              <div className="p-8 text-center text-sm text-gray-500">
                Nenhuma campanha encontrada.
              </div>
            )}
          </section>

          {isAdmin && (
            <>
              <CampaignTemplateAdmin key={templatesKey} />
              <DispatchJobPanel />
            </>
          )}
        </div>
      )}
    </Layout>
  );
}

function Metric({ label, value }: { label: string; value: number }) {
  return (
    <div className="rounded-lg border border-gray-200 bg-white p-5 shadow-sm">
      <p className="text-sm font-medium text-gray-500">{label}</p>
      <p className="mt-2 text-3xl font-bold text-gray-900">
        {value.toLocaleString('pt-BR')}
      </p>
    </div>
  );
}

function Head({ children }: { children: React.ReactNode }) {
  return (
    <th className="px-5 py-3 text-left text-xs font-semibold uppercase text-gray-500">
      {children}
    </th>
  );
}

function Cell({
  children,
  className = '',
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return <td className={`whitespace-nowrap px-5 py-3 ${className}`}>{children}</td>;
}
