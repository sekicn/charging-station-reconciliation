import { getDefaultMapping, transformSourceRows } from '../domain/channelMapping'
import { applyImport, createEmptyWorkspace } from '../domain/importLedger'
import type { ChannelCode, DocumentKind, Workspace } from '../domain/types'
import { calculateFileFingerprint } from '../parsers/fileFingerprint'
import { parseTabularFile } from '../parsers/fileParser'

export const EXAMPLE_FILES: Array<{ fileName: string; channelCode: ChannelCode; kind: DocumentKind }> = [
  { fileName: '01_星集充电_订单明细.csv', channelCode: 'XINGJI', kind: 'order' },
  { fileName: '02_星集充电_结算账单.csv', channelCode: 'XINGJI', kind: 'settlement' },
  { fileName: '03_启行充电_订单明细.csv', channelCode: 'QIXING', kind: 'order' },
  { fileName: '04_启行充电_结算账单.csv', channelCode: 'QIXING', kind: 'settlement' },
]

export function exampleFileUrl(fileName: string): string {
  return `${import.meta.env.BASE_URL}examples/${encodeURIComponent(fileName)}`
}

export async function loadExampleWorkspace(): Promise<Workspace> {
  let workspace = createEmptyWorkspace()
  for (const example of EXAMPLE_FILES) {
    const response = await fetch(exampleFileUrl(example.fileName))
    if (!response.ok) throw new Error(`示例文件读取失败：${example.fileName}`)
    const buffer = await response.arrayBuffer()
    const source = await parseTabularFile(buffer, example.fileName)
    const transformed = transformSourceRows(
      source,
      example.channelCode,
      example.kind,
      getDefaultMapping(example.channelCode, example.kind),
    )
    const result = applyImport(workspace, {
      ...transformed,
      fingerprint: await calculateFileFingerprint(buffer),
      ...example,
      importedAt: '2026-12-09T09:00:00.000Z',
    })
    workspace = result.workspace
  }
  return workspace
}
