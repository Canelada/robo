import { KpiData } from '@/services/dashboardService';

interface Props {
  data: KpiData;
}

export default function KPIs({ data }: Props) {
  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
      <div className="bg-blue-100 text-blue-800 p-4 rounded shadow">
        <h3 className="text-sm font-medium">Mensagens Enviadas</h3>
        <p className="text-2xl font-bold">{data.totalEnviados}</p>
      </div>

      <div className="bg-green-100 text-green-800 p-4 rounded shadow">
        <h3 className="text-sm font-medium">Taxa de Sucesso</h3>
        <p className="text-2xl font-bold">
          {data.taxaSucesso?.toFixed(1) || 0}%
        </p>
      </div>

      <div className="bg-yellow-100 text-yellow-800 p-4 rounded shadow">
        <h3 className="text-sm font-medium">Campanhas Ativas</h3>
        <p className="text-2xl font-bold">{data.campanhasAtivas || 0}</p>
      </div>

      <div className="bg-purple-100 text-purple-800 p-4 rounded shadow">
        <h3 className="text-sm font-medium">Total de Campanhas</h3>
        <p className="text-2xl font-bold">{data.totalCampanhas || 0}</p>
      </div>
    </div>
  );
}
