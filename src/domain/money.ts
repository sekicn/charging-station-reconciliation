export function parseMoneyToCents(input: string | number): number {
  const normalized = String(input)
    .trim()
    .replaceAll(',', '')
    .replace(/^[¥￥]\s*/, '')

  if (!/^[+-]?\d+(?:\.\d+)?$/.test(normalized)) {
    throw new Error('金额格式不正确')
  }

  const [, integerPart, fractionPart = ''] = normalized.match(/^([+-]?\d+)(?:\.(\d+))?$/)!
  if (fractionPart.length > 2) {
    throw new Error('金额最多保留两位小数')
  }

  const negative = integerPart.startsWith('-')
  const unsignedInteger = integerPart.replace(/^[+-]/, '')
  const cents = Number(unsignedInteger) * 100 + Number(fractionPart.padEnd(2, '0') || 0)
  if (!Number.isSafeInteger(cents)) {
    throw new Error('金额超出可计算范围')
  }
  return negative ? -cents : cents
}

export function formatMoney(cents: number): string {
  const negative = cents < 0
  const absolute = Math.abs(cents)
  return `${negative ? '-' : ''}${Math.floor(absolute / 100)}.${String(absolute % 100).padStart(2, '0')}`
}
