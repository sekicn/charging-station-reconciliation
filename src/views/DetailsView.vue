<script setup lang="ts">
import { computed, ref } from 'vue'
import { Download, Search } from '@element-plus/icons-vue'
import { ElMessage } from 'element-plus'
import ReconciliationTable from '../components/ReconciliationTable.vue'
import { CHANNEL_PROFILES } from '../domain/channelMapping'
import { STATIONS } from '../domain/directory'
import { STATUS_LABELS } from '../domain/status'
import type { ReconciliationRow, ReconciliationStatus } from '../domain/types'
import { downloadDifferenceCsv } from '../services/differenceExport'
import type { ReconciliationFilters } from '../services/filterRows'

const props = defineProps<{
  rows: ReconciliationRow[]
  filters: ReconciliationFilters
  initialMode: 'all' | 'discrepancy'
}>()
defineEmits<{ showDetail: [row: ReconciliationRow] }>()

type DetailMode = 'all' | 'discrepancy' | ReconciliationStatus
const mode = ref<DetailMode>(props.initialMode)
const keyword = ref('')

const filteredRows = computed(() => props.rows.filter((row) => {
  const matchesMode = mode.value === 'all'
    || (mode.value === 'discrepancy' ? row.isDiscrepancy : row.status === mode.value)
  const normalizedKeyword = keyword.value.trim().toLowerCase()
  const matchesKeyword = !normalizedKeyword || row.channelOrderNo.toLowerCase().includes(normalizedKeyword)
  return matchesMode && matchesKeyword
}))
const differenceCount = computed(() => props.rows.filter((row) => row.isDiscrepancy).length)
const stationName = computed(() => props.filters.stationCode === 'ALL' ? '全部场站' : STATIONS.find((station) => station.code === props.filters.stationCode)?.name)
const channelName = computed(() => props.filters.channelCode === 'ALL' ? '全部渠道' : CHANNEL_PROFILES[props.filters.channelCode].name)

function countByStatus(status: ReconciliationStatus): number {
  return props.rows.filter((row) => row.status === status).length
}

function exportDifferences(): void {
  const rows = filteredRows.value.filter((row) => row.isDiscrepancy)
  if (rows.length === 0) {
    ElMessage.info('当前筛选范围内没有可导出的差异记录')
    return
  }
  downloadDifferenceCsv(rows, `${props.filters.startDate}_${props.filters.endDate}`)
  ElMessage.success(`已导出 ${rows.length} 笔差异记录`)
}
</script>

<template>
  <section class="page-heading">
    <div><h1>对账明细</h1><p>逐笔查看匹配结果，差异记录可追溯到订单与账单原始行。</p></div>
    <el-button type="primary" @click="exportDifferences"><el-icon><Download /></el-icon>导出差异清单</el-button>
  </section>

  <div class="context-bar">
    <span>筛选范围</span><strong>{{ filters.startDate }} 至 {{ filters.endDate }}</strong><i></i><strong>{{ stationName }}</strong><i></i><strong>{{ channelName }}</strong>
  </div>

  <section class="content-card details-card">
    <div class="details-toolbar">
      <el-radio-group v-model="mode" aria-label="对账状态筛选">
        <el-radio-button value="all">全部 {{ rows.length }}</el-radio-button>
        <el-radio-button value="discrepancy">差异 {{ differenceCount }}</el-radio-button>
        <el-radio-button value="balanced">{{ STATUS_LABELS.balanced }} {{ countByStatus('balanced') }}</el-radio-button>
        <el-radio-button value="amount_difference">{{ STATUS_LABELS.amount_difference }} {{ countByStatus('amount_difference') }}</el-radio-button>
        <el-radio-button value="pending_settlement">{{ STATUS_LABELS.pending_settlement }} {{ countByStatus('pending_settlement') }}</el-radio-button>
        <el-radio-button value="missing_order">{{ STATUS_LABELS.missing_order }} {{ countByStatus('missing_order') }}</el-radio-button>
      </el-radio-group>
      <el-input v-model="keyword" class="order-search" placeholder="搜索渠道订单号" clearable :prefix-icon="Search" aria-label="搜索渠道订单号" />
    </div>
    <div class="table-caption"><span>共 {{ filteredRows.length }} 笔记录</span><span>金额单位：人民币元</span></div>
    <ReconciliationTable :rows="filteredRows" @show-detail="$emit('showDetail', $event)" />
    <div class="table-footer"><span>差异包括「金额有差异」和「缺订单」；待结算不计入差异。</span><strong>共 {{ filteredRows.length }} 条</strong></div>
  </section>
</template>
