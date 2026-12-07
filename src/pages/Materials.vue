<script setup lang="ts">
import { computed, ref } from 'vue'
import SectionHead from '../components/SectionHead.vue'
import RubbingPlate from '../components/RubbingPlate.vue'
import PlateDialog from '../components/PlateDialog.vue'
import { useArchive, archiveWorkspace } from '../store'
import { rowTime } from '../core/workspace'
import {
  buildCallList,
  diagnoseSplitIndex,
  editionTaxonomy,
  inclusionRoleLabel,
  listManifest,
  manifestText,
} from '../domain/rubbingArchive'
import type { CallItem, CopyName, Scope } from '../domain/rubbingArchive'

const archive = useArchive()

const scopeOptions: { value: Scope; label: string }[] = [
  { value: '甲本', label: '甲本' },
  { value: '乙本', label: '乙本' },
  { value: '全部', label: '全部本' },
]
// 页面打开即定下本次任务的 canonical 名单：甲本搜「上翘」
const scope = ref<Scope>('甲本')
const query = ref('上翘')

interface Chip {
  testid: string
  label: string
  query: string
  scope: Scope
}
const chips: Chip[] = [
  { testid: 'chip-jia-shangqiao', label: '甲本 · 上翘名单', query: '上翘', scope: '甲本' },
  { testid: 'chip-jia-yanwei', label: '甲本 · 燕尾（找齐三张）', query: '燕尾', scope: '甲本' },
  { testid: 'chip-jia-pingyao', label: '甲本 · 平腰', query: '平腰', scope: '甲本' },
  { testid: 'chip-yi-yanwei', label: '乙本 · 燕尾（专指深腹）', query: '燕尾', scope: '乙本' },
]

const list = computed(() =>
  buildCallList(query.value, scope.value, { sheets: archive.state.sheets, split: archive.state.split }),
)
const diagnostic = computed(() => diagnoseSplitIndex(archive.state))
const taxonomyGroups = computed(() =>
  (['甲本', '乙本'] as CopyName[]).map((copy) => ({
    copy,
    nodes: editionTaxonomy.filter((node) => node.copy === copy),
  })),
)
const latestJournal = computed(() => [...archive.state.split.journal].reverse().slice(0, 4))

const resultSummary = computed(() => {
  const current = list.value
  const counts: string[] = []
  const roleCount = (role: CallItem['role']) => current.items.filter((item) => item.role === role).length
  const confirmed = roleCount('confirmed')
  const candidates = roleCount('legacy-candidate')
  const alias = roleCount('alias-canonical')
  const indexed = roleCount('index-member')
  if (confirmed) counts.push(`已定版 ${confirmed} 张`)
  if (candidates) counts.push(`旧签候选待核 ${candidates} 张`)
  if (alias) counts.push(`旧称同版 ${alias} 张`)
  if (indexed) counts.push(`旧版索引归并 ${indexed} 张`)
  return `${current.heading}；名单共 ${current.items.length} 张（${counts.join('、') || '无'}），另列不纳入 ${current.excluded.length} 张。`
})

const listRegion = ref<HTMLElement>()
function scrollToList() {
  listRegion.value?.scrollIntoView({ behavior: 'smooth', block: 'start' })
}
function applyChip(chip: Chip) {
  scope.value = chip.scope
  query.value = chip.query
  scrollToList()
}
function runSearch() {
  scrollToList()
}

function roleTone(role: CallItem['role']): 'good' | 'warn' | 'neutral' {
  if (role === 'confirmed' || role === 'alias-canonical') return 'good'
  if (role === 'legacy-candidate') return 'warn'
  return 'neutral'
}

/* 调片详情 */
const activeId = ref<string | null>(null)
const activeItem = computed<CallItem | null>(() => list.value.items.find((item) => item.sheet.id === activeId.value) ?? null)
function openPlate(item: CallItem) {
  activeId.value = item.sheet.id
}

/* 名单复制 / 导出 */
const copyNote = ref('')
async function copyList() {
  const text = manifestText(list.value)
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text)
    } else {
      const textarea = document.createElement('textarea')
      textarea.value = text
      document.body.append(textarea)
      textarea.select()
      document.execCommand('copy')
      textarea.remove()
    }
    copyNote.value = '名单全文（含每张入选依据与不纳入说明）已复制，校稿与装盒可照同一份。'
  } catch {
    copyNote.value = '复制失败，请改用「导出名单 JSON」。'
  }
}
function exportList() {
  const manifest = listManifest(list.value)
  const blob = new Blob([JSON.stringify(manifest, null, 2)], { type: 'application/json;charset=utf-8' })
  const url = URL.createObjectURL(blob)
  const anchor = document.createElement('a')
  anchor.href = url
  anchor.download = `调片名单-${list.value.scope}-${list.value.resolvedQuery || '全部'}.json`
  document.body.append(anchor)
  anchor.click()
  anchor.remove()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
  copyNote.value = '名单 JSON 已导出，内含片号、入选依据、出处与不纳入理由。'
}

/* 拆名中断 / 恢复 */
const indexNote = ref('')
function interruptSplit() {
  const error = archiveWorkspace.interruptSplit()
  indexNote.value = error || '已模拟拆名中断：旧版索引原样保留，查甲本「燕尾」仍能找齐三张。'
}
function recoverSplit() {
  const error = archiveWorkspace.recoverSplit()
  indexNote.value = error || '已恢复拆名并重建索引：合并去重后每片只列一次。'
}
function resetDemo() {
  const error = archiveWorkspace.resetDemo()
  indexNote.value = error || '已恢复初始名册与拆名索引。'
  lateFeedback.value = ''
}

/* 晚到旧签补录 */
const lateSheetId = ref('JIA-YW-03')
const lateProvenance = ref('晚到旧签一条：民国年间济南旧拓铺散出，原夹于甲本燕尾册第三叶，签背有铺号墨印。')
const lateOldText = ref('燕尾')
const lateClaim = ref('')
const lateFeedback = ref('')
const lateTone = ref<'good' | 'warn'>('good')

function submitLate() {
  const result = archiveWorkspace.submitLateLabel({
    sheetId: lateSheetId.value,
    provenance: lateProvenance.value,
    oldLabelText: lateOldText.value,
    claimedEdition: lateClaim.value || null,
  })
  lateFeedback.value = result.notice
  lateTone.value = result.ok && result.record?.outcome === 'name-protected' ? 'warn' : 'good'
  if (result.ok) lateClaim.value = ''
}
function fillExample(kind: 'third-source' | 'first-conflict') {
  if (kind === 'third-source') {
    lateSheetId.value = 'JIA-YW-03'
    lateProvenance.value = '晚到旧签一条：民国年间济南旧拓铺散出，原夹于甲本燕尾册第三叶，签背有铺号墨印。'
    lateOldText.value = '燕尾'
    lateClaim.value = ''
  } else {
    lateSheetId.value = 'JIA-YW-01'
    lateProvenance.value = '晚到旧签附条：称第1片为「平腰」，条尾钤旧拓铺戳记。'
    lateOldText.value = '燕尾'
    lateClaim.value = '平腰'
  }
  submitLate()
}
</script>

<template>
  <main data-testid="materials-page">
    <SectionHead title="旧拓本资料调片" hint="按旧拓本的版名调片：先定本别（甲本/乙本），再查版名或旧签。名单逐张注明入选依据，校稿员搜片与库员装盒照同一份名单，多取一张即可能装错。" />

    <section class="panel mat-search" data-testid="materials-search-panel">
      <form class="mat-search-grid" @submit.prevent="runSearch">
        <label class="field mat-scope">
          <span>本别（旧拓本）</span>
          <select v-model="scope" data-testid="edition-scope" aria-label="选择旧拓本本别">
            <option v-for="option in scopeOptions" :key="option.value" :value="option.value">{{ option.label }}</option>
          </select>
        </label>
        <label class="field mat-query">
          <span>按版名调片</span>
          <input v-model="query" type="search" data-testid="edition-query" aria-label="输入旧拓本版名或旧签"
            placeholder="输入版名或旧签：上翘 / 平腰 / 燕尾 / 深腹" />
        </label>
        <AppButton primary type="submit" class="mat-search-btn" data-testid="edition-search">调片</AppButton>
      </form>
      <div class="chip-row" data-testid="edition-chips" aria-label="常用版名查询">
        <button v-for="chip in chips" :key="chip.testid" type="button" class="chip" :data-testid="chip.testid" @click="applyChip(chip)">
          {{ chip.label }}
        </button>
      </div>
      <p class="mat-rule">
        名单口径：搜甲本拆出的子版「上翘」时，纳入<strong>已定版「上翘」的片</strong>与<strong>只剩甲本旧签「燕尾」、归属未判的候选片</strong>；
        已定兄弟版「平腰」的片一律不纳入。查甲本「燕尾」仍经旧版索引找齐三张；乙本「燕尾」仍专指「深腹」。
        拆名中断保留旧版索引，恢复后每片只列一次；晚到的旧签记录可补出处，不能改掉已定版名。
      </p>
    </section>

    <div class="materials-grid">
      <section class="panel mat-results" ref="listRegion" data-testid="materials-list-panel">
        <div class="mat-results-head">
          <div>
            <h2>调片名单</h2>
            <p class="mat-heading" data-testid="list-heading">{{ list.heading }}</p>
          </div>
          <div class="actions">
            <AppButton class="small-button" data-testid="copy-list" @click="copyList">复制名单</AppButton>
            <AppButton primary class="small-button" data-testid="export-list" @click="exportList">导出名单 JSON</AppButton>
          </div>
        </div>
        <p class="mat-summary" data-testid="result-summary">{{ resultSummary }}</p>
        <p v-if="copyNote" class="mat-note" role="status" data-testid="copy-note">{{ copyNote }}</p>

        <div v-if="!list.items.length" class="empty" data-testid="empty-list">
          没有按该版名命中的片。可切换本别，或改查旧称「燕尾」、规范版名「深腹」。
        </div>

        <ol class="call-list" data-testid="call-list">
          <li v-for="item in list.items" :key="item.sheet.id" class="call-row" data-testid="call-row" :data-sheet-id="item.sheet.id">
            <button type="button" class="call-plate-btn" data-testid="plate-thumb"
              :aria-label="`调片查看 ${item.sheet.serial}`" @click="openPlate(item)">
              <RubbingPlate :kind="item.sheet.plate" :label="item.sheet.title" />
            </button>
            <div class="call-body">
              <div class="call-title-row">
                <h3>{{ item.sheet.serial }}</h3>
                <StatusPill :tone="roleTone(item.role)">{{ inclusionRoleLabel[item.role] }}</StatusPill>
                <span class="copy-tag">{{ item.sheet.copy }}</span>
              </div>
              <p class="call-title">{{ item.sheet.title }}</p>
              <p class="call-chain">版名链：{{ item.lineage.join(' → ') }}</p>
              <p class="basis" data-testid="inclusion-basis"><strong>入选依据：</strong>{{ item.basis }}</p>
              <p v-if="item.sheet.heterodoxNames?.length" class="heterodox-line" data-testid="heterodox-note">
                晚到旧签异说「{{ item.sheet.heterodoxNames.join('、') }}」仅存档，已定版名「{{ item.sheet.settledEdition }}」未改。
              </p>
              <p class="provenance-line">
                <strong>出处：</strong>{{ item.sheet.provenance.map((entry) => entry.source).join('；') || '暂无出处记录' }}
              </p>
              <div class="call-actions">
                <AppButton class="small-button" data-testid="open-plate-row" @click="openPlate(item)">调片查看</AppButton>
              </div>
            </div>
          </li>
        </ol>

        <div v-if="list.excluded.length" class="excluded-block" data-testid="excluded-list">
          <h3>未纳入本名单（多取一张就可能装错）</h3>
          <ul>
            <li v-for="excluded in list.excluded" :key="excluded.sheetId" data-testid="excluded-row" :data-sheet-id="excluded.sheetId">
              <strong>{{ excluded.serial }}</strong>（{{ excluded.sheetId }}）：{{ excluded.reason }}
            </li>
          </ul>
        </div>
      </section>

      <aside class="mat-side">
        <section class="panel index-panel" data-testid="index-panel">
          <div class="panel-head">
            <h2>版名索引 · 拆名状态</h2>
            <StatusPill :tone="diagnostic.phase === 'done' ? 'good' : 'warn'" data-testid="split-status">
              {{ diagnostic.phase === 'done' ? '拆名已恢复 · 索引完整' : '拆名中断 · 旧版索引保留' }}
            </StatusPill>
          </div>

          <div class="taxonomy" data-testid="taxonomy">
            <div v-for="group in taxonomyGroups" :key="group.copy" class="tax-group" :data-copy="group.copy">
              <h3 class="tax-copy">{{ group.copy }}</h3>
              <ul class="tax-nodes">
                <li v-for="node in group.nodes" :key="node.name" class="tax-node" :data-role="node.role">
                  <div class="tax-name-row">
                    <strong>{{ node.name }}</strong>
                    <StatusPill v-if="node.role === 'split-parent'" tone="warn">拆名父版</StatusPill>
                    <StatusPill v-else-if="node.role === 'split-child'" tone="good">拆出新版</StatusPill>
                    <StatusPill v-else tone="good">规范版名</StatusPill>
                  </div>
                  <p class="tax-note">{{ node.note }}</p>
                  <div v-if="node.aliases.filter((alias) => alias !== node.name).length" class="tax-tags">
                    旧称/旧签：
                    <span v-for="alias in node.aliases.filter((alias) => alias !== node.name)" :key="alias" class="alias-chip">{{ alias }}</span>
                  </div>
                  <div v-if="node.children?.length" class="tax-tags">
                    拆为：
                    <span v-for="child in node.children" :key="child" class="child-chip">{{ child }}</span>
                  </div>
                </li>
              </ul>
            </div>
          </div>

          <p class="index-check" data-testid="index-check">
            索引自检「{{ diagnostic.key }}」：旧版快照 {{ diagnostic.preservedCount }} 片 · 重建索引 {{ diagnostic.rebuiltCount }} 片 ·
            合并去重后 {{ diagnostic.uniqueCount }} 片（恢复后每片只列一次）
          </p>

          <div class="actions split-actions">
            <AppButton class="small-button" data-testid="split-interrupt" @click="interruptSplit">模拟拆名中断</AppButton>
            <AppButton primary class="small-button" data-testid="split-recover" @click="recoverSplit">恢复并重建索引</AppButton>
            <AppButton class="small-button" data-testid="split-reset" @click="resetDemo">复位演示名册</AppButton>
          </div>
          <p v-if="indexNote" class="mat-note" role="status" data-testid="index-note">{{ indexNote }}</p>

          <ol class="journal" data-testid="split-journal">
            <li v-for="(entry, index) in latestJournal" :key="index">
              <small>{{ rowTime(entry.at) }}</small>
              <span>{{ entry.text }}</span>
            </li>
          </ol>
        </section>

        <section class="panel late-panel" data-testid="late-panel">
          <h2>晚到旧签补录</h2>
          <p>晚到的旧签记录可以补出处、把异说存档；<strong>不能改掉已定版名</strong>。</p>
          <form class="form-grid" data-testid="late-form" @submit.prevent="submitLate">
            <label class="field">
              <span>对应片</span>
              <select v-model="lateSheetId" data-testid="late-sheet">
                <option v-for="sheet in archive.state.sheets" :key="sheet.id" :value="sheet.id">
                  {{ sheet.serial }} · {{ sheet.settledEdition ? `已定版「${sheet.settledEdition}」` : `仅旧签「${sheet.oldLabel}」` }}
                </option>
              </select>
            </label>
            <label class="field">
              <span>补入出处</span>
              <textarea v-model="lateProvenance" rows="2" data-testid="late-provenance" placeholder="旧签来源、流传经过、藏地或铺号等" />
            </label>
            <div class="form-grid compact">
              <label class="field">
                <span>旧签文字</span>
                <input v-model="lateOldText" data-testid="late-oldtext" />
              </label>
              <label class="field">
                <span>旧签拟称版名（可选）</span>
                <select v-model="lateClaim" data-testid="late-claim">
                  <option value="">不填</option>
                  <option value="上翘">上翘</option>
                  <option value="平腰">平腰</option>
                  <option value="深腹">深腹</option>
                </select>
              </label>
            </div>
            <p class="late-feedback" :class="lateTone" role="status" data-testid="late-feedback">{{ lateFeedback || '登记后此处显示处理结果：补出处或保护已定版名。' }}</p>
            <div class="actions">
              <AppButton primary type="submit" data-testid="late-submit">登记补录</AppButton>
            </div>
            <div class="actions example-actions">
              <AppButton class="small-button" data-testid="late-example-source" @click="fillExample('third-source')">示例：为第三片补出处</AppButton>
              <AppButton class="small-button" data-testid="late-example-conflict" @click="fillExample('first-conflict')">示例：晚签异说不改定版</AppButton>
            </div>
          </form>

          <ul v-if="archive.state.lateRecords.length" class="late-records" data-testid="late-records">
            <li v-for="record in archive.state.lateRecords" :key="record.id" :data-outcome="record.outcome">
              <StatusPill :tone="record.outcome === 'name-protected' ? 'warn' : 'good'">
                {{ record.outcome === 'name-protected' ? '已定版名保护' : record.outcome === 'recorded-unresolved' ? '出处已补·仍待核' : '出处已补入' }}
              </StatusPill>
              <p>{{ record.notice }}</p>
              <small>{{ rowTime(record.receivedAt) }} · 片 {{ record.sheetId }}</small>
            </li>
          </ul>
        </section>
      </aside>
    </div>

    <PlateDialog :item="activeItem" @close="activeId = null" />
  </main>
</template>
