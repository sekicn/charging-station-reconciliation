<script setup lang="ts">
import { computed } from 'vue'
import { CHANNEL_PROFILES } from '../domain/channelMapping'
import { getStationName } from '../domain/directory'
import { formatMoney } from '../domain/money'
import { STATUS_LABELS, STATUS_TAG_TYPES } from '../domain/status'
import type { ReconciliationRow } from '../domain/types'

const visible = defineModel<boolean>({ default: false })
const props = defineProps<{ row: ReconciliationRow | null }>()

const orderEntries = computed(() => Object.entries(props.row?.order?.raw ?? {}))
const settlementEntries = computed(() => Object.entries(props.row?.settlement?.raw ?? {}))
</script>

<template>
  <el-dialog v-model="visible" width="1080px" class="difference-dialog" destroy-on-close>
    <template #header>
      <div v-if="row" class="dialog-heading">
        <div><span class="eyebrow">对账追溯</span><h2>{{ row.channelOrderNo }}</h2></div>
        <el-tag :type="STATUS_TAG_TYPES[row.status]" size="large">{{ STATUS_LABELS[row.status] }}</el-tag>
      </div>
    </template>

    <template v-if="row">
      <div class="record-context">
        <span>{{ CHANNEL_PROFILES[row.channelCode].name }}</span><i></i><span>{{ getStationName(row.stationCode) }}</span><i></i><span>业务日期 {{ row.occurredOn ?? row.settlement?.settledOn }}</span>
      </div>

      <el-alert type="warning" :closable="false" show-icon class="reconciliation-disclaimer">
        <template #title>「实结」仅指结算单金额，不等同于银行实收。差异需要结合渠道账单与合同口径人工核查，不自动判定为平台错账。</template>
      </el-alert>

      <section v-if="row.order" class="calculation-section" aria-labelledby="calculation-title">
        <h3 id="calculation-title">计算过程</h3>
        <div class="calculation-flow">
          <div class="calculation-item"><span>订单实付</span><strong>¥ {{ formatMoney(row.order.paidAmountCents) }}</strong><small>原订单行金额</small></div>
          <span class="calculation-operator">−</span>
          <div class="calculation-item"><span>渠道服务费</span><strong>¥ {{ formatMoney(row.order.serviceFeeCents) }}</strong><small>合同口径扣减</small></div>
          <span class="calculation-operator">=</span>
          <div class="calculation-item expected"><span>订单应结</span><strong>¥ {{ formatMoney(row.expectedAmountCents ?? 0) }}</strong><small>实付 − 服务费</small></div>
          <div class="calculation-divider"></div>
          <div class="calculation-item"><span>账单实结</span><strong>{{ row.settledAmountCents === null ? '待账单' : `¥ ${formatMoney(row.settledAmountCents)}` }}</strong><small>同渠道结算单金额</small></div>
          <div class="calculation-item difference" :class="{ neutral: row.differenceCents === null || row.differenceCents === 0 }"><span>实结 − 应结</span><strong>{{ row.differenceLabel }}</strong><small>{{ row.differenceCents === null ? '尚未形成金额差异' : row.differenceCents === 0 ? '两侧金额一致' : '差额需人工核查' }}</small></div>
        </div>
        <div v-if="row.settlement" class="calculation-equation">
          {{ formatMoney(row.order.paidAmountCents) }} − {{ formatMoney(row.order.serviceFeeCents) }} = {{ formatMoney(row.expectedAmountCents ?? 0) }}；{{ formatMoney(row.settledAmountCents ?? 0) }} − {{ formatMoney(row.expectedAmountCents ?? 0) }} = {{ formatMoney(row.differenceCents ?? 0) }}，即{{ row.differenceLabel }}。
        </div>
        <div v-else class="calculation-equation neutral">同渠道暂无结算记录，应结算日期为 {{ row.settlementDueOn }}，当前列为待结算，不计入差异。</div>
      </section>

      <div class="raw-record-grid">
        <section class="raw-record-card">
          <div class="raw-record-heading"><div><span class="record-tag order">订单</span><h3>原订单行</h3></div><span v-if="row.order">第 {{ row.order.sourceRowNumber }} 行</span></div>
          <template v-if="row.order">
            <div class="source-file">{{ row.order.sourceFileName }}</div>
            <dl class="raw-values"><div v-for="([key, value]) in orderEntries" :key="key"><dt>{{ key }}</dt><dd>{{ value || '—' }}</dd></div></dl>
          </template>
          <el-empty v-else description="未找到同渠道、同订单号的订单行" :image-size="72" />
        </section>

        <section class="raw-record-card">
          <div class="raw-record-heading"><div><span class="record-tag settlement">账单</span><h3>原结算行</h3></div><span v-if="row.settlement">第 {{ row.settlement.sourceRowNumber }} 行</span></div>
          <template v-if="row.settlement">
            <div class="source-file">{{ row.settlement.sourceFileName }}</div>
            <dl class="raw-values"><div v-for="([key, value]) in settlementEntries" :key="key"><dt>{{ key }}</dt><dd>{{ value || '—' }}</dd></div></dl>
          </template>
          <el-empty v-else description="未找到同渠道、同订单号的结算行" :image-size="72" />
        </section>
      </div>

      <footer class="trace-footer"><span>匹配键：{{ row.channelCode }} + {{ row.channelOrderNo }}</span><span>金额计算使用整数分</span></footer>
    </template>
    <template #footer><el-button type="primary" @click="visible = false">关闭</el-button></template>
  </el-dialog>
</template>
