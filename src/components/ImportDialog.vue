<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { CircleCheckFilled, Document, UploadFilled } from '@element-plus/icons-vue'
import {
  CHANNEL_PROFILES,
  FIELD_LABELS,
  REQUIRED_FIELDS,
  getMissingRequiredMappings,
  suggestFieldMapping,
  transformSourceRows,
} from '../domain/channelMapping'
import { getStationName } from '../domain/directory'
import { applyImport } from '../domain/importLedger'
import { formatMoney } from '../domain/money'
import type {
  ChannelCode,
  DocumentKind,
  FieldKey,
  FieldMapping,
  ImportOutcome,
  RawSourceFile,
  RowIssueKind,
  TransformResult,
  Workspace,
} from '../domain/types'
import { calculateFileFingerprint } from '../parsers/fileFingerprint'
import { parseTabularFile } from '../parsers/fileParser'

const visible = defineModel<boolean>({ default: false })
const props = defineProps<{ workspace: Workspace }>()
const emit = defineEmits<{ imported: [workspace: Workspace] }>()

const step = ref(0)
const channelCode = ref<ChannelCode>('XINGJI')
const kind = ref<DocumentKind>('order')
const source = ref<RawSourceFile | null>(null)
const fingerprint = ref('')
const mapping = ref<FieldMapping>({})
const parsing = ref(false)
const errorMessage = ref('')
const outcome = ref<ImportOutcome | null>(null)
const fileInputKey = ref(0)

const requiredFields = computed(() => REQUIRED_FIELDS[kind.value])
const missingMappings = computed(() => getMissingRequiredMappings(kind.value, mapping.value))
const previewResult = computed<TransformResult>(() => {
  if (!source.value || missingMappings.value.length > 0) return { orders: [], settlements: [], issues: [] }
  return transformSourceRows(source.value, channelCode.value, kind.value, mapping.value)
})
const validCount = computed(() => previewResult.value.orders.length + previewResult.value.settlements.length)
const isDuplicateFile = computed(() => props.workspace.imports.some((receipt) => receipt.fingerprint === fingerprint.value))
const existingDuplicateCount = computed(() => {
  const records = kind.value === 'order' ? previewResult.value.orders : previewResult.value.settlements
  const existingRecords = kind.value === 'order' ? props.workspace.orders : props.workspace.settlements
  const existingKeys = new Set(existingRecords.map((record) => `${record.channelCode}::${record.channelOrderNo}`))
  return records.filter((record) => existingKeys.has(`${record.channelCode}::${record.channelOrderNo}`)).length
})
const acceptedCount = computed(() => validCount.value - existingDuplicateCount.value)
const importedIssues = computed(() => previewResult.value.issues)

const ISSUE_LABELS: Record<RowIssueKind, string> = {
  missing_field: '缺失字段',
  invalid_format: '格式错误',
  duplicate_row: '重复行',
}

watch(visible, (open) => {
  if (open) resetWizard()
})

function resetWizard(): void {
  step.value = 0
  source.value = null
  fingerprint.value = ''
  mapping.value = {}
  errorMessage.value = ''
  outcome.value = null
  fileInputKey.value += 1
}

function updateMapping(): void {
  if (!source.value) return
  mapping.value = suggestFieldMapping(channelCode.value, kind.value, source.value.headers)
  errorMessage.value = ''
}

async function handleFileChange(event: Event): Promise<void> {
  const input = event.target as HTMLInputElement
  const file = input.files?.[0]
  if (!file) return
  parsing.value = true
  errorMessage.value = ''
  outcome.value = null
  try {
    const buffer = await file.arrayBuffer()
    const [parsedSource, fileFingerprint] = await Promise.all([
      parseTabularFile(buffer, file.name),
      calculateFileFingerprint(buffer),
    ])
    source.value = parsedSource
    fingerprint.value = fileFingerprint
    mapping.value = suggestFieldMapping(channelCode.value, kind.value, parsedSource.headers)
    step.value = 1
  } catch (error) {
    source.value = null
    fingerprint.value = ''
    errorMessage.value = error instanceof Error ? error.message : '文件读取失败'
  } finally {
    parsing.value = false
    input.value = ''
  }
}

function preparePreview(): void {
  if (missingMappings.value.length > 0) {
    errorMessage.value = `请补齐字段映射：${missingMappings.value.map((field) => FIELD_LABELS[field]).join('、')}`
    return
  }
  errorMessage.value = ''
  step.value = 2
}

function confirmImport(): void {
  if (!source.value || isDuplicateFile.value || acceptedCount.value <= 0) return
  const result = applyImport(props.workspace, {
    ...previewResult.value,
    fingerprint: fingerprint.value,
    fileName: source.value.fileName,
    channelCode: channelCode.value,
    kind: kind.value,
    importedAt: new Date().toISOString(),
  })
  outcome.value = result.outcome
  emit('imported', result.workspace)
  step.value = 3
}

function sampleValue(field: FieldKey): string {
  const header = mapping.value[field]
  if (!header || !source.value?.rows[0]) return '—'
  return source.value.rows[0].values[header] || '—'
}
</script>

<template>
  <el-dialog v-model="visible" width="1040px" top="4vh" class="import-dialog" destroy-on-close :close-on-click-modal="false">
    <template #header><div class="dialog-heading import-dialog-heading"><div><span class="eyebrow">数据导入</span><h2>导入对账文件</h2><p>字段确认后再计入台账，问题行不会静默进入对账。</p></div></div></template>

    <el-steps :active="step" align-center finish-status="success" class="import-steps">
      <el-step title="选择文件" description="渠道与单据类型" />
      <el-step title="字段映射" description="核对源表字段" />
      <el-step title="校验预览" description="确认计入范围" />
      <el-step title="导入完成" description="登记文件指纹" />
    </el-steps>

    <el-alert v-if="errorMessage" :title="errorMessage" type="error" show-icon :closable="false" class="wizard-alert" role="alert" />

    <section v-if="step === 0" class="wizard-panel selection-panel" aria-labelledby="select-file-title">
      <h3 id="select-file-title" class="visually-hidden">选择渠道、单据类型和文件</h3>
      <div class="selection-grid">
        <div class="selection-group"><label>虚拟渠道</label><el-radio-group v-model="channelCode" aria-label="虚拟渠道" @change="updateMapping"><el-radio-button value="XINGJI">星集充电</el-radio-button><el-radio-button value="QIXING">启行充电</el-radio-button></el-radio-group><p>两家渠道独立匹配，字段表头各不相同</p></div>
        <div class="selection-group"><label>单据类型</label><el-radio-group v-model="kind" aria-label="单据类型" @change="updateMapping"><el-radio-button value="order">订单明细</el-radio-button><el-radio-button value="settlement">结算账单</el-radio-button></el-radio-group><p>请选择与文件内容一致的单据类型</p></div>
      </div>

      <label class="file-dropzone" :class="{ loading: parsing }" for="source-file-input">
        <input id="source-file-input" :key="fileInputKey" class="visually-hidden" type="file" accept=".csv,.xlsx" :disabled="parsing" @change="handleFileChange" />
        <span class="upload-icon"><el-icon :size="30"><UploadFilled /></el-icon></span>
        <strong>{{ parsing ? '正在解析文件…' : '点击选择 CSV 或 XLSX 文件' }}</strong>
        <span>读取首个工作表；CSV 使用 UTF-8 编码</span>
        <small>必填值、金额、日期和重复行将在下一步校验</small>
      </label>
      <div v-if="source" class="selected-file"><el-icon><Document /></el-icon><span>{{ source.fileName }}</span><small>{{ source.rows.length }} 行数据</small><el-button type="primary" link @click="step = 1">继续字段映射</el-button></div>
    </section>

    <section v-else-if="step === 1" class="wizard-panel" aria-labelledby="mapping-title">
      <div class="wizard-section-heading"><div><h3 id="mapping-title">预览字段映射</h3><p>{{ CHANNEL_PROFILES[channelCode].name }} · {{ kind === 'order' ? '订单明细' : '结算账单' }} · {{ source?.fileName }}</p></div><el-tag effect="plain">{{ source?.headers.length }} 个源表字段</el-tag></div>
      <el-alert v-if="missingMappings.length" type="warning" show-icon :closable="false" class="wizard-alert"><template #title>缺少必填字段映射：{{ missingMappings.map((field) => FIELD_LABELS[field]).join('、') }}。请在下表选择对应源表头。</template></el-alert>
      <div class="mapping-table-wrapper">
        <table class="mapping-table">
          <caption class="visually-hidden">统一业务字段与源表字段映射</caption>
          <thead><tr><th scope="col">统一业务字段</th><th scope="col">源表字段</th><th scope="col">首行数据预览</th></tr></thead>
          <tbody><tr v-for="field in requiredFields" :key="field"><th scope="row">{{ FIELD_LABELS[field] }}<span class="required-mark">必填</span></th><td><el-select v-model="mapping[field]" :aria-label="`${FIELD_LABELS[field]}对应源表字段`" placeholder="请选择源表字段" clearable @change="errorMessage = ''"><el-option v-for="header in source?.headers" :key="header" :label="header" :value="header" /></el-select></td><td><span class="sample-value">{{ sampleValue(field) }}</span></td></tr></tbody>
        </table>
      </div>
      <div class="mapping-note"><strong>映射说明</strong><span>订单金额以元读取，进入计算前转为整数分；完成时间保留原始行，匹配使用订单日期。</span></div>
    </section>

    <section v-else-if="step === 2" class="wizard-panel" aria-labelledby="preview-title">
      <div class="wizard-section-heading"><div><h3 id="preview-title">校验与计入预览</h3><p>{{ source?.fileName }} · {{ source?.rows.length }} 行源数据</p></div><code class="fingerprint">SHA-256 {{ fingerprint.slice(0, 12) }}…</code></div>
      <div class="validation-summary"><div><span>可计入记录</span><strong class="success">{{ acceptedCount }}</strong></div><div><span>文件内问题行</span><strong :class="{ danger: importedIssues.length }">{{ importedIssues.length }}</strong></div><div><span>台账已有重复行</span><strong :class="{ danger: existingDuplicateCount }">{{ existingDuplicateCount }}</strong></div><div><span>文件指纹重复</span><strong :class="{ danger: isDuplicateFile }">{{ isDuplicateFile ? '是' : '否' }}</strong></div></div>
      <el-alert v-if="isDuplicateFile" type="warning" show-icon :closable="false" class="wizard-alert" title="该文件已导入过。相同文件不会重复计入，请返回选择其他文件。" />
      <el-alert v-else-if="acceptedCount === 0" type="warning" show-icon :closable="false" class="wizard-alert" title="没有可计入的新记录。请修正问题行，或选择包含新订单号的文件。" />
      <el-alert v-else type="success" show-icon :closable="false" class="wizard-alert" :title="`确认后将计入 ${acceptedCount} 行；${importedIssues.length + existingDuplicateCount} 行问题或重复记录不会计入。`" />

      <div class="preview-table">
        <el-table v-if="kind === 'order'" :data="previewResult.orders" max-height="230" empty-text="暂无可计入的订单记录">
          <el-table-column prop="channelOrderNo" label="渠道订单号" min-width="160" />
          <el-table-column label="场站" width="120"><template #default="{ row }">{{ getStationName(row.stationCode) }}</template></el-table-column>
          <el-table-column label="实付（元）" width="100" align="right"><template #default="{ row }">{{ formatMoney(row.paidAmountCents) }}</template></el-table-column>
          <el-table-column label="服务费（元）" width="110" align="right"><template #default="{ row }">{{ formatMoney(row.serviceFeeCents) }}</template></el-table-column>
          <el-table-column label="应结（元）" width="100" align="right"><template #default="{ row }">{{ formatMoney(row.paidAmountCents - row.serviceFeeCents) }}</template></el-table-column>
          <el-table-column prop="settlementDueOn" label="应结算日期" width="120" />
        </el-table>
        <el-table v-else :data="previewResult.settlements" max-height="230" empty-text="暂无可计入的结算记录">
          <el-table-column prop="channelOrderNo" label="渠道订单号" min-width="180" />
          <el-table-column label="场站" width="150"><template #default="{ row }">{{ getStationName(row.stationCode) }}</template></el-table-column>
          <el-table-column label="实结（元）" width="130" align="right"><template #default="{ row }">{{ formatMoney(row.settledAmountCents) }}</template></el-table-column>
          <el-table-column prop="settledOn" label="账单结算日" width="140" />
        </el-table>
      </div>

      <div v-if="importedIssues.length" class="issue-panel"><h4>问题行（不会计入）</h4><div class="issue-list"><div v-for="issue in importedIssues" :key="`${issue.rowNumber}-${issue.kind}`"><el-tag size="small" :type="issue.kind === 'duplicate_row' ? 'warning' : 'danger'">{{ ISSUE_LABELS[issue.kind] }}</el-tag><span>第 {{ issue.rowNumber }} 行</span><p>{{ issue.message }}</p></div></div></div>
      <div v-if="existingDuplicateCount" class="existing-duplicate-note">另有 {{ existingDuplicateCount }} 行与当前台账的渠道订单号重复，确认时自动跳过，保留首次导入的原始行。</div>
    </section>

    <section v-else class="wizard-panel import-complete" aria-labelledby="complete-title">
      <el-icon :size="58" class="complete-icon"><CircleCheckFilled /></el-icon>
      <h3 id="complete-title">文件已计入对账台账</h3>
      <p>{{ source?.fileName }}</p>
      <div class="complete-stats"><div><strong>{{ outcome?.importedCount ?? 0 }}</strong><span>本次计入</span></div><div><strong>{{ (outcome?.duplicateRowCount ?? 0) + importedIssues.length }}</strong><span>跳过问题及重复行</span></div><div><strong>{{ fingerprint.slice(0, 8) }}</strong><span>文件指纹前缀</span></div></div>
      <el-alert type="info" :closable="false" show-icon title="关闭后可前往对账总览或对账明细查看结果；同一文件再次选择时会提示重复。" />
    </section>

    <template #footer>
      <div class="wizard-footer">
        <span v-if="source && step < 3">{{ CHANNEL_PROFILES[channelCode].name }} / {{ kind === 'order' ? '订单明细' : '结算账单' }}</span>
        <div>
          <el-button v-if="step < 3" @click="visible = false">取消</el-button>
          <el-button v-if="step === 1 || step === 2" @click="step -= 1">上一步</el-button>
          <el-button v-if="step === 1" type="primary" @click="preparePreview">校验并预览</el-button>
          <el-button v-if="step === 2" type="primary" :disabled="isDuplicateFile || acceptedCount === 0" @click="confirmImport">确认计入 {{ acceptedCount }} 行</el-button>
          <el-button v-if="step === 3" type="primary" @click="visible = false">完成</el-button>
        </div>
      </div>
    </template>
  </el-dialog>
</template>
