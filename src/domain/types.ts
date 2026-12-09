export type ChannelCode = 'XINGJI' | 'QIXING'
export type DocumentKind = 'order' | 'settlement'
export type ReconciliationStatus = 'balanced' | 'amount_difference' | 'pending_settlement' | 'missing_order'
export type FieldKey =
  | 'channelOrderNo'
  | 'stationCode'
  | 'paidAmount'
  | 'serviceFee'
  | 'occurredOn'
  | 'settlementDueOn'
  | 'settledAmount'
  | 'settledOn'

export type FieldMapping = Partial<Record<FieldKey, string>>
export type RawValues = Record<string, string>

export interface Station {
  code: string
  name: string
  shortName: string
}

export interface RawSourceRow {
  rowNumber: number
  values: RawValues
}

export interface RawSourceFile {
  fileName: string
  headers: string[]
  rows: RawSourceRow[]
}

export interface SourceReference {
  sourceFileName: string
  sourceRowNumber: number
  raw: RawValues
}

export interface OrderRecord extends SourceReference {
  channelCode: ChannelCode
  channelOrderNo: string
  stationCode: string
  paidAmountCents: number
  serviceFeeCents: number
  occurredOn: string
  settlementDueOn: string
}

export interface SettlementRecord extends SourceReference {
  channelCode: ChannelCode
  channelOrderNo: string
  stationCode: string
  settledAmountCents: number
  settledOn: string
}

export type RowIssueKind = 'missing_field' | 'invalid_format' | 'duplicate_row'

export interface RowIssue {
  rowNumber: number
  kind: RowIssueKind
  message: string
  raw: RawValues
}

export interface TransformResult {
  orders: OrderRecord[]
  settlements: SettlementRecord[]
  issues: RowIssue[]
}

export interface ImportReceipt {
  fingerprint: string
  fileName: string
  channelCode: ChannelCode
  kind: DocumentKind
  importedAt: string
  importedCount: number
  duplicateRowCount: number
  issueCount: number
}

export interface Workspace {
  orders: OrderRecord[]
  settlements: SettlementRecord[]
  imports: ImportReceipt[]
}

export interface ImportCandidate extends TransformResult {
  fingerprint: string
  fileName: string
  channelCode: ChannelCode
  kind: DocumentKind
  importedAt: string
}

export interface ImportOutcome {
  duplicateFile: boolean
  importedCount: number
  duplicateRowCount: number
}

export interface ReconciliationRow {
  key: string
  channelCode: ChannelCode
  channelOrderNo: string
  stationCode: string
  occurredOn: string | null
  settlementDueOn: string | null
  expectedAmountCents: number | null
  settledAmountCents: number | null
  differenceCents: number | null
  differenceLabel: string
  status: ReconciliationStatus
  isBeforeSettlementDue: boolean
  isDiscrepancy: boolean
  order: OrderRecord | null
  settlement: SettlementRecord | null
}
