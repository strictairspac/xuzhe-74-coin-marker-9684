<script setup lang="ts">
import type { PlateKind } from '../domain/rubbingArchive'

withDefaults(defineProps<{ kind: PlateKind; label?: string }>(), {
  label: '旧拓本燕尾纹样',
})

/** 固定的拓纸颗粒位置，避免每次渲染闪烁 */
const grains = [
  [18, 26, 1.4], [34, 18, 1], [168, 24, 1.6], [182, 58, 1.1], [22, 160, 1.2],
  [40, 182, 1.7], [160, 178, 1.2], [184, 150, 1.5], [100, 20, 1], [60, 170, 0.9],
  [140, 168, 1.1], [12, 96, 1.3], [188, 104, 1], [70, 30, 0.9], [132, 34, 1.2],
]
</script>

<template>
  <svg class="rubbing-plate" viewBox="0 0 200 200" role="img" :aria-label="label" :data-plate-kind="kind">
    <rect width="200" height="200" rx="4" fill="#2a251d" />
    <g fill="#efe4c8" opacity="0.16">
      <circle v-for="(grain, index) in grains" :key="index" :cx="grain[0]" :cy="grain[1]" :r="grain[2]" />
    </g>
    <circle cx="100" cy="104" r="76" fill="none" stroke="#ece0c2" stroke-width="3" opacity="0.92" />
    <circle cx="100" cy="104" r="68" fill="none" stroke="#ece0c2" stroke-width="1" opacity="0.4" />
    <rect x="89" y="93" width="22" height="22" fill="#2a251d" stroke="#ece0c2" stroke-width="2" />

    <!-- 甲本·上翘：双尖上扬 -->
    <g v-if="kind === 'upturned'" fill="none" stroke="#f4ead2" stroke-width="5.5" stroke-linecap="round" stroke-linejoin="round">
      <path d="M100 86 C 87 84, 71 76, 55 52" />
      <path d="M100 86 C113 84,129 76,145 52" />
      <path d="M100 86 L100 92" />
      <path d="M84 90 Q100 98 116 90" stroke-width="4" opacity="0.85" />
      <path d="M55 52 l-7 -3 M145 52 l7 -3" stroke-width="4" />
    </g>

    <!-- 甲本·平腰：腰部平展、双尖与腰同高 -->
    <g v-else-if="kind === 'flat'" fill="none" stroke="#f4ead2" stroke-width="5.5" stroke-linecap="round" stroke-linejoin="round">
      <path d="M52 80 H148" />
      <path d="M100 80 L100 92" />
      <path d="M60 80 v-8 M140 80 v-8" stroke-width="4" />
      <path d="M82 90 H118" stroke-width="4" opacity="0.85" />
    </g>

    <!-- 乙本·深腹：旧称燕尾，腹深尾敛 -->
    <g v-else-if="kind === 'deep'" fill="none" stroke="#f4ead2" stroke-width="5.5" stroke-linecap="round" stroke-linejoin="round">
      <path d="M100 64 C 84 68, 62 88, 54 124" />
      <path d="M100 64 C116 68,138 88,146 124" />
      <path d="M70 104 Q100 134 130 104" stroke-width="4.5" opacity="0.9" />
      <path d="M100 64 L100 88" stroke-width="4" opacity="0.8" />
    </g>

    <!-- 第三片：仅剩旧签的通用燕尾，虚线表示新版归属未判定 -->
    <g v-else fill="none" stroke="#f4ead2" stroke-width="5" stroke-linecap="round" stroke-linejoin="round" stroke-dasharray="7 6" opacity="0.9">
      <path d="M100 82 L58 62" />
      <path d="M100 82 L142 62" />
      <path d="M100 82 L100 92" />
    </g>

    <rect x="6" y="6" width="188" height="188" rx="3" fill="none" stroke="#ece0c2" stroke-width="1" opacity="0.25" />
  </svg>
</template>

<style scoped>
.rubbing-plate { display: block; width: 100%; height: auto; border-radius: 3px; }
</style>
