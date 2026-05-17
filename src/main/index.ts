import { app, shell, BrowserWindow, ipcMain, IpcMainInvokeEvent, dialog } from 'electron'
import { join } from 'path'
import { electronApp, optimizer, is } from '@electron-toolkit/utils'
import iconPng from '../../resources/bionic-icon.png?asset'
import iconIco from '../../resources/bionic-icon.ico?asset'
import { convertEpubToBionic } from './bionicProcessor'
import { ProcessResponse } from '../preload/types'

function createWindow(): void {
  // Crear ventana principal
  const mainWindow = new BrowserWindow({
    width: 900,
    height: 670,
    show: false,
    autoHideMenuBar: true,
    icon: iconIco,
    title: 'EPUB Bionic Prosthesis',
    ...(process.platform === 'linux' ? { iconPng } : {}),
    webPreferences: {
      preload: join(__dirname, '../preload/index.js'),
      sandbox: false
    }
  })

  mainWindow.on('ready-to-show', () => {
    mainWindow.setTitle('EPUB Bionic Prosthesis')
    mainWindow.show()
  })

  mainWindow.webContents.setWindowOpenHandler((details) => {
    shell.openExternal(details.url)
    return { action: 'deny' }
  })

  // Cargar la url remota para desarrollo o local para producción
  if (is.dev && process.env['ELECTRON_RENDERER_URL']) {
    mainWindow.loadURL(process.env['ELECTRON_RENDERER_URL'])
  } else {
    mainWindow.loadFile(join(__dirname, '../renderer/index.html'))
  }
  // Abrir or defecto dev tools
  if (is.dev) {
    mainWindow.webContents.openDevTools({ mode: 'right' })
  }
}

app.whenReady().then(() => {
  electronApp.setAppUserModelId('com.electron')

  // Ignorar win r en produccion y permitir f12 para dev tools en desarrollo
  app.on('browser-window-created', (_, window) => {
    optimizer.watchWindowShortcuts(window)
  })

  // Probar IPC
  ipcMain.on('ping', () => console.log('pong'))

  ipcMain.handle('select-file', async () => {
    const { canceled, filePaths } = await dialog.showOpenDialog({
      title: 'Selecciona tu libro EPUB',
      properties: ['openFile'],
      filters: [{ name: 'Libros Electrónicos', extensions: ['epub'] }]
    })

    // Si el usuario cierra la ventana sin elegir nada, devolvemos null
    if (canceled || filePaths.length === 0) {
      return null
    }

    // Devolvemos la ruta absoluta real
    return filePaths[0]
  })

  // Handler para el proceso del EPUB
  ipcMain.handle(
    'process-epub',
    // 3. Quitamos "Electron." y usamos el tipo importado directamente
    async (_event: IpcMainInvokeEvent, filePath: string): Promise<ProcessResponse> => {
      try {
        const outputPath: string = await convertEpubToBionic(filePath)
        return {
          success: true,
          message: 'Conversión completada con éxito.',
          outputPath
        }
      } catch (error: unknown) {
        // Manejo del error (unknown a Error)
        const errorMessage: string =
          error instanceof Error ? error.message : 'Error desconocido al procesar.'
        console.error('Error IPC process-epub:', errorMessage)
        return {
          success: false,
          message: errorMessage
        }
      }
    }
  )
  createWindow()

  app.on('activate', function () {
    /*
    En macOS es común vovler a crear una ventana en la aplicación cuando
    se hace clic en el icono del dock y no hay otras ventanas abiertas
    */
    if (BrowserWindow.getAllWindows().length === 0) createWindow()
  })
})
/*
Cierra la aplicación cuando todas las ventanas estén cerradas,
excepto en macOS. Allí, es común que las aplicaciones y su barra de menú
permanezcan activas hasta que el usuario las cierre explícitamente
con Cmd + Q
*/
app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit()
  }
})
