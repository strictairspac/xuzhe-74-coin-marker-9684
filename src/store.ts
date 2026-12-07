import { defineStore } from 'pinia'
import { shallowRef } from 'vue'
import { workspace } from './core/state'
import { archiveWorkspace } from './core/archiveState'

export const useWorkspace = defineStore('workspace', () => {
  const state = shallowRef(workspace.state())
  workspace.subscribe(() => { state.value = workspace.state() })
  return { state }
})

export const useArchive = defineStore('archive', () => {
  const state = shallowRef(archiveWorkspace.state())
  archiveWorkspace.subscribe(() => { state.value = archiveWorkspace.state() })
  return { state }
})

export { workspace, archiveWorkspace }
