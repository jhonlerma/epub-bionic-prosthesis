import { contextBridge, ipcRenderer } from 'electron'
import type { IElectronAPI, ProcessResponse } from './types'

const api: IElectronAPI = {
  processEpub: (filePath: string): Promise<ProcessResponse> => {
    return ipcRenderer.invoke('process-epub', filePath)
  },
  // Añadimos la implementación al puente:
  selectFile: (): Promise<string | null> => {
    return ipcRenderer.invoke('select-file')
  }
}

try {
  contextBridge.exposeInMainWorld('api', api)
} catch (error: unknown) {
  console.error('Error fatal al exponer la API:', error)
}