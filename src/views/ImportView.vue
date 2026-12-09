<script setup lang="ts">
import { computed } from 'vue'
import { Download, Refresh, Upload } from '@element-plus/icons-vue'
import { CHANNEL_PROFILES } from '../domain/channelMapping'
import { EXAMPLE_FILES, exampleFileUrl } from '../services/exampleFiles'
import type { ImportReceipt } from '../domain/types'

const props = defineProps<{ receipts: ImportReceipt[]; orderCount: number; settlementCount: number }>()
const emit = defineEmits<{ openImport: []; clearWorkspace: []; restoreExamples: [] }>()
const sortedReceipts = computed(() => [...props.receipts].reverse())

function xlsxName(fileName: string): string {
  return fileName.replace(/\.csv$/i, '.xlsx')
}
</script>

<template>
  <section class="page-heading">
    <div><h1>导入管理</h1><p>先确认渠道字段映射和行级校验结果，再将对账数据计入台账。</p></div>
    <el-button type="primary" @click="emit('openImport')"><el-icon><Upload /></el-icon>导入对账文件</el-button>
  </section>

  <el-alert type="info" show-icon :closable="false" class="import-notice">
    <template #title>支持 CSV 与 XLSX。文件仅在当前浏览器内解析，不上传平台；刷新页面会恢复示例台账。</template>
  </el-alert>

  <section class="import-summary content-card">
    <div><span>当前订单记录</span><strong>{{ orderCount }}</strong><small>笔</small></div>
    <i></i>
    <div><span>当前结算记录</span><strong>{{ settlementCount }}</strong><small>笔</small></div>
    <i></i>
    <div><span>已登记文件</span><strong>{{ receipts.length }}</strong><small>个</small></div>
    <div class="import-summary-actions"><el-button @click="emit('restoreExamples')"><el-icon><Refresh /></el-icon>恢复示例台账</el-button><el-button type="danger" plain @click="emit('clearWorkspace')">清空重新导入</el-button></div>
  </section>

  <section class="content-card samples-card">
    <div class="card-heading"><div><h2>示例文件</h2><p>两个虚拟渠道、三个充电场站；CSV 与 XLSX 内容一致，重复导入不会重复计入</p></div></div>
    <div class="table-region" role="region" aria-label="示例文件下载表" tabindex="0">
      <el-table :data="EXAMPLE_FILES">
        <el-table-column label="虚拟渠道" width="160"><template #default="{ row }"><span class="channel-name">{{ CHANNEL_PROFILES[row.channelCode as keyof typeof CHANNEL_PROFILES].name }}</span></template></el-table-column>
        <el-table-column label="文件类型" width="140"><template #default="{ row }"><el-tag effect="plain" :type="row.kind === 'order' ? 'primary' : 'success'">{{ row.kind === 'order' ? '订单明细' : '结算账单' }}</el-tag></template></el-table-column>
        <el-table-column label="文件名" min-width="280"><template #default="{ row }">{{ row.fileName }}</template></el-table-column>
        <el-table-column label="下载" width="190" align="center">
          <template #default="{ row }"><div class="download-links"><a :href="exampleFileUrl(row.fileName)" download><el-icon><Download /></el-icon>CSV</a><a :href="exampleFileUrl(xlsxName(row.fileName))" download><el-icon><Download /></el-icon>XLSX</a></div></template>
        </el-table-column>
      </el-table>
    </div>
  </section>

  <section class="content-card history-card">
    <div class="card-heading"><div><h2>导入记录</h2><p>按文件 SHA-256 指纹去重，同渠道同订单号的重复行也不会重复计入</p></div></div>
    <div class="table-region" role="region" aria-label="文件导入记录表" tabindex="0">
      <el-table :data="sortedReceipts" empty-text="暂无导入记录，请点击右上角导入文件">
        <el-table-column prop="fileName" label="文件名" min-width="260" />
        <el-table-column label="渠道" width="130"><template #default="{ row }">{{ CHANNEL_PROFILES[row.channelCode as keyof typeof CHANNEL_PROFILES].name }}</template></el-table-column>
        <el-table-column label="类型" width="110"><template #default="{ row }">{{ row.kind === 'order' ? '订单明细' : '结算账单' }}</template></el-table-column>
        <el-table-column prop="importedCount" label="计入行数" width="100" align="right" />
        <el-table-column prop="duplicateRowCount" label="重复行" width="90" align="right" />
        <el-table-column prop="issueCount" label="未计入问题行" width="120" align="right" />
        <el-table-column label="文件指纹" min-width="160"><template #default="{ row }"><code class="fingerprint">{{ row.fingerprint.slice(0, 12) }}…</code></template></el-table-column>
      </el-table>
    </div>
  </section>
</template>
