/**
 * 旧拓本资料：按旧拓本版名调片的索引与名单规则。
 *
 * 业务口径（见 MATERIALS_LIST.md）：
 * - 甲本「燕尾」已拆为「上翘」「平腰」两版：两片各已定版，第三片只剩旧签「燕尾」。
 * - 搜「上翘」要找齐可能漏校的片：定版「上翘」的片 + 仅凭甲本旧版父名「燕尾」
 *   挂着、尚未定新版的候选片；已定版「平腰」的片必须排除，否则库员多取一张就装错盒。
 * - 查甲本「燕尾」仍经旧版索引找齐三张，恢复重建后按片号去重，每片只列一次。
 * - 乙本「燕尾」是旧称，仍专指「深腹」，与甲本拆名后的两版互不相干。
 * - 晚到的旧签记录只能补出处（及异说存档），不能改掉已定版名。
 *
 * 本模块只含数据与纯函数，页面、存储控制器与外部校核脚本共用同一套口径。
 */

export type CopyName = '甲本' | '乙本'
export type Scope = CopyName | '全部'
export type PlateKind = 'upturned' | 'flat' | 'deep' | 'legacy'

/** 一片旧拓本（一张调片对象） */
export interface RubbingSheet {
  id: string
  /** 片号（展示用，稳定） */
  serial: string
  /** 所属旧拓本 */
  copy: CopyName
  title: string
  /** 调片缩略图纹样类型 */
  plate: PlateKind
  /** 旧签原文（拆名前的版名） */
  oldLabel: string
  /** 已定版名；null 表示只剩旧签、尚未定新版 */
  settledEdition: string | null
  /** 定版依据 */
  editionEvidence: string | null
  /** 出处记录（可由晚到旧签补入） */
  provenance: Provenance[]
  /** 晚到旧签带来的异说版名（只存档，不改定版） */
  heterodoxNames?: string[]
  remark?: string
}

export interface Provenance {
  source: string
  arrivedAt: string
  /** 记录来源，如「原盒旧签」「晚到旧签」 */
  via?: string
  detail?: string
}

export type LateLabelOutcome = 'provenance-added' | 'name-protected' | 'recorded-unresolved'

export interface LateLabelRecord {
  id: string
  sheetId: string
  receivedAt: string
  oldLabelText: string
  provenance: string
  /** 晚到旧签声称的版名（可能与已定版名冲突） */
  claimedEdition: string | null
  outcome: LateLabelOutcome
  notice: string
}

export interface LateLabelInput {
  id: string
  sheetId: string
  receivedAt: string
  oldLabelText: string
  provenance: string
  claimedEdition: string | null
}

export type SplitPhase = 'done' | 'interrupted'

export interface SplitJournalEntry {
  at: string
  kind: 'plan' | 'snapshot' | 'interrupt' | 'recover' | 'note'
  text: string
}

/** 甲本「燕尾」拆名的运行时索引状态 */
export interface SplitRuntime {
  copy: CopyName
  parent: string
  children: string[]
  phase: SplitPhase
  /**
   * 拆名前的旧版索引快照，键为 `${本}::${旧版名}`，值为片 id（有序）。
   * 拆名中断时原样保留、不删除；恢复重建后仍作为历史索引留存。
   */
  oldIndex: Record<string, string[]>
  interruptedAt: string | null
  recoveredAt: string | null
  journal: SplitJournalEntry[]
}

export interface ArchiveState {
  version: 1
  sheets: RubbingSheet[]
  split: SplitRuntime
  lateRecords: LateLabelRecord[]
  updatedAt: string
}

export type EditionNodeRole = 'split-parent' | 'split-child' | 'canonical'

export interface EditionNode {
  copy: CopyName
  /** 规范版名 */
  name: string
  role: EditionNodeRole
  /** 旧称/旧签（可与规范名同指，如乙本「燕尾」=「深腹」） */
  aliases: string[]
  parent?: string
  children?: string[]
  note: string
}

/** 版名谱系：本别隔离；甲本燕尾拆名，乙本燕尾专指深腹 */
export const editionTaxonomy: EditionNode[] = [
  {
    copy: '甲本',
    name: '燕尾',
    role: 'split-parent',
    children: ['上翘', '平腰'],
    aliases: ['燕尾'],
    note: '甲本旧版「燕尾」已拆为「上翘」「平腰」两版；拆名期间与恢复后均保留旧版索引，按旧名仍调齐全部三片。',
  },
  {
    copy: '甲本',
    name: '上翘',
    role: 'split-child',
    parent: '燕尾',
    aliases: [],
    note: '「燕尾」拆出的上翘版：燕尾双尖明显上翘。',
  },
  {
    copy: '甲本',
    name: '平腰',
    role: 'split-child',
    parent: '燕尾',
    aliases: [],
    note: '「燕尾」拆出的平腰版：燕尾腰部平展、双尖不外翘。',
  },
  {
    copy: '乙本',
    name: '深腹',
    role: 'canonical',
    aliases: ['燕尾'],
    note: '乙本未随甲本拆名：旧签「燕尾」是「深腹」的旧称，仍专指深腹一式，不与甲本上翘、平腰混同。',
  },
]

export const JIA_COPY: CopyName = '甲本'
export const YI_COPY: CopyName = '乙本'
export const SPLIT_PARENT = '燕尾'
export const JIA_CHILDREN = ['上翘', '平腰'] as const
export const YI_CANONICAL = '深腹'

/** 初始名册：甲本燕尾三片 + 乙本燕尾（深腹）一片 */
export const seedSheets: RubbingSheet[] = [
  {
    id: 'JIA-YW-01',
    serial: '甲·燕尾 第1片',
    copy: '甲本',
    title: '甲本燕尾拓片·上翘定版',
    plate: 'upturned',
    oldLabel: '燕尾',
    settledEdition: '上翘',
    editionEvidence: '新版版签已改定「上翘」：燕尾两尖上扬、腰线收而不平，与平腰一式可分。',
    provenance: [
      {
        source: '泉拓资料室旧拓本函套·甲本',
        arrivedAt: '2026-11-18T09:00:00+08:00',
        via: '原盒旧签',
        detail: '函面书签「甲本 燕尾」，片背另贴新版签「上翘」。',
      },
    ],
    remark: '校稿组已按新名完成定版复核。',
  },
  {
    id: 'JIA-YW-02',
    serial: '甲·燕尾 第2片',
    copy: '甲本',
    title: '甲本燕尾拓片·平腰定版',
    plate: 'flat',
    oldLabel: '燕尾',
    settledEdition: '平腰',
    editionEvidence: '新版版签已改定「平腰」：燕尾腰部平展、双尖与腰同高，不上翘。',
    provenance: [
      {
        source: '泉拓资料室旧拓本函套·甲本',
        arrivedAt: '2026-11-18T09:02:00+08:00',
        via: '原盒旧签',
        detail: '函面旧签「燕尾」，片背新版签「平腰」。',
      },
    ],
    remark: '校稿组已按新名完成定版复核。',
  },
  {
    id: 'JIA-YW-03',
    serial: '甲·燕尾 第3片',
    copy: '甲本',
    title: '甲本燕尾拓片·仅剩旧签',
    plate: 'legacy',
    oldLabel: '燕尾',
    settledEdition: null,
    editionEvidence: null,
    provenance: [
      {
        source: '甲本旧函第三格（签残）',
        arrivedAt: '2026-11-18T09:05:00+08:00',
        via: '旧签',
        detail: '第三张夹在残签中，签面仅可辨「燕尾」二字，未见拆名后的新版签。',
      },
    ],
    remark: '拆名定版时该片不在场，暂挂旧版名，待校稿员复核上翘/平腰归属。',
  },
  {
    id: 'YI-YW-01',
    serial: '乙·燕尾 第1片',
    copy: '乙本',
    title: '乙本燕尾拓片·深腹',
    plate: 'deep',
    oldLabel: '燕尾',
    settledEdition: '深腹',
    editionEvidence: '乙本版签作「深腹」；旧签「燕尾」经逐张比对即深腹一式（腹深、尾敛）。乙本始终未拆名。',
    provenance: [
      {
        source: '乙本旧拓册（全册一册）',
        arrivedAt: '2026-11-18T09:10:00+08:00',
        via: '册内旧签',
        detail: '册内签条书「燕尾」，版别登记名作「深腹」。',
      },
    ],
    remark: '乙本「燕尾」为旧称，专指深腹。',
  },
]

export function createSeedSplit(): SplitRuntime {
  return {
    copy: JIA_COPY,
    parent: SPLIT_PARENT,
    children: [...JIA_CHILDREN],
    phase: 'done',
    oldIndex: {
      '甲本::燕尾': ['JIA-YW-01', 'JIA-YW-02', 'JIA-YW-03'],
    },
    interruptedAt: null,
    recoveredAt: '2026-11-21T16:30:00+08:00',
    journal: [
      {
        at: '2026-11-20T10:00:00+08:00',
        kind: 'plan',
        text: '甲本「燕尾」拆名方案：拆为「上翘」「平腰」两个版名。',
      },
      {
        at: '2026-11-20T10:05:00+08:00',
        kind: 'snapshot',
        text: '拆名前旧版索引快照「甲本::燕尾」收录 JIA-YW-01、JIA-YW-02、JIA-YW-03，拆名期间保留不删。',
      },
      {
        at: '2026-11-21T16:30:00+08:00',
        kind: 'recover',
        text: '恢复拆名：JIA-YW-01 定版「上翘」、JIA-YW-02 定版「平腰」；JIA-YW-03 仅剩旧签，仍归旧版索引。索引重建并按片号去重。',
      },
    ],
  }
}

export function seedArchiveState(): ArchiveState {
  return {
    version: 1,
    sheets: structuredClone(seedSheets),
    split: createSeedSplit(),
    lateRecords: [],
    updatedAt: '2026-11-21T16:30:00+08:00',
  }
}

/* ------------------------------------------------------------------ */
/* 名称归一与索引                                                       */
/* ------------------------------------------------------------------ */

export function editionKey(copy: CopyName, name: string): string {
  return `${copy}::${name}`
}

/** 归一化版名：去空白/间隔符，去掉口语化的 trailing「版」 */
export function normalizeEditionName(raw: string): string {
  return raw
    .trim()
    .replace(/[　\s·•:：,，、]+/g, '')
    .replace(/版$/, '')
}

/**
 * 解析搜索框原文：允许「甲本 上翘」「乙本·燕尾」这类带本别前缀的写法；
 * 未写本别时使用页面本别选择器。
 */
export function parseCallInput(rawQuery: string, scope: Scope): { query: string; copy: Scope } {
  let text = rawQuery.trim()
  let embedded: CopyName | null = null
  for (const copy of [JIA_COPY, YI_COPY] as CopyName[]) {
    if (text.includes(copy)) {
      embedded = copy
      text = text.split(copy).join('')
    }
  }
  return { query: normalizeEditionName(text), copy: embedded ?? scope }
}

export interface ResolvedEdition {
  node: EditionNode
  /** 实际命中的名称（规范名或旧称） */
  matchedName: string
  matchedViaAlias: boolean
}

/** 按版名/旧签解析到谱系节点；精确匹配优先，包含匹配兜底 */
export function resolveEditionNodes(query: string, copy: Scope): ResolvedEdition[] {
  const q = normalizeEditionName(query)
  if (!q) return []
  const inScope = (node: EditionNode) => copy === '全部' || node.copy === copy
  const exact: ResolvedEdition[] = []
  for (const node of editionTaxonomy) {
    if (!inScope(node)) continue
    const names = [node.name, ...node.aliases]
    const hit = names.find((name) => normalizeEditionName(name) === q)
    if (hit) {
      exact.push({ node, matchedName: hit, matchedViaAlias: normalizeEditionName(hit) !== normalizeEditionName(node.name) })
    }
  }
  if (exact.length) return exact
  const fuzzy: ResolvedEdition[] = []
  for (const node of editionTaxonomy) {
    if (!inScope(node)) continue
    const hit = [node.name, ...node.aliases].find((name) => {
      const n = normalizeEditionName(name)
      return n.includes(q) || q.includes(n)
    })
    if (hit) fuzzy.push({ node, matchedName: hit, matchedViaAlias: normalizeEditionName(hit) !== normalizeEditionName(node.name) })
  }
  return fuzzy
}

export function findNode(copy: CopyName, name: string): EditionNode | undefined {
  const n = normalizeEditionName(name)
  return editionTaxonomy.find(
    (node) => node.copy === copy && [node.name, ...node.aliases].some((candidate) => normalizeEditionName(candidate) === n),
  )
}

export function childNodesOf(parent: EditionNode): EditionNode[] {
  return editionTaxonomy.filter((node) => node.copy === parent.copy && node.parent === parent.name)
}

function isSettledChildOf(sheet: RubbingSheet, parentName: string, copy: CopyName): boolean {
  if (!sheet.settledEdition) return false
  const node = findNode(copy, sheet.settledEdition)
  return !!node && node.role === 'split-child' && node.parent === parentName
}

function oldLabelResolvesTo(sheet: RubbingSheet, node: EditionNode): boolean {
  const label = normalizeEditionName(sheet.oldLabel)
  return [node.name, ...node.aliases].some((name) => normalizeEditionName(name) === label)
}

/** 一片在谱系中占据的全部索引键（定版名 + 旧签对应名 + 拆名父版归并） */
export function sheetIndexKeys(sheet: RubbingSheet): string[] {
  const keys = new Set<string>()
  for (const node of editionTaxonomy.filter((item) => item.copy === sheet.copy)) {
    const sheetNames = [sheet.settledEdition, sheet.oldLabel].filter((value): value is string => !!value)
    const nameMatches = sheetNames.some((sn) =>
      [node.name, ...node.aliases].some((candidate) => normalizeEditionName(candidate) === normalizeEditionName(sn)),
    )
    if (nameMatches) {
      for (const name of [node.name, ...node.aliases]) keys.add(editionKey(sheet.copy, name))
    }
    if (sheet.settledEdition) {
      const settledNode = findNode(sheet.copy, sheet.settledEdition)
      if (settledNode?.role === 'split-child' && settledNode.parent) {
        keys.add(editionKey(sheet.copy, settledNode.parent))
      }
    }
  }
  return [...keys]
}

/** 重建统一版名索引：键 -> 去重后的片 id（保持名册顺序） */
export function buildUnifiedIndex(sheets: RubbingSheet[]): Record<string, string[]> {
  const index: Record<string, string[]> = {}
  for (const sheet of sheets) {
    for (const key of sheetIndexKeys(sheet)) {
      const bucket = (index[key] ??= [])
      if (!bucket.includes(sheet.id)) bucket.push(sheet.id)
    }
  }
  return index
}

export function dedupeIds(ids: string[]): string[] {
  return [...new Set(ids)]
}

/* ------------------------------------------------------------------ */
/* 调片名单（本次定下的名单 + 入选依据）                                */
/* ------------------------------------------------------------------ */

export type InclusionRole =
  | 'confirmed' // 已定版名精确命中
  | 'legacy-candidate' // 仅剩旧签、经拆名父版谱系纳入的候选片
  | 'alias-canonical' // 旧称命中规范版（乙本燕尾=深腹）
  | 'index-member' // 旧版索引归并命中（查父版旧名）
  | 'plain' // 兜底检索命中

export const inclusionRoleLabel: Record<InclusionRole, string> = {
  confirmed: '已定版片',
  'legacy-candidate': '旧签候选·待核',
  'alias-canonical': '旧称同版',
  'index-member': '旧版索引归并',
  plain: '检索命中',
}

export interface CallItem {
  sheet: RubbingSheet
  role: InclusionRole
  /** 命中的版名/旧签文字 */
  hitName: string
  /** 入选依据（页面逐条注明） */
  basis: string
  /** 版名链，如 旧签「燕尾」→ 定版「上翘」 */
  lineage: string[]
}

export interface ExcludedItem {
  sheetId: string
  serial: string
  title: string
  reason: string
}

export interface CallList {
  /** 原始查询词 */
  query: string
  /** 解析后的实际查询词 */
  resolvedQuery: string
  scope: Scope
  heading: string
  items: CallItem[]
  excluded: ExcludedItem[]
  /** 解析到的谱系节点说明 */
  resolved: { copy: CopyName; name: string; matchedName: string; note: string }[]
  /** 多条索引路径合并时的原始命中次数（用于自检去重） */
  rawHits: number
  duplicateHits: number
}

export interface CallListOptions {
  sheets?: RubbingSheet[]
  split?: SplitRuntime
}

interface Accumulator {
  items: CallItem[]
  seen: Set<string>
  rawHits: number
  excluded: ExcludedItem[]
  excludedSeen: Set<string>
}

function createAccumulator(): Accumulator {
  return { items: [], seen: new Set(), rawHits: 0, excluded: [], excludedSeen: new Set() }
}

function addItem(acc: Accumulator, item: CallItem) {
  acc.rawHits += 1
  if (acc.seen.has(item.sheet.id)) return
  acc.seen.add(item.sheet.id)
  acc.items.push(item)
}

function addExcluded(acc: Accumulator, item: ExcludedItem) {
  if (acc.excludedSeen.has(item.sheetId)) return
  acc.excludedSeen.add(item.sheetId)
  acc.excluded.push(item)
}

function lineageOf(sheet: RubbingSheet): string[] {
  const chain: string[] = []
  if (sheet.oldLabel) chain.push(`旧签「${sheet.oldLabel}」`)
  if (sheet.settledEdition) chain.push(`已定版「${sheet.settledEdition}」`)
  else chain.push('未定新版（仅旧签）')
  return chain
}

function collectSplitChild(
  acc: Accumulator,
  node: EditionNode,
  sheets: RubbingSheet[],
  split: SplitRuntime,
) {
  const parentName = node.parent as string
  const parentNode = findNode(node.copy, parentName)
  const siblings = parentNode?.children ?? []
  for (const sheet of sheets.filter((item) => item.copy === node.copy)) {
    if (sheet.settledEdition === node.name) {
      addItem(acc, {
        sheet,
        role: 'confirmed',
        hitName: node.name,
        basis:
          `版名依据：该片已由校稿组定版为「${node.name}」（${sheet.editionEvidence ?? '新版版签已改定'}），` +
          `是「${node.copy}·${parentName}」拆名后 ${siblings.length} 个定版方向（${siblings.join('、')}）之一；` +
          `旧签「${sheet.oldLabel}」同时保留在${node.copy}旧版索引中。`,
        lineage: lineageOf(sheet),
      })
      continue
    }
    if (isSettledChildOf(sheet, parentName, node.copy)) {
      addExcluded(acc, {
        sheetId: sheet.id,
        serial: sheet.serial,
        title: sheet.title,
        reason:
          `该片已定版「${sheet.settledEdition}」，与「${node.name}」同由「${parentName}」拆出且版名互斥；` +
          `不纳入「${node.name}」名单——库员照名单逐张装盒时多取这一张就会装错盒。`,
      })
      continue
    }
    if (!sheet.settledEdition && parentNode && oldLabelResolvesTo(sheet, parentNode)) {
      addItem(acc, {
        sheet,
        role: 'legacy-candidate',
        hitName: sheet.oldLabel,
        basis:
          `旧签依据：该片只剩旧签「${sheet.oldLabel}」，没有拆名后的定版名；` +
          `${node.copy}「${parentName}」已拆为「${siblings.join('」「')}」，该片不能排除属于「${node.name}」，` +
          `属可能漏校的片，故随「${node.name}」名单调出，标注为旧签候选、待校稿核定。`,
        lineage: lineageOf(sheet),
      })
      continue
    }
    if (!sheet.settledEdition && normalizeEditionName(sheet.oldLabel) === normalizeEditionName(node.name)) {
      addItem(acc, {
        sheet,
        role: 'legacy-candidate',
        hitName: sheet.oldLabel,
        basis: `旧签原文即「${node.name}」但尚未履行定版记录，按可能漏校片纳入本名单待核。`,
        lineage: lineageOf(sheet),
      })
    }
  }
  // 拆名中断时保留的旧版索引若指向名册外/待恢复片，也以候选口径登记（当前名册中即第三片）。
  const preservedIds = split.oldIndex[editionKey(node.copy, parentName)] ?? []
  for (const id of preservedIds) {
    const sheet = sheets.find((item) => item.id === id)
    if (sheet && !acc.seen.has(id) && !sheet.settledEdition) {
      addItem(acc, {
        sheet,
        role: 'legacy-candidate',
        hitName: split.parent,
        basis: `拆名中断保留的旧版索引「${editionKey(node.copy, parentName)}」仍收录该片；恢复后按片号去重，不重复列示。`,
        lineage: lineageOf(sheet),
      })
    }
  }
}

function collectSplitParent(acc: Accumulator, node: EditionNode, sheets: RubbingSheet[], split: SplitRuntime) {
  const memberIds = new Set<string>(split.oldIndex[editionKey(node.copy, node.name)] ?? [])
  for (const sheet of sheets) {
    if (sheet.copy !== node.copy) continue
    if (isSettledChildOf(sheet, node.name, node.copy) || oldLabelResolvesTo(sheet, node)) memberIds.add(sheet.id)
    if (sheet.settledEdition === node.name) memberIds.add(sheet.id)
  }
  const ordered = sheets.filter((sheet) => memberIds.has(sheet.id))
  for (const sheet of ordered) {
    if (sheet.settledEdition && isSettledChildOf(sheet, node.name, node.copy)) {
      addItem(acc, {
        sheet,
        role: 'index-member',
        hitName: node.name,
        basis:
          `旧版索引依据：该片已定版「${sheet.settledEdition}」，由${node.copy}旧版「${node.name}」拆出；` +
          `旧版索引保留归并关系，查${node.copy}「${node.name}」必须找齐，且每片只列一次。`,
        lineage: lineageOf(sheet),
      })
    } else if (sheet.settledEdition === node.name) {
      addItem(acc, {
        sheet,
        role: 'confirmed',
        hitName: node.name,
        basis: `该片定版名即旧版父名「${node.name}」，旧版索引直接命中。`,
        lineage: lineageOf(sheet),
      })
    } else {
      addItem(acc, {
        sheet,
        role: 'legacy-candidate',
        hitName: sheet.oldLabel,
        basis:
          `旧签依据：该片仅剩旧签「${sheet.oldLabel}」，拆名后未改定新版；` +
          `保留的旧版索引「${editionKey(node.copy, node.name)}」仍收录该片，查${node.copy}「${node.name}」须与两片定版片一并找齐。`,
        lineage: lineageOf(sheet),
      })
    }
  }
}

function collectCanonical(acc: Accumulator, resolved: ResolvedEdition, sheets: RubbingSheet[]) {
  const node = resolved.node
  const aliasNames = node.aliases.map(normalizeEditionName)
  for (const sheet of sheets.filter((item) => item.copy === node.copy)) {
    const settledHit = sheet.settledEdition === node.name
    const labelHit = [sheet.oldLabel, sheet.settledEdition].filter(Boolean).some((value) => {
      const normalized = normalizeEditionName(value as string)
      return normalized === normalizeEditionName(node.name) || aliasNames.includes(normalized)
    })
    if (!settledHit && !labelHit) continue
    const viaAlias = resolved.matchedViaAlias && sheet.settledEdition === node.name
    addItem(acc, {
      sheet,
      role: viaAlias ? 'alias-canonical' : 'confirmed',
      hitName: resolved.matchedName,
      basis: `${node.note} 本片${sheet.settledEdition ? `登记规范版名为「${sheet.settledEdition}」` : `旧签为「${sheet.oldLabel}」`}；按本别「${node.copy}」调片，不越入甲本拆名谱系。`,
      lineage: lineageOf(sheet),
    })
  }
}

function collectFuzzy(acc: Accumulator, resolved: ResolvedEdition, sheets: RubbingSheet[]) {
  const node = resolved.node
  const needles = [resolved.matchedName, node.name, ...node.aliases].map(normalizeEditionName)
  for (const sheet of sheets.filter((item) => item.copy === node.copy)) {
    const haystack = [sheet.oldLabel, sheet.settledEdition ?? '', sheet.title].map(normalizeEditionName).join('|')
    if (needles.some((needle) => needle && haystack.includes(needle))) {
      addItem(acc, {
        sheet,
        role: 'plain',
        hitName: resolved.matchedName,
        basis: `版名/旧签文字与「${resolved.matchedName}」相近，按索引兜底命中，请人工确认版别。`,
        lineage: lineageOf(sheet),
      })
    }
  }
}

/**
 * 按版名调片并生成名单。
 * @param rawQuery 搜索框原文（可含「甲本/乙本」前缀）
 * @param scope 页面本别选择
 */
export function buildCallList(rawQuery: string, scope: Scope = '全部', options: CallListOptions = {}): CallList {
  const sheets = options.sheets ?? seedSheets
  const split = options.split ?? createSeedSplit()
  const parsed = parseCallInput(rawQuery, scope)
  const acc = createAccumulator()
  const resolved = resolveEditionNodes(parsed.query, parsed.copy)

  if (!parsed.query) {
    for (const sheet of sheets.filter((item) => parsed.copy === '全部' || item.copy === parsed.copy)) {
      addItem(acc, {
        sheet,
        role: 'plain',
        hitName: sheet.settledEdition ?? sheet.oldLabel,
        basis: '未填写版名，列出当前本别全部在册片；请输入版名以按名调片。',
        lineage: lineageOf(sheet),
      })
    }
    return {
      query: rawQuery,
      resolvedQuery: '',
      scope: parsed.copy,
      heading: `${parsed.copy === '全部' ? '全部旧拓本' : parsed.copy} · 在册片`,
      items: acc.items,
      excluded: [],
      resolved: [],
      rawHits: acc.rawHits,
      duplicateHits: acc.rawHits - acc.items.length,
    }
  }

  for (const item of resolved) {
    if (item.node.role === 'split-child') collectSplitChild(acc, item.node, sheets, split)
    else if (item.node.role === 'split-parent') collectSplitParent(acc, item.node, sheets, split)
    else collectCanonical(acc, item, sheets)
  }
  if (resolved.length === 0) {
    // 谱系中无此版名/旧称：对全部名册做文字兜底
    for (const sheet of sheets) {
      if (parsed.copy !== '全部' && sheet.copy !== parsed.copy) continue
      const haystack = [sheet.oldLabel, sheet.settledEdition ?? '', sheet.title].join('|')
      if (haystack.includes(parsed.query)) {
        addItem(acc, {
          sheet,
          role: 'plain',
          hitName: parsed.query,
          basis: `版名/旧签文字包含「${parsed.query}」，按文字检索命中，请人工核对版别。`,
          lineage: lineageOf(sheet),
        })
      }
    }
  }

  const resolvedSummary = resolved.map((item) => ({
    copy: item.node.copy,
    name: item.node.name,
    matchedName: item.matchedName,
    note: item.node.note,
  }))
  const scopeLabel = parsed.copy === '全部' ? '全部旧拓本' : parsed.copy
  const nameLabel = resolvedSummary.length
    ? resolvedSummary
        .map((item) =>
          item.matchedName !== item.name ? `${item.copy}「${item.matchedName}」→ 规范版名「${item.name}」` : `${item.copy}「${item.name}」`,
        )
        .join('；')
    : `「${parsed.query}」`

  return {
    query: rawQuery,
    resolvedQuery: parsed.query,
    scope: parsed.copy,
    heading: `${scopeLabel} · 按版名${nameLabel}调片名单`,
    items: acc.items,
    excluded: acc.excluded,
    resolved: resolvedSummary,
    rawHits: acc.rawHits,
    duplicateHits: acc.rawHits - acc.items.length,
  }
}

/** 本次任务定下的 canonical 名单：甲本搜「上翘」 */
export function canonicalShangqiaoList(state?: ArchiveState): CallList {
  return buildCallList('上翘', JIA_COPY, state ? { sheets: state.sheets, split: state.split } : undefined)
}

/* ------------------------------------------------------------------ */
/* 拆名中断 / 恢复                                                      */
/* ------------------------------------------------------------------ */

export interface IndexDiagnostic {
  key: string
  phase: SplitPhase
  preservedIds: string[]
  rebuiltIds: string[]
  mergedIds: string[]
  preservedCount: number
  rebuiltCount: number
  uniqueCount: number
}

export function diagnoseSplitIndex(state: ArchiveState): IndexDiagnostic {
  const key = editionKey(state.split.copy, state.split.parent)
  const rebuilt = buildUnifiedIndex(state.sheets)[key] ?? []
  const preserved = state.split.oldIndex[key] ?? []
  const merged = dedupeIds([...preserved, ...rebuilt])
  return {
    key,
    phase: state.split.phase,
    preservedIds: preserved,
    rebuiltIds: rebuilt,
    mergedIds: merged,
    preservedCount: preserved.length,
    rebuiltCount: rebuilt.length,
    uniqueCount: merged.length,
  }
}

/** 模拟拆名中断：旧版索引原样保留，不删除、不重建 */
export function interruptSplit(state: ArchiveState, at: string = new Date().toISOString()): ArchiveState {
  const entry: SplitJournalEntry = {
    at,
    kind: 'interrupt',
    text: `拆名流程中断：旧版索引快照「${editionKey(state.split.copy, state.split.parent)}」保留（${
      state.split.oldIndex[editionKey(state.split.copy, state.split.parent)]?.length ?? 0
    } 片），按旧版名「${state.split.parent}」仍可调齐。`,
  }
  return {
    ...state,
    split: {
      ...state.split,
      phase: 'interrupted',
      interruptedAt: at,
      oldIndex: Object.fromEntries(Object.entries(state.split.oldIndex).map(([key, ids]) => [key, [...ids]])),
      journal: [...state.split.journal, entry],
    },
    updatedAt: at,
  }
}

/** 恢复拆名：重建统一索引并按片号去重；旧版索引快照留档 */
export function recoverSplit(state: ArchiveState, at: string = new Date().toISOString()): ArchiveState {
  const diagnostic = diagnoseSplitIndex(state)
  const entry: SplitJournalEntry = {
    at,
    kind: 'recover',
    text: `恢复拆名并重建索引：「${diagnostic.key}」旧快照 ${diagnostic.preservedCount} 片、重建 ${diagnostic.rebuiltCount} 片，合并去重后 ${diagnostic.uniqueCount} 片，每片只列一次。`,
  }
  return {
    ...state,
    split: {
      ...state.split,
      phase: 'done',
      recoveredAt: at,
      journal: [...state.split.journal, entry],
    },
    updatedAt: at,
  }
}

/* ------------------------------------------------------------------ */
/* 晚到旧签补录：可补出处，不可改已定版名                                */
/* ------------------------------------------------------------------ */

export interface AppliedLateLabel {
  state: ArchiveState
  record: LateLabelRecord
  notice: string
}

export function applyLateLabelRecord(state: ArchiveState, input: LateLabelInput): AppliedLateLabel {
  const sheet = state.sheets.find((item) => item.id === input.sheetId)
  if (!sheet) {
    throw new Error(`晚到旧签记录找不到对应片：${input.sheetId}`)
  }
  const provenanceText = input.provenance.trim()
  const provenance: Provenance = {
    source: provenanceText,
    arrivedAt: input.receivedAt,
    via: '晚到旧签',
    detail: input.oldLabelText.trim() ? `晚到旧签文字：${input.oldLabelText.trim()}` : undefined,
  }

  let outcome: LateLabelOutcome
  let notice: string
  const claim = input.claimedEdition ? normalizeEditionName(input.claimedEdition) : null
  const normalizedSettled = sheet.settledEdition ? normalizeEditionName(sheet.settledEdition) : null

  if (normalizedSettled && claim && claim !== normalizedSettled) {
    outcome = 'name-protected'
    notice =
      `晚到旧签声称版名「${claim}」，但 ${sheet.serial} 已定版名「${sheet.settledEdition}」；` +
      `已定版名维持不变，旧签说法仅作异说存档，出处已补入该片。`
  } else if (!normalizedSettled) {
    outcome = 'recorded-unresolved'
    notice =
      `已为 ${sheet.serial} 补入晚到旧签出处；该片仍只有旧签「${sheet.oldLabel}」，` +
      `不凭旧签自动改定新版名，继续留在${state.split.copy}「${state.split.parent}」候选名单待校。`
  } else {
    outcome = 'provenance-added'
    notice = `已为 ${sheet.serial} 补入晚到旧签出处；已定版名「${sheet.settledEdition}」不变。`
  }

  const sheets = state.sheets.map((item) => {
    if (item.id !== sheet.id) return item
    const heterodoxNames =
      outcome === 'name-protected' && claim ? dedupeIds([...(item.heterodoxNames ?? []), claim]) : item.heterodoxNames
    return { ...item, provenance: [...item.provenance, provenance], heterodoxNames }
  })

  const record: LateLabelRecord = {
    id: input.id,
    sheetId: input.sheetId,
    receivedAt: input.receivedAt,
    oldLabelText: input.oldLabelText.trim(),
    provenance: provenanceText,
    claimedEdition: claim,
    outcome,
    notice,
  }

  return {
    state: { ...state, sheets, lateRecords: [record, ...state.lateRecords], updatedAt: input.receivedAt },
    record,
    notice,
  }
}

/* ------------------------------------------------------------------ */
/* 名单导出                                                             */
/* ------------------------------------------------------------------ */

export interface ListManifest {
  名单名称: string
  查询口径: { 搜索词: string; 本别: Scope; 解析词: string }
  片数: number
  名单: Array<{
    片ID: string
    片号: string
    本别: CopyName
    片名: string
    旧签: string
    已定版名: string | null
    名单角色: string
    入选依据: string
    出处: string[]
  }>
  不纳入: Array<{ 片ID: string; 片号: string; 理由: string }>
  索引自检: { 原始命中: number; 去重后: number; 重复合并: number }
}

export function listManifest(list: CallList): ListManifest {
  return {
    名单名称: list.heading,
    查询口径: { 搜索词: list.query, 本别: list.scope, 解析词: list.resolvedQuery },
    片数: list.items.length,
    名单: list.items.map((item) => ({
      片ID: item.sheet.id,
      片号: item.sheet.serial,
      本别: item.sheet.copy,
      片名: item.sheet.title,
      旧签: item.sheet.oldLabel,
      已定版名: item.sheet.settledEdition,
      名单角色: inclusionRoleLabel[item.role],
      入选依据: item.basis,
      出处: item.sheet.provenance.map((entry) => entry.source),
    })),
    不纳入: list.excluded.map((item) => ({ 片ID: item.sheetId, 片号: item.serial, 理由: item.reason })),
    索引自检: { 原始命中: list.rawHits, 去重后: list.items.length, 重复合并: list.duplicateHits },
  }
}

export function manifestText(list: CallList): string {
  const lines: string[] = []
  lines.push(list.heading)
  lines.push(`查询：${list.query || '（空）'} · 本别：${list.scope} · 名单 ${list.items.length} 张`)
  lines.push('')
  list.items.forEach((item, index) => {
    lines.push(`${index + 1}. ${item.sheet.serial}（${item.sheet.id}）[${inclusionRoleLabel[item.role]}]`)
    lines.push(`   旧签：${item.sheet.oldLabel}；已定版名：${item.sheet.settledEdition ?? '无（仅旧签）'}`)
    lines.push(`   入选依据：${item.basis}`)
    if (item.sheet.provenance.length) lines.push(`   出处：${item.sheet.provenance.map((entry) => entry.source).join('；')}`)
  })
  if (list.excluded.length) {
    lines.push('')
    lines.push('不纳入（防错装）：')
    for (const item of list.excluded) lines.push(`- ${item.serial}（${item.sheetId}）：${item.reason}`)
  }
  return lines.join('\n')
}
