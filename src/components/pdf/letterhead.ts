import { Organization } from '@/types/auth-types';

// PDF points, portrait
const PAGE_SIZES: Record<string, [number, number]> = {
  A4: [595.28, 841.89],
  A3: [841.89, 1190.55],
};

// No single image may take more than this share of the page height
const MAX_HEIGHT_SHARE = 0.25;

export interface LetterheadImage {
  src: string;
  width: number;
  height: number;
}

export interface Letterhead {
  header: LetterheadImage | null;
  footer: LetterheadImage | null;
  // Set when the artwork already carries these, so documents don't repeat them
  hideContacts: boolean;
  hideTaxNumbers: boolean;
}

// The organization's header and footer images sized for the given page.
// Both are null unless the letterhead template is selected.
export function getLetterhead(
  organization: Organization | null | undefined,
  size: string = 'A4',
  orientation?: string | null
): Letterhead {
  const settings = organization?.settings;
  const [shortSide, longSide] = PAGE_SIZES[size] ?? PAGE_SIZES.A4;
  const isLandscape = orientation === 'landscape';
  const pageWidth = isLandscape ? longSide : shortSide;
  const maxHeight = (isLandscape ? shortSide : longSide) * MAX_HEIGHT_SHARE;

  const build = (src?: string | null, ratio?: number | null): LetterheadImage | null => {
    if (settings?.pdf_template !== 'letterhead' || !src || !ratio) return null;

    return { src, width: pageWidth, height: Math.min(pageWidth * ratio, maxHeight) };
  };

  const header = build(settings?.header_image_path, settings?.header_image_ratio);
  const footer = build(settings?.footer_image_path, settings?.footer_image_ratio);
  // Without any artwork there is nothing to have carried the details
  const hasArtwork = !!(header || footer);

  return {
    header,
    footer,
    hideContacts: hasArtwork && !!settings?.hide_letterhead_contacts,
    hideTaxNumbers: hasArtwork && !!settings?.hide_letterhead_tax_numbers,
  };
}
