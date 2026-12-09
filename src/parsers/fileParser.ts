import Papa from 'papaparse'
import type { RawSourceFile, RawSourceRow } from '../domain/types'

function formatCell(value: string | number | boolean | Date | null): string {
  if (value === null) return ''
  if (value instanceof Date) {
    return `${value.getFullYear()}-${String(value.getMonth() + 1).padStart(2, '0')}-${String(value.getDate()).padStart(2, '0')}`
  }
  return String(value).trim()
}

async function readMatrix(buffer: ArrayBuffer, fileName: string): Promise<string[][]> {
  if (/\.csv$/i.test(fileName)) {
    const text = new TextDecoder('utf-8').decode(buffer)
    const result = Papa.parse<string[]>(text, { skipEmptyLines: 'greedy' })
    const fatalError = result.errors.find((error) => error.type === 'Quotes' || error.type === 'Delimiter')
    if (fatalError) throw new Error(`CSV 格式错误：${fatalError.message}`)
    return result.data.map((row) => row.map((cell) => String(cell).trim()))
  }

  const { readSheet } = await import('read-excel-file/browser')
  const rows = await readSheet(new Blob([buffer]))
  return rows.map((row) => row.map(formatCell))
}

export async function parseTabularFile(buffer: ArrayBuffer, fileName: string): Promise<RawSourceFile> {
  if (!/\.(csv|xlsx)$/i.test(fileName)) {
    throw new Error('仅支持 CSV 或 XLSX 文件')
  }

  let matrix: string[][]
  try {
    matrix = await readMatrix(buffer, fileName)
  } catch (error) {
    if (error instanceof Error && error.message.startsWith('CSV 格式错误')) throw error
    throw new Error('文件无法读取，请确认文件完整且格式正确')
  }
  const nonEmptyRows = matrix.filter((row) => row.some((cell) => cell.trim() !== ''))
  if (nonEmptyRows.length === 0) throw new Error('文件内容为空')

  const headers = nonEmptyRows[0].map((header) => header.trim())
  if (headers.some((header) => !header)) throw new Error('表头存在空字段，请补全后重新导入')
  if (new Set(headers).size !== headers.length) throw new Error('表头存在重复字段，请调整后重新导入')

  const rows: RawSourceRow[] = nonEmptyRows.slice(1).map((values, index) => ({
    rowNumber: index + 2,
    values: Object.fromEntries(headers.map((header, columnIndex) => [header, String(values[columnIndex] ?? '').trim()])),
  }))
  if (rows.length === 0) throw new Error('文件只有表头，没有可导入的数据行')

  return { fileName, headers, rows }
}
