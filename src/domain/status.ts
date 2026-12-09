import type { ReconciliationStatus } from './types'

export const STATUS_LABELS: Record<ReconciliationStatus, string> = {
  balanced: '已对平',
  amount_difference: '金额有差异',
  pending_settlement: '待结算',
  missing_order: '缺订单',
}

export const STATUS_TAG_TYPES = {
  balanced: 'success',
  amount_difference: 'danger',
  pending_settlement: 'info',
  missing_order: 'danger',
} as const
