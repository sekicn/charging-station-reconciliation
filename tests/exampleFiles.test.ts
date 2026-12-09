import { readFile } from 'node:fs/promises'
import { describe, expect, it } from 'vitest'
import { getDefaultMapping, transformSourceRows } from '../src/domain/channelMapping'
import { applyImport, createEmptyWorkspace } from '../src/domain/importLedger'
import { reconcileOrders } from '../src/domain/reconciliation'
import { parseTabularFile } from '../src/parsers/fileParser'
import type { ChannelCode, DocumentKind, Workspace } from '../src/domain/types'

const files: Array<[string, ChannelCode, DocumentKind]> = [
  ['01_星集充电_订单明细.csv', 'XINGJI', 'order'],
  ['02_星集充电_结算账单.csv', 'XINGJI', 'settlement'],
  ['03_启行充电_订单明细.csv', 'QIXING', 'order'],
  ['04_启行充电_结算账单.csv', 'QIXING', 'settlement'],
]

describe('示例对账台账', () => {
  it('包含指定少结差异、三个场站和未到期订单', async () => {
    let workspace: Workspace = createEmptyWorkspace()
    for (const [fileName, channelCode, kind] of files) {
      const bytes = await readFile(new URL(`../public/examples/${fileName}`, import.meta.url))
      const buffer = bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer
      const source = await parseTabularFile(buffer, fileName)
      const transformed = transformSourceRows(source, channelCode, kind, getDefaultMapping(channelCode, kind))
      expect(transformed.issues).toEqual([])
      workspace = applyImport(workspace, {
        ...transformed,
        fingerprint: fileName,
        fileName,
        channelCode,
        kind,
        importedAt: '2026-12-09T00:00:00.000Z',
      }).workspace
    }

    const rows = reconcileOrders(workspace.orders, workspace.settlements, '2026-12-09')
    const difference = rows.find((row) => row.channelCode === 'XINGJI' && row.channelOrderNo === 'G20261201001')
    expect(difference).toMatchObject({
      expectedAmountCents: 4700,
      settledAmountCents: 4500,
      differenceCents: -200,
      differenceLabel: '少结 2.00 元',
    })
    expect(new Set(rows.map((row) => row.stationCode))).toEqual(new Set(['ST001', 'ST002', 'ST003']))
    expect(rows.some((row) => row.isBeforeSettlementDue && !row.isDiscrepancy)).toBe(true)
    expect(rows.filter((row) => row.isDiscrepancy)).toHaveLength(2)
  })
})
