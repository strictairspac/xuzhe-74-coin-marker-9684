<script setup lang="ts">
import { onBeforeUnmount, onMounted } from 'vue'
import type { CallItem } from '../domain/rubbingArchive'
import { inclusionRoleLabel } from '../domain/rubbingArchive'
import RubbingPlate from './RubbingPlate.vue'

const props = defineProps<{ item: CallItem | null }>()
const emit = defineEmits<{ close: [] }>()

function onKeydown(event: KeyboardEvent) {
  if (event.key === 'Escape') emit('close')
}
onMounted(() => window.addEventListener('keydown', onKeydown))
onBeforeUnmount(() => window.removeEventListener('keydown', onKeydown))

function toneOf(role: CallItem['role']): 'good' | 'warn' | 'neutral' {
  if (role === 'confirmed' || role === 'alias-canonical') return 'good'
  if (role === 'legacy-candidate') return 'warn'
  return 'neutral'
}
</script>

<template>
  <div v-if="props.item" class="plate-layer" data-testid="plate-dialog" @click.self="emit('close')">
    <section class="plate-dialog" role="dialog" aria-modal="true" aria-labelledby="plate-dialog-title">
      <div class="editor-title">
        <div>
          <h2 id="plate-dialog-title">{{ props.item.sheet.serial }} · 调片</h2>
          <p class="plate-dialog-sub">{{ props.item.sheet.title }}</p>
        </div>
        <AppButton @click="emit('close')">关闭</AppButton>
      </div>
      <div class="plate-dialog-grid">
        <figure class="plate-figure">
          <RubbingPlate :kind="props.item.sheet.plate" :label="props.item.sheet.title" />
          <figcaption>拓片纹样示意（按版名口径绘制）· {{ props.item.sheet.id }}</figcaption>
        </figure>
        <dl class="plate-meta">
          <div><dt>本别</dt><dd>{{ props.item.sheet.copy }}</dd></div>
          <div><dt>旧签</dt><dd>「{{ props.item.sheet.oldLabel }}」</dd></div>
          <div>
            <dt>已定版名</dt>
            <dd>
              <StatusPill :tone="props.item.sheet.settledEdition ? 'good' : 'warn'">
                {{ props.item.sheet.settledEdition ?? '无 · 仅剩旧签' }}
              </StatusPill>
            </dd>
          </div>
          <div><dt>名单角色</dt><dd><StatusPill :tone="toneOf(props.item.role)">{{ inclusionRoleLabel[props.item.role] }}</StatusPill></dd></div>
          <div v-if="props.item.sheet.editionEvidence"><dt>定版依据</dt><dd>{{ props.item.sheet.editionEvidence }}</dd></div>
          <div>
            <dt>入选依据</dt>
            <dd class="basis-text">{{ props.item.basis }}</dd>
          </div>
          <div>
            <dt>版名链</dt>
            <dd class="lineage">{{ props.item.lineage.join(' → ') }}</dd>
          </div>
          <div>
            <dt>出处</dt>
            <dd>
              <ul class="provenance-list">
                <li v-for="(entry, index) in props.item.sheet.provenance" :key="index">
                  {{ entry.source }}<small v-if="entry.via">（{{ entry.via }}）</small>
                  <span v-if="entry.detail" class="provenance-detail">{{ entry.detail }}</span>
                </li>
              </ul>
              <p v-if="props.item.sheet.heterodoxNames?.length" class="heterodox">
                晚到旧签异说：{{ props.item.sheet.heterodoxNames.join('、') }}（已定版名未改，仅存档）
              </p>
            </dd>
          </div>
          <div v-if="props.item.sheet.remark"><dt>备注</dt><dd>{{ props.item.sheet.remark }}</dd></div>
        </dl>
      </div>
    </section>
  </div>
</template>
