import {
  applyLateLabelRecord,
  interruptSplit,
  recoverSplit,
  seedArchiveState,
} from '../domain/rubbingArchive'
import type { ArchiveState, LateLabelRecord } from '../domain/rubbingArchive'
import { readArchive, writeArchive } from './archiveStorage'

export interface LateLabelForm {
  sheetId: string
  provenance: string
  oldLabelText: string
  claimedEdition: string | null
}

export interface LateLabelResult {
  ok: boolean
  notice: string
  record?: LateLabelRecord
}

function newRecordId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') return crypto.randomUUID()
  return 'LATE-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 8)
}

/**
 * 旧拓本资料室工作区：协调名册、拆名索引与晚到旧签补录，
 * 每次提交写入站点存储并通知 Pinia 订阅者。
 */
function createArchiveWorkspace() {
  let current: ArchiveState = readArchive() ?? seedArchiveState()
  const observers = new Set<() => void>()

  function commit(next: ArchiveState): string {
    const error = writeArchive(next)
    if (!error) {
      current = next
      for (const refresh of observers) refresh()
    }
    return error
  }

  return {
    state: () => current,
    subscribe(refresh: () => void) {
      observers.add(refresh)
      return () => {
        observers.delete(refresh)
      }
    },
    /** 登记一条晚到旧签：补出处；已定版名受保护 */
    submitLateLabel(form: LateLabelForm): LateLabelResult {
      if (!form.sheetId) return { ok: false, notice: '请先选择晚到旧签对应的片。' }
      if (!form.provenance.trim()) return { ok: false, notice: '请填写这条旧签带来的出处。' }
      try {
        const applied = applyLateLabelRecord(current, {
          id: newRecordId(),
          sheetId: form.sheetId,
          receivedAt: new Date().toISOString(),
          oldLabelText: form.oldLabelText,
          provenance: form.provenance,
          claimedEdition: form.claimedEdition,
        })
        const error = commit(applied.state)
        if (error) return { ok: false, notice: error }
        return { ok: true, notice: applied.notice, record: applied.record }
      } catch (error) {
        return { ok: false, notice: error instanceof Error ? error.message : '旧签记录未能登记，请检查目标片。' }
      }
    },
    /** 模拟拆名中断：保留旧版索引 */
    interruptSplit(): string {
      return commit(interruptSplit(current))
    },
    /** 恢复拆名：重建索引并去重 */
    recoverSplit(): string {
      return commit(recoverSplit(current))
    },
    /** 恢复到初始名册与索引（演示复位） */
    resetDemo(): string {
      return commit(seedArchiveState())
    },
  }
}

export const archiveWorkspace = createArchiveWorkspace()
