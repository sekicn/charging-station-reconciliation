import { describe, expect, it } from 'vitest'
import { CHANNEL_PROFILES, suggestFieldMapping, transformSourceRows } from '../src/domain/channelMapping'
import type { RawSourceFile } from '../src/domain/types'

const source: RawSourceFile = {
  fileName: '星集充电_订单明细.csv',
  headers: ['渠道订单号', '场站编码', '订单实付(元)', '渠道服务费(元)', '完成时间', '应结算日期'],
  rows: [
    {
      rowNumber: 2,
      values: {
        渠道订单号: 'XJ001',
        场站编码: 'ST001',
        '订单实付(元)': '50.00',
        '渠道服务费(元)': '3.00',
        完成时间: '2026-12-01 10:20:30',
        应结算日期: '2026-12-02',
      },
    },
  ],
}

describe('渠道字段转换', () => {
  it('两家渠道可根据不同表头得到各自映射', () => {
    expect(suggestFieldMapping('XINGJI', 'order', source.headers)).toEqual(
      CHANNEL_PROFILES.XINGJI.orderMapping,
    )
    expect(suggestFieldMapping('QIXING', 'order', ['交易编号', '站点编号', '用户支付', '服务费', '交易日期', '预计结算日'])).toEqual(
      CHANNEL_PROFILES.QIXING.orderMapping,
    )
  })

  it('转换成统一的整数分和标准日期', () => {
    const mapping = suggestFieldMapping('XINGJI', 'order', source.headers)
    const result = transformSourceRows(source, 'XINGJI', 'order', mapping)

    expect(result.orders[0]).toMatchObject({
      channelOrderNo: 'XJ001',
      paidAmountCents: 5000,
      serviceFeeCents: 300,
      occurredOn: '2026-12-01',
      settlementDueOn: '2026-12-02',
      sourceRowNumber: 2,
    })
    expect(result.issues).toHaveLength(0)
  })

  it('逐行提示格式错误并保留原始行号', () => {
    const invalidSource: RawSourceFile = {
      ...source,
      rows: [{
        rowNumber: 7,
        values: { ...source.rows[0].values, '订单实付(元)': '50.001' },
      }],
    }
    const result = transformSourceRows(
      invalidSource,
      'XINGJI',
      'order',
      CHANNEL_PROFILES.XINGJI.orderMapping,
    )

    expect(result.orders).toHaveLength(0)
    expect(result.issues[0]).toMatchObject({ rowNumber: 7, kind: 'invalid_format' })
    expect(result.issues[0].message).toContain('订单实付(元)')
  })

  it('文件内重复订单仅首行可入账，后续行明确提示', () => {
    const duplicateSource: RawSourceFile = {
      ...source,
      rows: [source.rows[0], { ...source.rows[0], rowNumber: 3 }],
    }
    const result = transformSourceRows(
      duplicateSource,
      'XINGJI',
      'order',
      CHANNEL_PROFILES.XINGJI.orderMapping,
    )

    expect(result.orders).toHaveLength(1)
    expect(result.issues).toHaveLength(1)
    expect(result.issues[0]).toMatchObject({ rowNumber: 3, kind: 'duplicate_row' })
  })

  it('缺少必填值时提示对应字段', () => {
    const missingSource: RawSourceFile = {
      ...source,
      rows: [{ rowNumber: 4, values: { ...source.rows[0].values, 渠道订单号: '' } }],
    }
    const result = transformSourceRows(
      missingSource,
      'XINGJI',
      'order',
      CHANNEL_PROFILES.XINGJI.orderMapping,
    )

    expect(result.issues[0]).toMatchObject({ rowNumber: 4, kind: 'missing_field' })
    expect(result.issues[0].message).toContain('渠道订单号')
  })
})
