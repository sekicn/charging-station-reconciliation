<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import zhCn from 'element-plus/es/locale/lang/zh-cn'
import {
  DataAnalysis,
  Document,
  Files,
  Lightning,
  Tickets,
  UploadFilled,
} from '@element-plus/icons-vue'
import DashboardView from './views/DashboardView.vue'
import DetailsView from './views/DetailsView.vue'
import ImportView from './views/ImportView.vue'
import DataGuideView from './views/DataGuideView.vue'
import DifferenceDetailDialog from './components/DifferenceDetailDialog.vue'
import ImportDialog from './components/ImportDialog.vue'
import { createEmptyWorkspace } from './domain/importLedger'
import { reconcileOrders } from './domain/reconciliation'
import type { ReconciliationRow, Workspace } from './domain/types'
import { filterReconciliationRows } from './services/filterRows'
import type { ReconciliationFilters } from './services/filterRows'
import { loadExampleWorkspace } from './services/exampleFiles'

type PageCode = 'dashboard' | 'details' | 'imports' | 'guide'

const PAGE_TITLES: Record<PageCode, string> = {
  dashboard: '对账总览',
  details: '对账明细',
  imports: '导入管理',
  guide: '数据口径',
}

const page = ref<PageCode>('dashboard')
const workspace = ref<Workspace>(createEmptyWorkspace())
const filters = ref<ReconciliationFilters>({
  startDate: '2026-12-01',
  endDate: '2026-12-09',
  stationCode: 'ALL',
  channelCode: 'ALL',
})
const detailMode = ref<'all' | 'discrepancy'>('all')
const selectedRow = ref<ReconciliationRow | null>(null)
const detailVisible = ref(false)
const importVisible = ref(false)
const loading = ref(true)
const loadError = ref('')

const allRows = computed(() => reconcileOrders(workspace.value.orders, workspace.value.settlements, '2026-12-09'))
const filteredRows = computed(() => filterReconciliationRows(allRows.value, filters.value))

async function restoreExamples(): Promise<void> {
  loading.value = true
  loadError.value = ''
  try {
    workspace.value = await loadExampleWorkspace()
  } catch (error) {
    loadError.value = error instanceof Error ? error.message : '示例台账读取失败'
    ElMessage.error(loadError.value)
  } finally {
    loading.value = false
  }
}

function showDifferences(stationCode?: string): void {
  if (stationCode) filters.value = { ...filters.value, stationCode }
  detailMode.value = 'discrepancy'
  page.value = 'details'
}

function showAllDetails(): void {
  detailMode.value = 'all'
  page.value = 'details'
}

function showRowDetail(row: ReconciliationRow): void {
  selectedRow.value = row
  detailVisible.value = true
}

async function clearWorkspace(): Promise<void> {
  await ElMessageBox.confirm('清空后可重新导入文件，当前台账将从页面内存中移除。', '清空当前台账', {
    confirmButtonText: '确认清空',
    cancelButtonText: '取消',
    type: 'warning',
  })
  workspace.value = createEmptyWorkspace()
  ElMessage.success('当前台账已清空，可以重新导入')
}

async function resetExamples(): Promise<void> {
  await ElMessageBox.confirm('将移除当前导入结果并恢复随项目提供的示例台账。', '恢复示例台账', {
    confirmButtonText: '恢复示例',
    cancelButtonText: '取消',
    type: 'warning',
  })
  await restoreExamples()
  ElMessage.success('示例台账已恢复')
}

onMounted(restoreExamples)
</script>

<template>
  <el-config-provider :locale="zhCn">
  <a class="skip-link" href="#main-content">跳到主要内容</a>
  <div v-loading="loading" class="app-shell" element-loading-text="正在读取示例台账">
    <aside class="sidebar">
      <div class="brand">
        <span class="brand-mark"><el-icon :size="23"><Lightning /></el-icon></span>
        <div>
          <strong>充电场站</strong>
          <span>经营对账台</span>
        </div>
      </div>

      <div class="sidebar-caption">经营管理</div>
      <nav class="sidebar-nav" aria-label="主要导航">
        <button type="button" :class="{ active: page === 'dashboard' }" :aria-current="page === 'dashboard' ? 'page' : undefined" @click="page = 'dashboard'">
          <el-icon><DataAnalysis /></el-icon><span>对账总览</span>
        </button>
        <button type="button" :class="{ active: page === 'details' }" :aria-current="page === 'details' ? 'page' : undefined" @click="showAllDetails">
          <el-icon><Tickets /></el-icon><span>对账明细</span>
        </button>
        <button type="button" :class="{ active: page === 'imports' }" :aria-current="page === 'imports' ? 'page' : undefined" @click="page = 'imports'">
          <el-icon><UploadFilled /></el-icon><span>导入管理</span>
        </button>
        <button type="button" :class="{ active: page === 'guide' }" :aria-current="page === 'guide' ? 'page' : undefined" @click="page = 'guide'">
          <el-icon><Document /></el-icon><span>数据口径</span>
        </button>
      </nav>

      <div class="sidebar-note">
        <el-icon><Files /></el-icon>
        <div><strong>模拟业务数据</strong><span>仅在浏览器本地处理</span></div>
      </div>
      <div class="sidebar-version">对账口径 v1.0</div>
    </aside>

    <div class="workspace-area">
      <header class="topbar">
        <div class="breadcrumb"><span>经营对账</span><i>/</i><strong>{{ PAGE_TITLES[page] }}</strong></div>
        <div class="topbar-right">
          <span class="data-date"><i></i>数据截至 2026-12-09</span>
          <span class="topbar-divider"></span>
          <span class="avatar">财</span>
          <div class="user-meta"><strong>财务对账员</strong><span>场站经营中心</span></div>
        </div>
      </header>

      <main id="main-content" class="main-content" tabindex="-1">
        <el-alert v-if="loadError" :title="loadError" type="error" show-icon :closable="false" class="page-alert" />
        <DashboardView
          v-if="page === 'dashboard'"
          :rows="filteredRows"
          :filters="filters"
          @update:filters="filters = $event"
          @show-differences="showDifferences"
          @show-all-details="showAllDetails"
          @show-detail="showRowDetail"
          @open-import="importVisible = true"
        />
        <DetailsView
          v-else-if="page === 'details'"
          :rows="filteredRows"
          :filters="filters"
          :initial-mode="detailMode"
          @show-detail="showRowDetail"
        />
        <ImportView
          v-else-if="page === 'imports'"
          :receipts="workspace.imports"
          :order-count="workspace.orders.length"
          :settlement-count="workspace.settlements.length"
          @open-import="importVisible = true"
          @clear-workspace="clearWorkspace"
          @restore-examples="resetExamples"
        />
        <DataGuideView v-else />
      </main>
    </div>
  </div>

  <DifferenceDetailDialog v-model="detailVisible" :row="selectedRow" />
  <ImportDialog v-model="importVisible" :workspace="workspace" @imported="workspace = $event" />
  </el-config-provider>
</template>
