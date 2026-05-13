import React, {
  createContext,
  useState,
  useContext,
  ReactNode,
  useCallback,
} from 'react';

// Tipos para os filtros
export type DateRangeOption = '7d' | '15d' | '30d' | '60d' | '90d' | 'custom';

export interface DateRange {
  startDate: Date | null;
  endDate: Date | null;
}

export type StatusFilter = 'all' | 'success' | 'error' | 'pending';
export type CampaignTypeFilter = 'all' | 'ANI' | 'CDB' | 'ATRCDB' | 'SUS';

// Interface do contexto de filtros
interface FilterContextType {
  // Filtro de período
  dateRangeOption: DateRangeOption;
  setDateRangeOption: (option: DateRangeOption) => void;

  // Para período personalizado
  customDateRange: DateRange;
  setCustomDateRange: (range: DateRange) => void;

  // Filtro de busca (contrato, telefone, etc)
  searchQuery: string;
  setSearchQuery: (query: string) => void;

  // Filtro de status
  statusFilter: StatusFilter;
  setStatusFilter: (status: StatusFilter) => void;

  // Filtro de tipo de campanha
  campaignTypeFilter: CampaignTypeFilter;
  setCampaignTypeFilter: (type: CampaignTypeFilter) => void;

  // Método utilitário para limpar todos os filtros
  clearAllFilters: () => void;

  // Método para verificar se há filtros ativos
  hasActiveFilters: () => boolean;
}

const FilterContext = createContext<FilterContextType | undefined>(undefined);

interface FilterProviderProps {
  children: ReactNode;
}

export function FilterProvider({ children }: FilterProviderProps) {
  // Estados para os diversos filtros
  const [dateRangeOption, setDateRangeOption] =
    useState<DateRangeOption>('30d');
  const [customDateRange, setCustomDateRange] = useState<DateRange>({
    startDate: null,
    endDate: null,
  });
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');
  const [campaignTypeFilter, setCampaignTypeFilter] =
    useState<CampaignTypeFilter>('all');

  // Método para limpar todos os filtros
  const clearAllFilters = useCallback(() => {
    setDateRangeOption('30d');
    setCustomDateRange({ startDate: null, endDate: null });
    setSearchQuery('');
    setStatusFilter('all');
    setCampaignTypeFilter('all');
  }, []);

  // Método para verificar se há filtros ativos
  const hasActiveFilters = useCallback(() => {
    return (
      dateRangeOption !== '30d' ||
      customDateRange.startDate !== null ||
      customDateRange.endDate !== null ||
      searchQuery !== '' ||
      statusFilter !== 'all' ||
      campaignTypeFilter !== 'all'
    );
  }, [
    dateRangeOption,
    customDateRange,
    searchQuery,
    statusFilter,
    campaignTypeFilter,
  ]);

  return (
    <FilterContext.Provider
      value={{
        dateRangeOption,
        setDateRangeOption,
        customDateRange,
        setCustomDateRange,
        searchQuery,
        setSearchQuery,
        statusFilter,
        setStatusFilter,
        campaignTypeFilter,
        setCampaignTypeFilter,
        clearAllFilters,
        hasActiveFilters,
      }}
    >
      {children}
    </FilterContext.Provider>
  );
}

export function useFilter() {
  const context = useContext(FilterContext);
  if (context === undefined) {
    throw new Error('useFilter must be used within a FilterProvider');
  }
  return context;
}
