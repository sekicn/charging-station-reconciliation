import { describe, expect, it } from 'vitest'
import { filterReconciliationRows } from '../src/services/filterRows'
import type { ReconciliationRow } from '../src/domain/types'

function row(overrides: Partial<ReconciliationRow>): ReconciliationRow {
  return {
    key: 'XINGJI::XJ001',
    channelCode: 'XINGJI',
    channelOrderNo: 'XJ001',
    stationCode: 'ST001',
    occurredOn: '2026-12-01',
    settlementDueOn: '2026-12-02',
    expectedAmountCents: 4700,
    settledAmountCents: 4500,
    differenceCents: -200,
    differenceLabel: '少结 2.00 元',
    status: 'amount_difference',
    isBeforeSettlementDue: false,
    isDiscrepancy: true,
    order: null,
    settlement: null,
    ...overrides,
  }
}

describe('首页筛选', () => {
  const rows = [
    row({}),
    row({ key: 'QIXING::QX001', channelCode: 'QIXING', channelOrderNo: 'QX001', stationCode: 'ST002', occurredOn: '2026-12-03' }),
    row({ key: 'QIXING::QX404', channelCode: 'QIXING', channelOrderNo: 'QX404', stationCode: 'ST003', occurredOn: null, settlement: { settledOn: '2026-12-05' } as ReconciliationRow['settlement'] }),
  ]

  it('按日期、场站和渠道组合筛选，缺订单使用账单结算日期', () => {
    expect(filterReconciliationRows(rows, { startDate: '2026-12-01', endDate: '2026-12-09', stationCode: 'ALL', channelCode: 'ALL' })).toHaveLength(3)
    expect(filterReconciliationRows(rows, { startDate: '2026-12-05', endDate: '2026-12-09', stationCode: 'ST003', channelCode: 'QIXING' })).toHaveLength(1)
    expect(filterReconciliationRows(rows, { startDate: '2026-12-01', endDate: '2026-12-02', stationCode: 'ALL', channelCode: 'ALL' })).toHaveLength(1)
  })
})
