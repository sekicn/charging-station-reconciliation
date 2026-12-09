import { describe, expect, it } from 'vitest'
import { parseTabularFile } from '../src/parsers/fileParser'
import { calculateFileFingerprint } from '../src/parsers/fileFingerprint'
import { createXlsx } from './helpers/createXlsx'

const csv = '\uFEFF渠道订单号,场站编码,订单实付(元)\nXJ001,ST001,50.00\nXJ002,ST002,"36.80"\n'

describe('文件解析', () => {
  it('解析带 BOM 的 CSV 并保留数据行号', async () => {
    const result = await parseTabularFile(new TextEncoder().encode(csv).buffer, '订单.csv')

    expect(result.headers).toEqual(['渠道订单号', '场站编码', '订单实付(元)'])
    expect(result.rows).toHaveLength(2)
    expect(result.rows[0]).toMatchObject({ rowNumber: 2 })
    expect(result.rows[0].values['订单实付(元)']).toBe('50.00')
  })

  it('解析 XLSX 第一个工作表', async () => {
    const bytes = createXlsx([
      ['交易编号', '站点编号', '用户支付'],
      ['QX001', 'ST001', '80.00'],
    ])

    const result = await parseTabularFile(bytes, '启行充电_订单明细.xlsx')

    expect(result.headers).toEqual(['交易编号', '站点编号', '用户支付'])
    expect(result.rows[0].values['交易编号']).toBe('QX001')
  })

  it('拒绝不支持的文件类型', async () => {
    await expect(parseTabularFile(new ArrayBuffer(8), '订单.txt')).rejects.toThrow('仅支持 CSV 或 XLSX 文件')
  })

  it('同一文件内容生成相同指纹', async () => {
    const first = new TextEncoder().encode(csv).buffer
    const second = new TextEncoder().encode(csv).buffer

    await expect(calculateFileFingerprint(first)).resolves.toBe(await calculateFileFingerprint(second))
  })
})
