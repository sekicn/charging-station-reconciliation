import { describe, expect, it } from 'vitest'
import { formatMoney, parseMoneyToCents } from '../src/domain/money'

describe('金额口径', () => {
  it.each([
    ['50.00', 5000],
    ['￥3.00', 300],
    ['1,234.56', 123456],
    ['0.10', 10],
    ['-2.00', -200],
    ['8', 800],
  ])('把 %s 转为整数分', (input, expected) => {
    expect(parseMoneyToCents(input)).toBe(expected)
  })

  it('拒绝超过两位小数的金额', () => {
    expect(() => parseMoneyToCents('12.345')).toThrow('金额最多保留两位小数')
  })

  it('拒绝非数字金额', () => {
    expect(() => parseMoneyToCents('五十元')).toThrow('金额格式不正确')
  })

  it('按元格式化整数分', () => {
    expect(formatMoney(-200)).toBe('-2.00')
  })
})
