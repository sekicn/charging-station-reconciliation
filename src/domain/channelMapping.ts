import { STATIONS } from './directory'
import { parseMoneyToCents } from './money'
import type {
  ChannelCode,
  DocumentKind,
  FieldKey,
  FieldMapping,
  OrderRecord,
  RawSourceFile,
  RawSourceRow,
  RowIssue,
  SettlementRecord,
  TransformResult,
} from './types'

export const CHANNEL_PROFILES = {
  XINGJI: {
    name: '星集充电',
    shortName: '星集',
    orderMapping: {
      channelOrderNo: '渠道订单号',
      stationCode: '场站编码',
      paidAmount: '订单实付(元)',
      serviceFee: '渠道服务费(元)',
      occurredOn: '完成时间',
      settlementDueOn: '应结算日期',
    },
    settlementMapping: {
      channelOrderNo: '渠道订单号',
      stationCode: '场站编码',
      settledAmount: '实结金额(元)',
      settledOn: '结算日期',
    },
  },
  QIXING: {
    name: '启行充电',
    shortName: '启行',
    orderMapping: {
      channelOrderNo: '交易编号',
      stationCode: '站点编号',
      paidAmount: '用户支付',
      serviceFee: '服务费',
      occurredOn: '交易日期',
      settlementDueOn: '预计结算日',
    },
    settlementMapping: {
      channelOrderNo: '商户流水号',
      stationCode: '站点编号',
      settledAmount: '结算净额',
      settledOn: '账单结算日',
    },
  },
} as const

export const FIELD_LABELS: Record<FieldKey, string> = {
  channelOrderNo: '渠道订单号',
  stationCode: '场站编码',
  paidAmount: '订单实付（元）',
  serviceFee: '渠道服务费（元）',
  occurredOn: '订单完成时间',
  settlementDueOn: '应结算日期',
  settledAmount: '账单实结（元）',
  settledOn: '账单结算日期',
}

export const REQUIRED_FIELDS: Record<DocumentKind, FieldKey[]> = {
  order: ['channelOrderNo', 'stationCode', 'paidAmount', 'serviceFee', 'occurredOn', 'settlementDueOn'],
  settlement: ['channelOrderNo', 'stationCode', 'settledAmount', 'settledOn'],
}

export function getDefaultMapping(channelCode: ChannelCode, kind: DocumentKind): FieldMapping {
  return { ...CHANNEL_PROFILES[channelCode][kind === 'order' ? 'orderMapping' : 'settlementMapping'] }
}

export function suggestFieldMapping(
  channelCode: ChannelCode,
  kind: DocumentKind,
  headers: string[],
): FieldMapping {
  const defaults = getDefaultMapping(channelCode, kind)
  return Object.fromEntries(
    Object.entries(defaults).filter(([, header]) => headers.includes(header as string)),
  )
}

export function getMissingRequiredMappings(kind: DocumentKind, mapping: FieldMapping): FieldKey[] {
  return REQUIRED_FIELDS[kind].filter((field) => !mapping[field])
}

export function normalizeDate(input: string): string {
  const match = input.trim().match(/^(\d{4})[-/](\d{1,2})[-/](\d{1,2})(?:\s+\d{1,2}:\d{2}(?::\d{2})?)?$/)
  if (!match) {
    throw new Error('日期格式不正确，应为 YYYY-MM-DD')
  }
  const [, year, month, day] = match
  const date = new Date(Date.UTC(Number(year), Number(month) - 1, Number(day)))
  if (
    date.getUTCFullYear() !== Number(year)
    || date.getUTCMonth() !== Number(month) - 1
    || date.getUTCDate() !== Number(day)
  ) {
    throw new Error('日期不是有效日历日期')
  }
  return `${year}-${month.padStart(2, '0')}-${day.padStart(2, '0')}`
}

function readRequiredValue(row: RawSourceRow, field: FieldKey, mapping: FieldMapping): string {
  const header = mapping[field]!
  const value = String(row.values[header] ?? '').trim()
  if (!value) {
    throw new Error(`缺少必填字段「${header}」`)
  }
  return value
}

function parseField(field: FieldKey, value: string): string | number {
  if (['paidAmount', 'serviceFee', 'settledAmount'].includes(field)) {
    return parseMoneyToCents(value)
  }
  if (['occurredOn', 'settlementDueOn', 'settledOn'].includes(field)) {
    return normalizeDate(value)
  }
  if (field === 'stationCode' && !STATIONS.some((station) => station.code === value)) {
    throw new Error('场站编码不在场站目录中')
  }
  return value
}

export function transformSourceRows(
  source: RawSourceFile,
  channelCode: ChannelCode,
  kind: DocumentKind,
  mapping: FieldMapping,
): TransformResult {
  const missingMappings = getMissingRequiredMappings(kind, mapping)
  if (missingMappings.length > 0) {
    throw new Error(`缺少字段映射：${missingMappings.map((field) => FIELD_LABELS[field]).join('、')}`)
  }

  const orders: OrderRecord[] = []
  const settlements: SettlementRecord[] = []
  const issues: RowIssue[] = []
  const seenOrderNumbers = new Set<string>()

  for (const row of source.rows) {
    try {
      const values = {} as Record<FieldKey, string | number>
      for (const field of REQUIRED_FIELDS[kind]) {
        const rawValue = readRequiredValue(row, field, mapping)
        try {
          values[field] = parseField(field, rawValue)
        } catch (error) {
          const message = error instanceof Error ? error.message : '格式不正确'
          throw new Error(`「${mapping[field]}」${message}`)
        }
      }

      const channelOrderNo = String(values.channelOrderNo)
      if (seenOrderNumbers.has(channelOrderNo)) {
        issues.push({
          rowNumber: row.rowNumber,
          kind: 'duplicate_row',
          message: `渠道订单号「${channelOrderNo}」在文件内重复，本行未计入`,
          raw: row.values,
        })
        continue
      }
      seenOrderNumbers.add(channelOrderNo)

      const sourceReference = {
        sourceFileName: source.fileName,
        sourceRowNumber: row.rowNumber,
        raw: row.values,
      }
      if (kind === 'order') {
        orders.push({
          ...sourceReference,
          channelCode,
          channelOrderNo,
          stationCode: String(values.stationCode),
          paidAmountCents: Number(values.paidAmount),
          serviceFeeCents: Number(values.serviceFee),
          occurredOn: String(values.occurredOn),
          settlementDueOn: String(values.settlementDueOn),
        })
      } else {
        settlements.push({
          ...sourceReference,
          channelCode,
          channelOrderNo,
          stationCode: String(values.stationCode),
          settledAmountCents: Number(values.settledAmount),
          settledOn: String(values.settledOn),
        })
      }
    } catch (error) {
      const message = error instanceof Error ? error.message : '该行格式不正确'
      issues.push({
        rowNumber: row.rowNumber,
        kind: message.startsWith('缺少必填字段') ? 'missing_field' : 'invalid_format',
        message: `${message}，本行未计入`,
        raw: row.values,
      })
    }
  }

  return { orders, settlements, issues }
}
