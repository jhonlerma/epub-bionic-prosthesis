import { JSX, useState } from 'react'
import { Button, Box, Typography, Paper, Alert } from '@mui/material'
import CloudUploadIcon from '@mui/icons-material/CloudUpload'
import Icon from '../../../../resources/bionic-icon.svg'
import CheckIcon from '@mui/icons-material/Check'

export default function EpubUploader(): JSX.Element {
  const [selectedFilePath, setSelectedFilePath] = useState<string | null>(null)
  const [processedFilePath, setProcessedFilePath] = useState<string | null | undefined>(null)

  const handleSelectFile = async (): Promise<void> => {
    try {
      // Llamamos a la API de Electron para abrir la ventana nativa
      const filePath = await window.api.selectFile()

      if (filePath) {
        // filePath ya es un string con la ruta absoluta perfecta
        setSelectedFilePath(filePath)
        console.log('Ruta absoluta obtenida con éxito:', filePath)

        const processedResult = await window.api.processEpub(filePath)
        if (processedResult.success) {
          setProcessedFilePath(processedResult.outputPath)
        }
        console.log(processedResult)
      }
    } catch (error) {
      console.error('Error al seleccionar el archivo:', error)
    }
  }

  return (
    <Box sx={{ p: 4, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 2 }}>
      <Paper
        elevation={3}
        sx={{ p: 4, textAlign: 'center', border: '2px dashed #1976d2', backgroundColor: '#f5f9ff' }}
      >

        <img src="" alt="" srcSet={Icon} />

        <Typography variant="h5" gutterBottom>
          Agrégale a tus EPUB una prótesis para hacerlos biónicos
        </Typography>

        <Typography variant="body1" color="textSecondary" sx={{ mb: 3 }}>
          Selecciona tu libro EPUB para comenzar el implante
        </Typography>

        {/* Un botón puro de React, sin inputs ocultos */}
        <Button
          variant="contained"
          startIcon={<CloudUploadIcon />}
          size="large"
          onClick={handleSelectFile} // Asignamos el evento click normal
        >
          Seleccionar Archivo
        </Button>

        {selectedFilePath && (
          <Typography variant="subtitle1" sx={{ mt: 3, fontWeight: 'bold', color: 'success.main' }}>
            {/* Solo para mostrar el nombre en la UI, cortamos la ruta */}
            Archivo cargado: {selectedFilePath.split('\\').pop()?.split('/').pop()}
          </Typography>
        )}
      </Paper>
      {processedFilePath && (
        <Alert icon={<CheckIcon fontSize="inherit" />} severity="success">
          La operación ha sido un exito, se ha guardado el archivo convertido:
          <br />
          {processedFilePath}
        </Alert>
      )}
    </Box>
  )
}