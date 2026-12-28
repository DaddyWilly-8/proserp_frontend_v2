import { Text, View } from '@react-pdf/renderer';
import pdfStyles from './pdf-styles';
import { useContext } from 'react';
import { LetterheadContext } from './PdfPage';

function PageFooter() {
  const { footer } = useContext(LetterheadContext);

  if (footer) return null;

  return (
    <View style={pdfStyles.footer}>
      <Text>Powered by: proserp.co.tz</Text>
    </View>
  );
}

export default PageFooter;
