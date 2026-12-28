import { Image, Page, View } from '@react-pdf/renderer';
import React, { createContext } from 'react';
import { Organization } from '@/types/auth-types';
import { getLetterhead, Letterhead } from './letterhead';
import pdfStyles from './pdf-styles';

// Lets PdfLogo, PageFooter and PageNumber make way for the images. It only
// applies inside PdfPage, so pages still using <Page> (thermal receipts) keep
// their layout.
export const LetterheadContext = createContext<Letterhead>({
  header: null,
  footer: null,
  hideContacts: false,
  hideTaxNumbers: false,
});

// Space between an image and the document body. The bottom one is larger to
// leave room for page numbers, matching the standard page padding.
const HEADER_GAP = 12;
const FOOTER_GAP = 30;

type PdfPageProps = Omit<React.ComponentProps<typeof Page>, 'size' | 'orientation'> & {
  organization?: Organization | null;
  size?: string;
  orientation?: string | null;
  children?: React.ReactNode;
};

// A <Page> that applies the organization's PDF template
function PdfPage({ organization, size = 'A4', orientation, style, children, ...pageProps }: PdfPageProps) {
  const letterhead = getLetterhead(organization, size, orientation);
  const { header, footer } = letterhead;

  return (
    <Page
      {...pageProps}
      size={size as 'A4'}
      orientation={orientation === 'landscape' ? 'landscape' : 'portrait'}
      style={[
        style ?? pdfStyles.page,
        header ? { paddingTop: header.height + HEADER_GAP } : {},
        footer ? { paddingBottom: footer.height + FOOTER_GAP } : {},
      ].flat()}
    >
      {header && (
        <View fixed style={{ position: 'absolute', top: 0, left: 0 }}>
          <Image
            src={header.src}
            style={{ width: header.width, height: header.height, objectFit: 'contain' }}
          />
        </View>
      )}
      <LetterheadContext.Provider value={letterhead}>
        {children}
      </LetterheadContext.Provider>
      {footer && (
        <View fixed style={{ position: 'absolute', bottom: 0, left: 0 }}>
          <Image
            src={footer.src}
            style={{ width: footer.width, height: footer.height, objectFit: 'contain' }}
          />
        </View>
      )}
    </Page>
  );
}

export default PdfPage;
