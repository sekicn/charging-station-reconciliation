import { describe, expect, it } from 'vitest'
import { createDifferenceCsv } from '../src/services/differenceExport'
import type { ReconciliationRow } from '../src/domain/types'

const row: ReconciliationRow = {
  key: 'XINGJI::G001',
  channelCode: 'XINGJI',
  channelOrderNo: 'G001',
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
}

describe('差异清单', () => {
  it('导出中文字段、金额和差异说明', () => {
    const csv = createDifferenceCsv([row])

    expect(csv).toContain('渠道,渠道订单号,场站,订单完成日期,应结金额(元),实结金额(元),差异金额(元),差异说明,状态')
    expect(csv).toContain('星集充电,G001,滨江一号充电站,2026-12-01,47.00,45.00,-2.00,少结 2.00 元,金额有差异')
  })

  it('转义包含逗号和换行的原始文本', () => {
    const csv = createDifferenceCsv([{ ...row, differenceLabel: '少结 2.00 元,需核查' }])
    expect(csv).toContain('"少结 2.00 元,需核查"')
  })
})
