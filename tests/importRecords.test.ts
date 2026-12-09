import { describe, expect, it } from 'vitest'
import { applyImport, createEmptyWorkspace } from '../src/domain/importLedger'
import type { ImportCandidate, OrderRecord } from '../src/domain/types'

const order: OrderRecord = {
  channelCode: 'XINGJI',
  channelOrderNo: 'XJ001',
  stationCode: 'ST001',
  paidAmountCents: 5000,
  serviceFeeCents: 300,
  occurredOn: '2026-12-01',
  settlementDueOn: '2026-12-02',
  sourceFileName: '星集充电_订单明细.csv',
  sourceRowNumber: 2,
  raw: { 渠道订单号: 'XJ001' },
}

function candidate(overrides: Partial<ImportCandidate> = {}): ImportCandidate {
  return {
    fingerprint: 'sha256-same-file',
    fileName: '星集充电_订单明细.csv',
    channelCode: 'XINGJI',
    kind: 'order',
    importedAt: '2026-12-09T10:00:00.000Z',
    orders: [order],
    settlements: [],
    issues: [],
    ...overrides,
  }
}

describe('导入台账', () => {
  it('同一文件指纹重复导入不会重复计入', () => {
    const first = applyImport(createEmptyWorkspace(), candidate())
    const second = applyImport(first.workspace, candidate())

    expect(first.outcome.duplicateFile).toBe(false)
    expect(first.outcome.importedCount).toBe(1)
    expect(second.outcome.duplicateFile).toBe(true)
    expect(second.outcome.importedCount).toBe(0)
    expect(second.workspace.orders).toHaveLength(1)
    expect(second.workspace.imports).toHaveLength(1)
  })

  it('不同文件中的同渠道同号记录按重复行跳过', () => {
    const first = applyImport(createEmptyWorkspace(), candidate())
    const second = applyImport(first.workspace, candidate({
      fingerprint: 'sha256-another-file',
      fileName: '星集充电_订单明细_第二批次.csv',
      orders: [{ ...order, sourceFileName: '星集充电_订单明细_第二批次.csv', sourceRowNumber: 9 }],
    }))

    expect(second.outcome.duplicateFile).toBe(false)
    expect(second.outcome.importedCount).toBe(0)
    expect(second.outcome.duplicateRowCount).toBe(1)
    expect(second.workspace.orders).toHaveLength(1)
    expect(second.workspace.orders[0].sourceRowNumber).toBe(2)
  })
})
