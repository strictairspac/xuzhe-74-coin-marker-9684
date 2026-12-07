import { meta } from './workspace'
import { seedArchiveState } from '../domain/rubbingArchive'
import type { ArchiveState } from '../domain/rubbingArchive'

const key = meta.slug + ':archive:v1'

/** 读取资料室索引状态；结构不符或版本不对时回落到内置名册 */
export function readArchive(): ArchiveState | undefined {
  try {
    const data = JSON.parse(localStorage.getItem(key) ?? 'null') as ArchiveState | null
    if (!data || data.version !== 1) return undefined
    if (!Array.isArray(data.sheets) || !data.split || !data.split.oldIndex || !Array.isArray(data.lateRecords)) return undefined
    if (!data.sheets.every((sheet) => typeof sheet.id === 'string' && (sheet.copy === '甲本' || sheet.copy === '乙本') && Array.isArray(sheet.provenance))) {
      return undefined
    }
    if (!['done', 'interrupted'].includes(data.split.phase)) return undefined
    return data
  } catch {
    return undefined
  }
}

export function writeArchive(state: ArchiveState): string {
  try {
    localStorage.setItem(key, JSON.stringify(state))
    return ''
  } catch {
    return '浏览器无法保存资料室更改，请释放存储空间后重试，或先导出名单。'
  }
}

export function freshArchive(): ArchiveState {
  return seedArchiveState()
}
