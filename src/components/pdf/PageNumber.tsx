import { Text, View } from '@react-pdf/renderer';
import pdfStyles from './pdf-styles';
import { useContext } from 'react';
import { LetterheadContext } from './PdfPage';

const PageNumber = () => {
  const { footer } = useContext(LetterheadContext);

  return (
    <View style={{ ...pdfStyles.footer, bottom: 2 + (footer?.height ?? 0) }} fixed>
      <Text
        style={{ ...pdfStyles.minInfo, color: '#6d6d6e', marginTop: 2 }}
        render={({ pageNumber, totalPages }) =>
          `Page ${pageNumber} of ${totalPages}`
        }
      />
    </View>
  );
};

export default PageNumber;
