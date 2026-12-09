import type { ChannelCode, ReconciliationRow } from '../domain/types'

export interface ReconciliationFilters {
  startDate: string
  endDate: string
  stationCode: string
  channelCode: 'ALL' | ChannelCode
}

export function filterReconciliationRows(
  rows: ReconciliationRow[],
  filters: ReconciliationFilters,
): ReconciliationRow[] {
  return rows.filter((row) => {
    const businessDate = row.occurredOn ?? row.settlement?.settledOn ?? ''
    return businessDate >= filters.startDate
      && businessDate <= filters.endDate
      && (filters.stationCode === 'ALL' || row.stationCode === filters.stationCode)
      && (filters.channelCode === 'ALL' || row.channelCode === filters.channelCode)
  })
}
