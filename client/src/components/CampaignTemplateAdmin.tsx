'use client';

import { useEffect, useState } from 'react';
import {
  CampanhaData,
  getCampanhas,
  updateCampanha,
} from '../services/dashboardService';
import { useAppContext } from '../contexts/AppContext';

const providers = ['zenvia', 'blip', 'totalvoice'];
const canais = ['whatsapp', 'sms'];

export default function CampaignTemplateAdmin() {
  const { addNotification } = useAppContext();
  const [campanhas, setCampanhas] = useState<CampanhaData[]>([]);
  const [loading, setLoading] = useState(true);
  const [savingId, setSavingId] = useState<number | string | null>(null);

  useEffect(() => {
    getCampanhas()
      .then(setCampanhas)
      .catch((error) => {
        console.error('Erro ao carregar campanhas:', error);
        addNotification?.('error', 'Erro ao carregar campanhas');
      })
      .finally(() => setLoading(false));
  }, [addNotification]);

  const updateLocal = (
    id: number | undefined,
    patch: Partial<CampanhaData>
  ) => {
    setCampanhas((current) =>
      current.map((campanha) =>
        campanha.id === id ? { ...campanha, ...patch } : campanha
      )
    );
  };

  const handleSave = async (campanha: CampanhaData) => {
    if (!campanha.id) return;

    try {
      setSavingId(campanha.id);
      const updated = await updateCampanha(campanha.id, {
        provider: campanha.provider,
        template_id: campanha.template_id,
        template_mensagem: campanha.template_mensagem,
        canal: campanha.canal,
        ativa: campanha.ativa,
      });
      updateLocal(campanha.id, updated);
      addNotification?.('success', 'Campanha atualizada');
    } catch (error) {
      console.error('Erro ao salvar campanha:', error);
      addNotification?.('error', 'Erro ao salvar campanha');
    } finally {
      setSavingId(null);
    }
  };

  if (loading) {
    return (
      <div className="rounded-lg border border-gray-200 bg-white p-5 text-sm text-gray-500">
        Carregando campanhas...
      </div>
    );
  }

  return (
    <section className="rounded-lg border border-gray-200 bg-white shadow-sm">
      <div className="border-b border-gray-200 px-5 py-4">
        <h2 className="text-lg font-semibold text-gray-900">
          Templates e provedores
        </h2>
      </div>
      <div className="divide-y divide-gray-100">
        {campanhas.map((campanha) => (
          <div key={campanha.id || campanha.codigo} className="grid gap-4 p-5 lg:grid-cols-12">
            <div className="lg:col-span-2">
              <p className="font-medium text-gray-900">{campanha.nome}</p>
              <p className="text-xs text-gray-500">{campanha.codigo}</p>
            </div>
            <label className="lg:col-span-2">
              <span className="mb-1 block text-xs font-medium text-gray-500">
                Provedor
              </span>
              <select
                className="w-full rounded-md border border-gray-300 px-2 py-2 text-sm"
                value={campanha.provider || 'zenvia'}
                onChange={(event) =>
                  updateLocal(campanha.id, { provider: event.target.value })
                }
              >
                {providers.map((provider) => (
                  <option key={provider} value={provider}>
                    {provider}
                  </option>
                ))}
              </select>
            </label>
            <label className="lg:col-span-1">
              <span className="mb-1 block text-xs font-medium text-gray-500">
                Canal
              </span>
              <select
                className="w-full rounded-md border border-gray-300 px-2 py-2 text-sm"
                value={campanha.canal || 'whatsapp'}
                onChange={(event) =>
                  updateLocal(campanha.id, { canal: event.target.value })
                }
              >
                {canais.map((canal) => (
                  <option key={canal} value={canal}>
                    {canal}
                  </option>
                ))}
              </select>
            </label>
            <label className="lg:col-span-2">
              <span className="mb-1 block text-xs font-medium text-gray-500">
                Template ID
              </span>
              <input
                className="w-full rounded-md border border-gray-300 px-2 py-2 text-sm"
                value={campanha.template_id || ''}
                onChange={(event) =>
                  updateLocal(campanha.id, { template_id: event.target.value })
                }
              />
            </label>
            <label className="lg:col-span-4">
              <span className="mb-1 block text-xs font-medium text-gray-500">
                Mensagem fallback
              </span>
              <textarea
                className="min-h-20 w-full rounded-md border border-gray-300 px-2 py-2 text-sm"
                value={campanha.template_mensagem || ''}
                onChange={(event) =>
                  updateLocal(campanha.id, {
                    template_mensagem: event.target.value,
                  })
                }
              />
            </label>
            <div className="flex items-end gap-3 lg:col-span-1">
              <label className="flex items-center gap-2 pb-2 text-sm text-gray-700">
                <input
                  type="checkbox"
                  checked={Boolean(campanha.ativa)}
                  onChange={(event) =>
                    updateLocal(campanha.id, { ativa: event.target.checked })
                  }
                />
                Ativa
              </label>
              <button
                className="rounded-md bg-blue-600 px-3 py-2 text-sm font-medium text-white disabled:opacity-60"
                onClick={() => handleSave(campanha)}
                disabled={savingId === campanha.id}
              >
                {savingId === campanha.id ? '...' : 'Salvar'}
              </button>
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}
