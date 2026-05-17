import * as fs from 'fs/promises'
import * as path from 'path'
import JSZip from 'jszip'
import * as cheerio from 'cheerio'
import type { Element, AnyNode } from 'domhandler'

const applyBionicFormatToWord = (word: string): string => {
  if (!word.trim()) return word

  if (word.length === 1) return `<b>${word}</b>`

  const splitIndex: number = Math.ceil(word.length / 2)
  const boldPart: string = word.slice(0, splitIndex)
  const restPart: string = word.slice(splitIndex)

  return `<b>${boldPart}</b>${restPart}`
}

const processTextNode = (text: string): string => {
  return text.split(/(\s+)/).map(applyBionicFormatToWord).join('')
}

export const convertEpubToBionic = async (inputFilePath: string): Promise<string> => {
  // Leer archivo
  const fileData: Buffer = await fs.readFile(inputFilePath)
  const zip: JSZip = await JSZip.loadAsync(fileData)

  // Iterar sobre los archivos internos
  const files: [string, JSZip.JSZipObject][] = Object.entries(zip.files)

  for (const [relativePath, zipEntry] of files) {
    if (!zipEntry.dir && (relativePath.endsWith('.xhtml') || relativePath.endsWith('.html'))) {
      const content: string = await zipEntry.async('string')
      const $: cheerio.CheerioAPI = cheerio.load(content, { xmlMode: true })

      // Procesar nodos de texto estrictamente
      $('p, h1, h2, h3, h4, h5, h6, span, div').each((_, element: Element) => {
        $(element)
          .contents()
          .each((_, child: AnyNode) => {
            // Comprobación de tipo estricta para nodos de texto en Cheerio
            if (child.type === 'text' && 'data' in child && typeof child.data === 'string') {
              const bionicText: string = processTextNode(child.data)
              $(child).replaceWith(bionicText)
            }
          })
      })

      // Actualizar el ZIP
      zip.file(relativePath, $.html())
    }
  }

  // Generar y guardar el nuevo archivo
  const newEpubBuffer: Buffer = await zip.generateAsync({ type: 'nodebuffer' })
  const parsedPath: path.ParsedPath = path.parse(inputFilePath)
  const outputFilePath: string = path.join(parsedPath.dir, `${parsedPath.name}_bionic.epub`)

  await fs.writeFile(outputFilePath, newEpubBuffer)

  return outputFilePath
}
