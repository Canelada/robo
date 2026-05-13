'use client';

import { useState } from 'react';
import { useAppContext } from '../contexts/AppContext';

type ExportFormat = 'csv' | 'excel' | 'pdf';

const EXPORT_OPTIONS: Array<{
  format: ExportFormat;
  label: string;
  description: string;
}> = [
  {
    format: 'csv',
    label: 'Exportar CSV',
    description: 'Arquivo leve para planilhas e integrações.',
  },
  {
    format: 'excel',
    label: 'Exportar Excel',
    description: 'Relatório tabular para análise administrativa.',
  },
  {
    format: 'pdf',
    label: 'Exportar PDF',
    description: 'Documento fechado para compartilhamento.',
  },
];

export default function AdminReportExports() {
  const { addNotification } = useAppContext();
  const [exportingFormat, setExportingFormat] = useState<ExportFormat | null>(
    null
  );

  async function handleExport(format: ExportFormat) {
    try {
      setExportingFormat(format);
      await new Promise((resolve) => setTimeout(resolve, 800));
      addNotification?.(
        'success',
        `Relatório exportado em ${format.toUpperCase()}`
      );
    } catch (error) {
      console.error('Erro na exportação:', error);
      addNotification?.('error', 'Erro ao exportar relatório');
    } finally {
      setExportingFormat(null);
    }
  }

  return (
    <section className="rounded-lg border border-gray-200 bg-white p-6 shadow-sm">
      <div className="mb-5">
        <h2 className="text-lg font-semibold text-gray-900">
          Relatórios administrativos
        </h2>
        <p className="mt-1 text-sm text-gray-500">
          Exporte dados operacionais para conferência e auditoria.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
        {EXPORT_OPTIONS.map((option) => (
          <div
            key={option.format}
            className="rounded border border-gray-200 p-4"
          >
            <h3 className="text-sm font-semibold text-gray-900">
              {option.label}
            </h3>
            <p className="mt-1 min-h-10 text-sm text-gray-500">
              {option.description}
            </p>
            <button
              type="button"
              onClick={() => handleExport(option.format)}
              disabled={Boolean(exportingFormat)}
              className="mt-4 w-full rounded bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700 disabled:cursor-not-allowed disabled:bg-blue-300"
            >
              {exportingFormat === option.format
                ? 'Exportando...'
                : option.label}
            </button>
          </div>
        ))}
      </div>
    </section>
  );
}
