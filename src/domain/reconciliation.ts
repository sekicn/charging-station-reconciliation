import { formatMoney } from './money'
import type { OrderRecord, ReconciliationRow, SettlementRecord } from './types'

function recordKey(channelCode: string, channelOrderNo: string): string {
  return `${channelCode}::${channelOrderNo}`
}

function differenceLabel(differenceCents: number | null): string {
  if (differenceCents === null || differenceCents === 0) return '—'
  return `${differenceCents < 0 ? '少结' : '多结'} ${formatMoney(Math.abs(differenceCents))} 元`
}

export function reconcileOrders(
  orders: OrderRecord[],
  settlements: SettlementRecord[],
  asOfDate: string,
): ReconciliationRow[] {
  const orderByKey = new Map<string, OrderRecord>()
  const settlementByKey = new Map<string, SettlementRecord>()

  for (const order of orders) {
    const key = recordKey(order.channelCode, order.channelOrderNo)
    if (orderByKey.has(key)) throw new Error(`同渠道订单号重复：${key}`)
    orderByKey.set(key, order)
  }
  for (const settlement of settlements) {
    const key = recordKey(settlement.channelCode, settlement.channelOrderNo)
    if (settlementByKey.has(key)) throw new Error(`同渠道结算单号重复：${key}`)
    settlementByKey.set(key, settlement)
  }

  const rows: ReconciliationRow[] = orders.map((order) => {
    const key = recordKey(order.channelCode, order.channelOrderNo)
    const settlement = settlementByKey.get(key) ?? null
    const expectedAmountCents = order.paidAmountCents - order.serviceFeeCents
    const differenceCents = settlement ? settlement.settledAmountCents - expectedAmountCents : null
    const status = !settlement
      ? 'pending_settlement'
      : differenceCents === 0
        ? 'balanced'
        : 'amount_difference'

    return {
      key,
      channelCode: order.channelCode,
      channelOrderNo: order.channelOrderNo,
      stationCode: order.stationCode,
      occurredOn: order.occurredOn,
      settlementDueOn: order.settlementDueOn,
      expectedAmountCents,
      settledAmountCents: settlement?.settledAmountCents ?? null,
      differenceCents,
      differenceLabel: differenceLabel(differenceCents),
      status,
      isBeforeSettlementDue: !settlement && order.settlementDueOn > asOfDate,
      isDiscrepancy: status === 'amount_difference',
      order,
      settlement,
    }
  })

  for (const settlement of settlements) {
    const key = recordKey(settlement.channelCode, settlement.channelOrderNo)
    if (orderByKey.has(key)) continue
    rows.push({
      key,
      channelCode: settlement.channelCode,
      channelOrderNo: settlement.channelOrderNo,
      stationCode: settlement.stationCode,
      occurredOn: null,
      settlementDueOn: null,
      expectedAmountCents: null,
      settledAmountCents: settlement.settledAmountCents,
      differenceCents: null,
      differenceLabel: '—',
      status: 'missing_order',
      isBeforeSettlementDue: false,
      isDiscrepancy: true,
      order: null,
      settlement,
    })
  }

  return rows
}
