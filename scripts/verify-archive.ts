/**
 * 旧拓本资料名单的不变量自检（不依赖浏览器）。
 * 运行：npm run verify:archive  （Node 22 直接执行 TypeScript 类型擦除）
 */
import {
  buildCallList,
  canonicalShangqiaoList,
  seedArchiveState,
  diagnoseSplitIndex,
  interruptSplit,
  recoverSplit,
  applyLateLabelRecord,
  buildUnifiedIndex,
} from '../src/domain/rubbingArchive.ts'

let failures = 0
function assert(condition: boolean, label: string, extra?: unknown) {
  if (condition) {
    console.log('PASS', label)
  } else {
    failures += 1
    console.log('FAIL', label, extra ?? '')
  }
}
const ids = (list: ReturnType<typeof buildCallList>) => list.items.map((item) => item.sheet.id)

// 1.  canonical 上翘名单 = 定版上翘片 + 仅存旧签的第三片；平腰定版片排除
const shangqiao = canonicalShangqiaoList()
assert(shangqiao.items.length === 2, '上翘名单恰好 2 张', ids(shangqiao))
assert(
  JSON.stringify(ids(shangqiao)) === JSON.stringify(['JIA-YW-01', 'JIA-YW-03']),
  '上翘名单成员=定版上翘片+旧签第三片',
  ids(shangqiao),
)
assert(
  shangqiao.items[0].role === 'confirmed' && shangqiao.items[1].role === 'legacy-candidate',
  '角色：confirmed + legacy-candidate',
  shangqiao.items.map((item) => item.role),
)
assert(shangqiao.excluded.length === 1 && shangqiao.excluded[0].sheetId === 'JIA-YW-02', '平腰定版片被排除并给出理由', shangqiao.excluded)
assert(shangqiao.items.every((item) => item.basis.length > 40), '每张都有入选依据')
assert(
  shangqiao.items[0].basis.includes('2 个定版方向（上翘、平腰）之一'),
  '定版依据写明拆名方向数量',
  shangqiao.items[0].basis,
)

// 2. 甲本燕尾 -> 三张且不重复
const jiaYanwei = buildCallList('燕尾', '甲本')
assert(jiaYanwei.items.length === 3, '甲本燕尾找齐三张', ids(jiaYanwei))
assert(
  JSON.stringify(ids(jiaYanwei)) === JSON.stringify(['JIA-YW-01', 'JIA-YW-02', 'JIA-YW-03']),
  '甲本燕尾成员正确',
  ids(jiaYanwei),
)
assert(new Set(ids(jiaYanwei)).size === 3, '甲本燕尾无重复')

// 3. 乙本燕尾 -> 仅深腹一片
const yiYanwei = buildCallList('燕尾', '乙本')
assert(yiYanwei.items.length === 1 && yiYanwei.items[0].sheet.id === 'YI-YW-01', '乙本燕尾仅 YI-YW-01', ids(yiYanwei))
assert(yiYanwei.items[0].sheet.settledEdition === '深腹', '乙本燕尾专指深腹')
assert(yiYanwei.items[0].role === 'alias-canonical', '乙本以旧称同版命中', yiYanwei.items[0].role)

// 4. 平腰名单对称口径
const pingyao = buildCallList('平腰', '甲本')
assert(
  pingyao.items.length === 2 && ids(pingyao).includes('JIA-YW-02') && ids(pingyao).includes('JIA-YW-03'),
  '平腰名单=定版平腰+旧签候选',
  ids(pingyao),
)
assert(pingyao.excluded[0].sheetId === 'JIA-YW-01', '平腰名单排除上翘定版片')

// 5. 中断保留旧索引；恢复重建去重
let state = seedArchiveState()
state = interruptSplit(state)
assert(state.split.phase === 'interrupted', '状态=interrupted')
const interruptedDiagnostic = diagnoseSplitIndex(state)
assert(interruptedDiagnostic.preservedCount === 3 && interruptedDiagnostic.uniqueCount === 3, '中断时旧版索引仍为 3 片', interruptedDiagnostic)
const duringInterrupt = buildCallList('燕尾', '甲本', { sheets: state.sheets, split: state.split })
assert(duringInterrupt.items.length === 3, '中断期间甲本燕尾仍 3 张', ids(duringInterrupt))
state = recoverSplit(state)
const recoveredDiagnostic = diagnoseSplitIndex(state)
assert(state.split.phase === 'done' && recoveredDiagnostic.uniqueCount === 3, '恢复后去重 3 片', recoveredDiagnostic)
const afterRecover = buildCallList('燕尾', '甲本', { sheets: state.sheets, split: state.split })
assert(afterRecover.items.length === 3 && new Set(ids(afterRecover)).size === 3, '恢复后每片只列一次', ids(afterRecover))
const index = buildUnifiedIndex(state.sheets)
assert(
  JSON.stringify(index['甲本::燕尾']) === JSON.stringify(['JIA-YW-01', 'JIA-YW-02', 'JIA-YW-03']),
  '统一索引甲本燕尾键正确',
  index['甲本::燕尾'],
)
assert(JSON.stringify(index['乙本::燕尾']) === JSON.stringify(['YI-YW-01']), '乙本燕尾别名键独立')
assert(JSON.stringify(index['乙本::深腹']) === JSON.stringify(['YI-YW-01']), '乙本深腹规范键')

// 6. 晚到旧签为第三片补出处，但不自动定版
let lateState = seedArchiveState()
const firstLate = applyLateLabelRecord(lateState, {
  id: 'L1',
  sheetId: 'JIA-YW-03',
  receivedAt: '2026-12-07T09:00:00+08:00',
  oldLabelText: '燕尾',
  provenance: '济南旧拓铺晚到签',
  claimedEdition: null,
})
assert(firstLate.record.outcome === 'recorded-unresolved', '第三片补录 outcome', firstLate.record.outcome)
const thirdSheet = firstLate.state.sheets.find((sheet) => sheet.id === 'JIA-YW-03')!
assert(thirdSheet.provenance.length === 2 && thirdSheet.provenance.at(-1)!.source === '济南旧拓铺晚到签', '出处已补入')
assert(thirdSheet.settledEdition === null, '第三片仍无定版名（不被旧签自动改定）')
assert(canonicalShangqiaoList(firstLate.state).items.length === 2, '补出处后上翘名单仍 2 张')

// 7. 晚签声称与已定版冲突：出处补入、定版名不改、异说存档
const conflict = applyLateLabelRecord(lateState, {
  id: 'L2',
  sheetId: 'JIA-YW-01',
  receivedAt: '2026-12-07T10:00:00+08:00',
  oldLabelText: '燕尾',
  provenance: '晚签附条称平腰',
  claimedEdition: '平腰',
})
assert(conflict.record.outcome === 'name-protected', '冲突 outcome=name-protected', conflict.record.outcome)
const firstSheet = conflict.state.sheets.find((sheet) => sheet.id === 'JIA-YW-01')!
assert(firstSheet.settledEdition === '上翘', '已定版名上翘未被改掉', firstSheet.settledEdition)
assert(firstSheet.heterodoxNames?.includes('平腰'), '异说平腰仅存档')
assert(firstSheet.provenance.length === 2, '冲突记录的出处仍补入')
const conflictList = buildCallList('上翘', '甲本', { sheets: conflict.state.sheets, split: conflict.state.split })
assert(conflictList.items.length === 2 && conflictList.excluded[0].sheetId === 'JIA-YW-02', '冲突补录不改变名单口径')

// 8. 查询词带本别前缀 / 口语后缀归一
const embedded = buildCallList('乙本燕尾', '甲本')
assert(embedded.items.length === 1 && embedded.items[0].sheet.id === 'YI-YW-01', '查询词内嵌乙本可越选择器解析')
assert(buildCallList('上翘版', '全部').items.length === 2, '「上翘版」口语后缀归一')

if (failures > 0) {
  console.error(`\n${failures} CHECK(S) FAILED`)
  process.exit(1)
}
console.log('\nALL ARCHIVE CHECKS PASSED')
