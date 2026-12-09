import { describe, expect, it } from 'vitest'
import { reconcileOrders } from '../src/domain/reconciliation'
import type { OrderRecord, SettlementRecord } from '../src/domain/types'

function order(overrides: Partial<OrderRecord> = {}): OrderRecord {
  return {
    channelCode: 'XINGJI',
    channelOrderNo: 'G20261201001',
    stationCode: 'ST001',
    paidAmountCents: 5000,
    serviceFeeCents: 300,
    occurredOn: '2026-12-01',
    settlementDueOn: '2026-12-02',
    sourceFileName: '星集充电_订单明细.csv',
    sourceRowNumber: 2,
    raw: { 渠道订单号: 'G20261201001', '订单实付(元)': '50.00', '渠道服务费(元)': '3.00' },
    ...overrides,
  }
}

function settlement(overrides: Partial<SettlementRecord> = {}): SettlementRecord {
  return {
    channelCode: 'XINGJI',
    channelOrderNo: 'G20261201001',
    stationCode: 'ST001',
    settledAmountCents: 4500,
    settledOn: '2026-12-02',
    sourceFileName: '星集充电_结算账单.csv',
    sourceRowNumber: 2,
    raw: { 渠道订单号: 'G20261201001', '实结金额(元)': '45.00' },
    ...overrides,
  }
}

describe('对账规则', () => {
  it('按整数分计算少结金额并保留两侧原始行', () => {
    const [result] = reconcileOrders([order()], [settlement()], '2026-12-09')

    expect(result.status).toBe('amount_difference')
    expect(result.expectedAmountCents).toBe(4700)
    expect(result.settledAmountCents).toBe(4500)
    expect(result.differenceCents).toBe(-200)
    expect(result.differenceLabel).toBe('少结 2.00 元')
    expect(result.order?.raw['订单实付(元)']).toBe('50.00')
    expect(result.settlement?.raw['实结金额(元)']).toBe('45.00')
  })

  it('跨渠道相同订单号只在各自渠道内匹配', () => {
    const sharedOrderNo = 'G20261201001'
    const otherChannelOrder = order({
      channelCode: 'QIXING',
      channelOrderNo: sharedOrderNo,
      paidAmountCents: 8000,
      serviceFeeCents: 400,
    })
    const otherChannelSettlement = settlement({
      channelCode: 'QIXING',
      channelOrderNo: sharedOrderNo,
      settledAmountCents: 7600,
    })

    const results = reconcileOrders(
      [order(), otherChannelOrder],
      [settlement(), otherChannelSettlement],
      '2026-12-09',
    )

    expect(results).toHaveLength(2)
    expect(results.find((item) => item.channelCode === 'XINGJI')?.status).toBe('amount_difference')
    expect(results.find((item) => item.channelCode === 'QIXING')?.status).toBe('balanced')
    expect(results.every((item) => item.settlement?.channelCode === item.channelCode)).toBe(true)
  })

  it('不能只用相同订单号替代同渠道结算记录', () => {
    const results = reconcileOrders(
      [order()],
      [settlement({ channelCode: 'QIXING', settledAmountCents: 4700 })],
      '2026-12-09',
    )

    expect(results).toHaveLength(2)
    expect(results.find((item) => item.channelCode === 'XINGJI')?.status).toBe('pending_settlement')
    expect(results.find((item) => item.channelCode === 'QIXING')?.status).toBe('missing_order')
  })

  it('未到结算日的订单列为待结算且不计入差异', () => {
    const [result] = reconcileOrders(
      [order({ settlementDueOn: '2026-12-20' })],
      [],
      '2026-12-09',
    )

    expect(result.status).toBe('pending_settlement')
    expect(result.isBeforeSettlementDue).toBe(true)
    expect(result.isDiscrepancy).toBe(false)
    expect(result.differenceCents).toBeNull()
  })

  it('结算账单存在而订单缺失时列为缺订单', () => {
    const [result] = reconcileOrders([], [settlement()], '2026-12-09')

    expect(result.status).toBe('missing_order')
    expect(result.isDiscrepancy).toBe(true)
    expect(result.expectedAmountCents).toBeNull()
  })
})
