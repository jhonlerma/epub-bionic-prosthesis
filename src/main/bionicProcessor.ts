import * as fs from 'fs/promises'
import * as path from 'path'
import JSZip from 'jszip'
import * as cheerio from 'cheerio'
import type { Element, AnyNode } from 'domhandler'

// Dividir y aplicar formato al texto

class BionicTextFormatter {
  static formatWord(word: string): string {
    if (!word.trim()) return word

    if (word.length === 1) return `<b class="b-b">${word}</b>`

    const splitIndex: number = Math.ceil(word.length / 2)
    const boldPart: string = word.slice(0, splitIndex)
    const restPart: string = word.slice(splitIndex)

    return `<b class="b-b">${boldPart}</b>${restPart}`
  }

  static processText(text: string): string {
    return text.split(/(\s+)/).map(BionicTextFormatter.formatWord).join('')
  }
}

// Inyectar el CSS
class HtmlProcessor {
  
  private static readonly TEXT_SELECTORS = 'p, h1, h2, h3, h4, h5, h6, span, div, em, mark, pre, i, li, th, td'

  static process(htmlContent: string, cssRelativePath: string): string {
    const $ = cheerio.load(htmlContent, { xmlMode: true })

    // Inyectar la etiqueta <head> si no existe
    if ($('head').length === 0) {
      $('html').prepend('<head></head>')
    }

    // Inyectar el link del CSS si no existe
    if ($(`link[href="${cssRelativePath}"]`).length === 0) {
      $('head').append(`\n  <link rel="stylesheet" type="text/css" href="${cssRelativePath}" />\n`)
    }

    // 3. Procesar los nodos de texto
    $(HtmlProcessor.TEXT_SELECTORS).each((_, element: Element) => {
      $(element)
        .contents()
        .each((_, child: AnyNode) => {
          if (child.type === 'text' && 'data' in child && typeof child.data === 'string') {
            const bionicText: string = BionicTextFormatter.processText(child.data)
            $(child).replaceWith(bionicText)
          }
        })
    })

    return $.html()
  }
}

//Navegar y modificar la estructura del ZIP
class EpubProcessor {
  static readonly CSS_FILENAME = 'bionic-styles.css'
  static readonly CSS_CONTENT = `
  /* Estilos Lectura Biónica */
  p, h1, h2, h3, h4, h5, h6, span, div, em, mark, pre, i, li, th, td {
    font-weight: normal;
    color: #555555;
  }
  .b-b {
    font-weight: bold;
    color: #000000;
  }
  `.trim()

  static async convertBuffer(fileBuffer: Buffer): Promise<Buffer> {
    const zip: JSZip = await JSZip.loadAsync(fileBuffer)

    // 1. Crear el archivo CSS en la raíz del EPUB
    zip.file(EpubProcessor.CSS_FILENAME, EpubProcessor.CSS_CONTENT)

    const files: [string, JSZip.JSZipObject][] = Object.entries(zip.files)

    // 2. Buscar y modificar los archivos de contenido
    for (const [relativePath, zipEntry] of files) {
      if (!zipEntry.dir && (relativePath.endsWith('.xhtml') || relativePath.endsWith('.html'))) {
        
        const content: string = await zipEntry.async('string')
        
        // Magia de rutas: Los EPUBs internamente usan rutas POSIX (slashes '/').
        // Calculamos cómo llegar desde el HTML actual hasta el CSS en la raíz.
        // Ej: Si el html está en "OEBPS/Text/cap1.html", la ruta será "../../bionic-styles.css"
        const dirName = path.posix.dirname(relativePath)
        const relativeCssPath = path.posix.relative(dirName, EpubProcessor.CSS_FILENAME)

        const updatedContent = HtmlProcessor.process(content, relativeCssPath)
        
        // Sobrescribir el archivo original
        zip.file(relativePath, updatedContent)
      }
    }

    return zip.generateAsync({ type: 'nodebuffer' })
  }
}

// Manejo del sistema de archivos
export const convertEpubToBionic = async (inputFilePath: string): Promise<string> => {
  try {
    // Lectura
    const fileData: Buffer = await fs.readFile(inputFilePath)
    
    // Lógica de negocio (Aislada totalmente del disco duro)
    const newEpubBuffer: Buffer = await EpubProcessor.convertBuffer(fileData)

    // Escritura
    const parsedPath: path.ParsedPath = path.parse(inputFilePath)
    const outputFilePath: string = path.join(parsedPath.dir, `${parsedPath.name}_bionic.epub`)

    await fs.writeFile(outputFilePath, newEpubBuffer)

    return outputFilePath
  } catch (error) {
    console.error('Error crítico al procesar el EPUB:', error)
    throw error
  }
}