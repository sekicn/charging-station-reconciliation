<script setup lang="ts">
import { Check, Close, Right } from '@element-plus/icons-vue'
</script>

<template>
  <section class="page-heading"><div><h1>数据口径</h1><p>统一理解字段、匹配范围与对账状态，避免跨渠道或跨日期误判。</p></div></section>

  <div class="guide-grid">
    <section class="content-card guide-card">
      <div class="card-heading"><div><h2>金额计算</h2><p>所有金额在计算中统一转换为整数分</p></div></div>
      <div class="guide-formula"><span>订单应结</span><strong>=</strong><strong>订单实付</strong><strong>−</strong><strong>渠道服务费</strong></div>
      <div class="guide-formula"><span>金额差异</span><strong>=</strong><strong>账单实结</strong><strong>−</strong><strong>订单应结</strong></div>
      <div class="example-equation"><span>内置差异记录</span><p>订单实付 50.00 元 − 渠道服务费 3.00 元 = 应结 47.00 元</p><p>账单实结 45.00 元 − 应结 47.00 元 = −2.00 元</p><strong>显示：少结 2.00 元</strong></div>
      <el-alert type="warning" show-icon :closable="false" title="实结仅指结算单金额，不等同于银行实收；差异不自动判定为平台错账。" />
    </section>

    <section class="content-card guide-card">
      <div class="card-heading"><div><h2>匹配边界</h2><p>先限定渠道，再匹配渠道订单号</p></div></div>
      <div class="match-key"><span>渠道编码</span><el-icon><Right /></el-icon><span>渠道订单号</span><el-icon><Right /></el-icon><strong>渠道内逐笔匹配</strong></div>
      <ul class="business-list">
        <li><el-icon class="success"><Check /></el-icon><div><strong>允许</strong><span>星集订单与星集账单、启行订单与启行账单分别匹配。</span></div></li>
        <li><el-icon class="danger"><Close /></el-icon><div><strong>禁止</strong><span>即使订单号相同，也不拿星集订单与启行账单互相对账。</span></div></li>
      </ul>
    </section>
  </div>

  <section class="content-card status-guide">
    <div class="card-heading"><div><h2>对账状态</h2><p>待结算单独列示，未到结算日不计入差异</p></div></div>
    <div class="status-guide-grid">
      <article><span class="guide-status success"></span><h3>已对平</h3><p>同渠道订单与结算记录匹配，且账单实结等于订单应结。</p></article>
      <article><span class="guide-status danger"></span><h3>金额有差异</h3><p>两侧记录已匹配，但账单实结与订单应结不相等，显示多结或少结。</p></article>
      <article><span class="guide-status info"></span><h3>待结算</h3><p>订单存在而当前未收到同渠道结算记录。未到结算日不误报为异常。</p></article>
      <article><span class="guide-status danger"></span><h3>缺订单</h3><p>结算账单存在，但同渠道内找不到对应渠道订单号的订单。</p></article>
    </div>
  </section>

  <section class="content-card import-rules">
    <div class="card-heading"><div><h2>导入与计数规则</h2><p>问题行不进入对账，文件去重与业务行去重分别处理</p></div></div>
    <ol class="rule-steps"><li><span>1</span><div><strong>字段映射</strong><p>根据渠道选择订单明细或结算账单，核对源表头与统一业务字段。</p></div></li><li><span>2</span><div><strong>格式校验</strong><p>缺失必填值、金额或日期格式错误、未知场站编码、文件内重复行均明确提示。</p></div></li><li><span>3</span><div><strong>文件去重</strong><p>按文件内容的 SHA-256 指纹登记，同一文件再次导入不会重复计入。</p></div></li><li><span>4</span><div><strong>业务行去重</strong><p>同渠道、同单据类型、同渠道订单号只保留首次计入的记录。</p></div></li></ol>
  </section>
</template>
