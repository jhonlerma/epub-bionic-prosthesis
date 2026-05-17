export interface ProcessResponse {
  success: boolean
  message: string
  outputPath?: string
}

export interface IElectronAPI {
  processEpub: (filePath: string) => Promise<ProcessResponse>
  selectFile: () => Promise<string | null>
}

declare global {
  interface Window {
    api: IElectronAPI
  }
}