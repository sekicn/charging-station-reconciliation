<script setup lang="ts">
import { computed, reactive, ref } from 'vue'
import { ArrowRight, Download, Money, Tickets, Upload, Warning } from '@element-plus/icons-vue'
import { CHANNEL_PROFILES } from '../domain/channelMapping'
import { STATIONS, getStationName } from '../domain/directory'
import { formatMoney } from '../domain/money'
import type { ReconciliationRow } from '../domain/types'
import type { ReconciliationFilters } from '../services/filterRows'
import { exampleFileUrl } from '../services/exampleFiles'
import ReconciliationTable from '../components/ReconciliationTable.vue'

const props = defineProps<{ rows: ReconciliationRow[]; filters: ReconciliationFilters }>()
const emit = defineEmits<{
  'update:filters': [filters: ReconciliationFilters]
  showDifferences: [stationCode?: string]
  showAllDetails: []
  showDetail: [row: ReconciliationRow]
  openImport: []
}>()

const draft = reactive({ ...props.filters })
const dateRange = ref<[string, string]>([props.filters.startDate, props.filters.endDate])

const expectedTotal = computed(() => props.rows.reduce((sum, row) => sum + (row.expectedAmountCents ?? 0), 0))
const settledTotal = computed(() => props.rows.reduce((sum, row) => sum + (row.settledAmountCents ?? 0), 0))
const differenceRows = computed(() => props.rows.filter((row) => row.isDiscrepancy))
const orderCount = computed(() => props.rows.filter((row) => row.order).length)
const balancedCount = computed(() => props.rows.filter((row) => row.status === 'balanced').length)
const pendingCount = computed(() => props.rows.filter((row) => row.status === 'pending_settlement').length)
const amountDifferenceCount = computed(() => props.rows.filter((row) => row.status === 'amount_difference').length)
const missingOrderCount = computed(() => props.rows.filter((row) => row.status === 'missing_order').length)
const featuredDifference = computed(() => props.rows.find((row) => row.channelCode === 'XINGJI' && row.channelOrderNo === 'G20261201001') ?? props.rows.find((row) => row.status === 'amount_difference') ?? null)
const recentRows = computed(() => props.rows.filter((row) => row.status !== 'balanced').slice(0, 5))

const stationSummaries = computed(() => STATIONS.map((station) => {
  const stationRows = props.rows.filter((row) => row.stationCode === station.code)
  return {
    ...station,
    orderCount: stationRows.filter((row) => row.order).length,
    expected: stationRows.reduce((sum, row) => sum + (row.expectedAmountCents ?? 0), 0),
    settled: stationRows.reduce((sum, row) => sum + (row.settledAmountCents ?? 0), 0),
    differences: stationRows.filter((row) => row.isDiscrepancy).length,
  }
}))

function applyFilters(): void {
  draft.startDate = dateRange.value[0]
  draft.endDate = dateRange.value[1]
  emit('update:filters', { ...draft })
}

function resetFilters(): void {
  dateRange.value = ['2026-12-01', '2026-12-09']
  Object.assign(draft, { stationCode: 'ALL', channelCode: 'ALL' })
  applyFilters()
}
</script>

<template>
  <section class="page-heading">
    <div>
      <h1>对账总览</h1>
      <p>核对各渠道订单与结算账单，集中处理需要人工确认的差异。</p>
    </div>
    <div class="page-actions">
      <a class="el-button el-button--default" :href="exampleFileUrl('01_星集充电_订单明细.csv')" download><el-icon><Download /></el-icon><span>下载示例</span></a>
      <el-button type="primary" @click="emit('openImport')"><el-icon><Upload /></el-icon>导入对账文件</el-button>
    </div>
  </section>

  <search class="filter-card">
    <el-form label-position="top" aria-label="总览筛选" @submit.prevent="applyFilters">
      <div class="filter-grid">
        <el-form-item label="业务日期">
          <el-date-picker v-model="dateRange" type="daterange" range-separator="至" start-placeholder="开始日期" end-placeholder="结束日期" value-format="YYYY-MM-DD" unlink-panels :clearable="false" />
        </el-form-item>
        <el-form-item label="充电场站">
          <el-select v-model="draft.stationCode" aria-label="充电场站">
            <el-option label="全部场站" value="ALL" />
            <el-option v-for="station in STATIONS" :key="station.code" :label="station.name" :value="station.code" />
          </el-select>
        </el-form-item>
        <el-form-item label="结算渠道">
          <el-select v-model="draft.channelCode" aria-label="结算渠道">
            <el-option label="全部渠道" value="ALL" />
            <el-option v-for="(channel, code) in CHANNEL_PROFILES" :key="code" :label="channel.name" :value="code" />
          </el-select>
        </el-form-item>
        <div class="filter-actions">
          <el-button type="primary" native-type="submit">查询</el-button>
          <el-button @click="resetFilters">重置</el-button>
        </div>
      </div>
    </el-form>
  </search>

  <section class="metric-grid" aria-label="对账汇总">
    <article class="metric-card">
      <div class="metric-card-top"><span>订单应结金额</span><span class="metric-icon teal"><el-icon><Tickets /></el-icon></span></div>
      <strong class="metric-value"><small>¥</small>{{ formatMoney(expectedTotal) }}</strong>
      <p>{{ orderCount }} 笔渠道订单 · 含待结算订单</p>
    </article>
    <article class="metric-card">
      <div class="metric-card-top"><span>账单实结金额</span><span class="metric-icon blue"><el-icon><Money /></el-icon></span></div>
      <strong class="metric-value"><small>¥</small>{{ formatMoney(settledTotal) }}</strong>
      <p>仅指结算单金额，不等同银行实收</p>
    </article>
    <button type="button" class="metric-card metric-card-button" @click="emit('showDifferences')">
      <div class="metric-card-top"><span>差异笔数</span><span class="metric-icon red"><el-icon><Warning /></el-icon></span></div>
      <strong class="metric-value text-danger">{{ differenceRows.length }}<small>笔</small></strong>
      <p>金额有差异 {{ amountDifferenceCount }} 笔 · 缺订单 {{ missingOrderCount }} 笔 <el-icon><ArrowRight /></el-icon></p>
    </button>
  </section>

  <section class="status-strip" aria-label="对账状态统计">
    <div class="status-strip-title"><span class="status-dot"></span>本期对账进度</div>
    <div class="status-stat"><span>已对平</span><strong>{{ balancedCount }}</strong></div>
    <div class="status-stat"><span>待结算</span><strong>{{ pendingCount }}</strong></div>
    <div class="status-stat danger"><span>金额有差异</span><strong>{{ amountDifferenceCount }}</strong></div>
    <div class="status-stat danger"><span>缺订单</span><strong>{{ missingOrderCount }}</strong></div>
    <button type="button" class="text-button" @click="emit('showAllDetails')">查看全部明细<el-icon><ArrowRight /></el-icon></button>
  </section>

  <div class="dashboard-grid">
    <section class="content-card station-card">
      <div class="card-heading"><div><h2>场站对账概况</h2><p>按场站汇总当前筛选范围内的订单与账单</p></div></div>
      <div class="table-region" role="region" aria-label="场站对账汇总表" tabindex="0">
        <el-table :data="stationSummaries">
          <el-table-column label="充电场站" min-width="180">
            <template #default="{ row }"><div class="station-cell"><span>{{ row.shortName.slice(0, 1) }}</span><div><strong>{{ row.shortName }}</strong><small>{{ row.code }}</small></div></div></template>
          </el-table-column>
          <el-table-column prop="orderCount" label="订单笔数" width="90" align="right" />
          <el-table-column label="应结（元）" width="112" align="right"><template #default="{ row }"><span class="money-cell">{{ formatMoney(row.expected) }}</span></template></el-table-column>
          <el-table-column label="实结（元）" width="112" align="right"><template #default="{ row }"><span class="money-cell">{{ formatMoney(row.settled) }}</span></template></el-table-column>
          <el-table-column label="差异笔数" width="100" align="center">
            <template #default="{ row }"><el-button v-if="row.differences" type="danger" link class="difference-link" @click="emit('showDifferences', row.code)">{{ row.differences }} 笔</el-button><span v-else class="balanced-label">0</span></template>
          </el-table-column>
        </el-table>
      </div>
    </section>

    <aside class="content-card focus-card" aria-labelledby="focus-title">
      <div class="card-heading"><div><h2 id="focus-title">重点差异</h2><p>从金额到原始行，完整保留核查依据</p></div><span class="focus-badge">需核查</span></div>
      <template v-if="featuredDifference">
        <div class="focus-channel"><span>{{ CHANNEL_PROFILES[featuredDifference.channelCode].name }}</span><strong>{{ featuredDifference.channelOrderNo }}</strong><small>{{ getStationName(featuredDifference.stationCode) }} · {{ featuredDifference.occurredOn }}</small></div>
        <div class="formula-box">
          <div><span>订单实付</span><strong>{{ formatMoney(featuredDifference.order?.paidAmountCents ?? 0) }}</strong></div>
          <i>−</i>
          <div><span>渠道服务费</span><strong>{{ formatMoney(featuredDifference.order?.serviceFeeCents ?? 0) }}</strong></div>
          <i>=</i>
          <div><span>订单应结</span><strong>{{ formatMoney(featuredDifference.expectedAmountCents ?? 0) }}</strong></div>
        </div>
        <div class="focus-result"><div><span>账单实结</span><strong>¥ {{ formatMoney(featuredDifference.settledAmountCents ?? 0) }}</strong></div><div class="difference-result"><span>差异结果</span><strong>{{ featuredDifference.differenceLabel }}</strong></div></div>
        <p class="focus-note">差异仅表示账单与合同口径不一致，需人工核查，不自动判定为平台错账。</p>
        <el-button type="primary" plain class="full-button" @click="emit('showDetail', featuredDifference)">查看原始行与计算过程<el-icon class="el-icon--right"><ArrowRight /></el-icon></el-button>
      </template>
      <el-empty v-else description="当前范围内没有金额差异" :image-size="72" />
    </aside>
  </div>

  <section class="content-card attention-card">
    <div class="card-heading"><div><h2>待关注明细</h2><p>金额差异、缺订单与待结算记录</p></div><el-button type="primary" link @click="emit('showAllDetails')">全部明细<el-icon class="el-icon--right"><ArrowRight /></el-icon></el-button></div>
    <ReconciliationTable :rows="recentRows" @show-detail="emit('showDetail', $event)" />
  </section>
</template>
