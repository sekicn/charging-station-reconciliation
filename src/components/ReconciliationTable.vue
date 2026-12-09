<script setup lang="ts">
import { CHANNEL_PROFILES } from '../domain/channelMapping'
import { getStationName } from '../domain/directory'
import { formatMoney } from '../domain/money'
import { STATUS_LABELS, STATUS_TAG_TYPES } from '../domain/status'
import type { ReconciliationRow } from '../domain/types'

defineProps<{ rows: ReconciliationRow[] }>()
const emit = defineEmits<{ showDetail: [row: ReconciliationRow] }>()

function nullableMoney(value: number | null): string {
  return value === null ? '—' : formatMoney(value)
}
</script>

<template>
  <div class="table-region" role="region" aria-label="渠道对账明细表，可横向滚动" tabindex="0">
    <el-table :data="rows" row-key="key" class="reconciliation-table" empty-text="当前筛选条件下暂无对账记录">
      <el-table-column label="渠道 / 渠道订单号" min-width="220" fixed="left">
        <template #default="{ row }">
          <div class="order-cell">
            <span class="channel-name">{{ CHANNEL_PROFILES[row.channelCode as keyof typeof CHANNEL_PROFILES].name }}</span>
            <strong>{{ row.channelOrderNo }}</strong>
          </div>
        </template>
      </el-table-column>
      <el-table-column label="场站" min-width="140">
        <template #default="{ row }">{{ getStationName(row.stationCode) }}</template>
      </el-table-column>
      <el-table-column label="业务日期" width="124">
        <template #default="{ row }">
          <div class="date-cell">{{ row.occurredOn ?? row.settlement?.settledOn }}<span v-if="!row.occurredOn">账单结算日</span></div>
        </template>
      </el-table-column>
      <el-table-column label="应结（元）" width="122" align="right">
        <template #default="{ row }"><span class="money-cell">{{ nullableMoney(row.expectedAmountCents) }}</span></template>
      </el-table-column>
      <el-table-column label="实结（元）" width="122" align="right">
        <template #default="{ row }"><span class="money-cell">{{ nullableMoney(row.settledAmountCents) }}</span></template>
      </el-table-column>
      <el-table-column label="差异" width="130" align="right">
        <template #default="{ row }">
          <strong v-if="row.differenceCents !== null" :class="row.differenceCents < 0 ? 'text-danger' : 'text-warning'" class="money-cell">{{ row.differenceLabel }}</strong>
          <span v-else class="text-muted">—</span>
        </template>
      </el-table-column>
      <el-table-column label="对账状态" width="142">
        <template #default="{ row }">
          <el-tag :type="STATUS_TAG_TYPES[row.status as keyof typeof STATUS_TAG_TYPES]" effect="light" size="small">{{ STATUS_LABELS[row.status as keyof typeof STATUS_LABELS] }}</el-tag>
          <div v-if="row.status === 'pending_settlement'" class="due-note">{{ row.isBeforeSettlementDue ? '结算日' : '应结日' }} {{ row.settlementDueOn }}</div>
        </template>
      </el-table-column>
      <el-table-column label="操作" width="86" fixed="right" align="center">
        <template #default="{ row }"><el-button type="primary" link @click="emit('showDetail', row)">查看</el-button></template>
      </el-table-column>
    </el-table>
  </div>
</template>
