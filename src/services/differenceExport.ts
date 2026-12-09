import { CHANNEL_PROFILES } from '../domain/channelMapping'
import { STATIONS } from '../domain/directory'
import { formatMoney } from '../domain/money'
import { STATUS_LABELS } from '../domain/status'
import type { ReconciliationRow } from '../domain/types'

function csvCell(value: string): string {
  const safeValue = /^[=+@\t\r]/.test(value) ? `'${value}` : value
  return /[",\n]/.test(safeValue) ? `"${safeValue.replaceAll('"', '""')}"` : safeValue
}

export function createDifferenceCsv(rows: ReconciliationRow[]): string {
  const headers = ['渠道', '渠道订单号', '场站', '订单完成日期', '应结金额(元)', '实结金额(元)', '差异金额(元)', '差异说明', '状态', '订单来源文件', '订单行号', '结算来源文件', '结算行号']
  const lines = rows.map((row) => [
    CHANNEL_PROFILES[row.channelCode].name,
    row.channelOrderNo,
    STATIONS.find((station) => station.code === row.stationCode)?.name ?? row.stationCode,
    row.occurredOn ?? '',
    row.expectedAmountCents === null ? '' : formatMoney(row.expectedAmountCents),
    row.settledAmountCents === null ? '' : formatMoney(row.settledAmountCents),
    row.differenceCents === null ? '' : formatMoney(row.differenceCents),
    row.differenceLabel,
    STATUS_LABELS[row.status],
    row.order?.sourceFileName ?? '',
    row.order?.sourceRowNumber.toString() ?? '',
    row.settlement?.sourceFileName ?? '',
    row.settlement?.sourceRowNumber.toString() ?? '',
  ].map(csvCell).join(','))
  return [headers.join(','), ...lines].join('\r\n')
}

export function downloadDifferenceCsv(rows: ReconciliationRow[], dateRange: string): void {
  const blob = new Blob([`﻿${createDifferenceCsv(rows)}`], { type: 'text/csv;charset=utf-8' })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = `渠道对账差异清单_${dateRange}.csv`
  link.click()
  URL.revokeObjectURL(url)
}
