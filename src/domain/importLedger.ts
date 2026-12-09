import type { ImportCandidate, ImportOutcome, Workspace } from './types'

export function createEmptyWorkspace(): Workspace {
  return { orders: [], settlements: [], imports: [] }
}

function businessKey(record: { channelCode: string; channelOrderNo: string }): string {
  return `${record.channelCode}::${record.channelOrderNo}`
}

export function applyImport(
  workspace: Workspace,
  candidate: ImportCandidate,
): { workspace: Workspace; outcome: ImportOutcome } {
  if (workspace.imports.some((receipt) => receipt.fingerprint === candidate.fingerprint)) {
    return {
      workspace,
      outcome: { duplicateFile: true, importedCount: 0, duplicateRowCount: 0 },
    }
  }

  const target = candidate.kind === 'order' ? workspace.orders : workspace.settlements
  const incoming = candidate.kind === 'order' ? candidate.orders : candidate.settlements
  const existingKeys = new Set(target.map(businessKey))
  const newRecords = incoming.filter((record) => !existingKeys.has(businessKey(record)))
  const duplicateRowCount = incoming.length - newRecords.length

  const nextWorkspace: Workspace = {
    orders: candidate.kind === 'order' ? [...workspace.orders, ...candidate.orders.filter((record) => newRecords.includes(record))] : workspace.orders,
    settlements: candidate.kind === 'settlement' ? [...workspace.settlements, ...candidate.settlements.filter((record) => newRecords.includes(record))] : workspace.settlements,
    imports: [
      ...workspace.imports,
      {
        fingerprint: candidate.fingerprint,
        fileName: candidate.fileName,
        channelCode: candidate.channelCode,
        kind: candidate.kind,
        importedAt: candidate.importedAt,
        importedCount: newRecords.length,
        duplicateRowCount,
        issueCount: candidate.issues.length,
      },
    ],
  }

  return {
    workspace: nextWorkspace,
    outcome: { duplicateFile: false, importedCount: newRecords.length, duplicateRowCount },
  }
}
