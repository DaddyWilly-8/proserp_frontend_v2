import { Image, Text } from '@react-pdf/renderer'
import React, { useContext } from 'react'
import pdfStyles from './pdf-styles'
import { Organization } from '@/types/auth-types'
import { LetterheadContext } from './PdfPage'

function PdfLogo({organization}:{organization: Organization}) {
  const { header } = useContext(LetterheadContext)

  if (header) return null

  return !!organization?.logo_path ? (
    <Image
      src={organization.logo_path}
    />
  ) : <Text style={pdfStyles.majorInfo}>{organization.name}</Text>
}

export default PdfLogo