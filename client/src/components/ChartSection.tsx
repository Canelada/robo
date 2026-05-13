import { useCallback, useEffect, useState } from 'react';
import { getMessageLogs } from '@/services/dashboardService';
import { MessageLog } from '@/services/dashboardService';

export default function ChartSection() {
  const [messages, setMessages] = useState<MessageLog[]>([]);
  const [loading, setLoading] = useState(true);

  const fetchData = useCallback(async () => {
    setLoading(true);
    try {
      const result = await getMessageLogs();
      setMessages(result);
    } catch (error) {
      console.error('Erro ao carregar mensagens:', error);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  return (
    <div className="p-4 bg-white rounded shadow">
      <h2 className="text-lg font-semibold mb-4">Últimas Mensagens</h2>
      {loading ? (
        <p>Carregando...</p>
      ) : (
        <ul className="space-y-2">
          {messages.slice(0, 10).map((msg, i) => (
            <li key={i} className="text-sm text-gray-700 border-b pb-1">
              {msg.celular} — {msg.status} — {msg.ref}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
