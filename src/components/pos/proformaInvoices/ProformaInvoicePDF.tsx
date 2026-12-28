import { readableDate } from '@/app/helpers/input-sanitization-helpers';
import { Currency } from '@/components/masters/Currencies/CurrencyType';
import { MeasurementUnit } from '@/components/masters/measurementUnits/MeasurementUnitType';
import { Stakeholder } from '@/components/masters/stakeholders/StakeholderType';
import { Organization } from '@/types/auth-types';
import { Document, Image, Text, View } from '@react-pdf/renderer';
import PdfPage from '@/components/pdf/PdfPage';
import DocumentStakeholders from '../../pdf/DocumentStakeholders';
import PageFooter from '../../pdf/PageFooter';
import pdfStyles from '../../pdf/pdf-styles';
import PdfLogo from '../../pdf/PdfLogo';

interface Creator {
  name: string;
}

interface Product {
  name: string;
  description: string;
  vat_exempted?: boolean;
  main_photo?: { full_path: string } | null;
}

interface ProformaItem {
  id: number;
  product: Product;
  description?: string;
  measurement_unit: MeasurementUnit;
  quantity: number;
  rate: number;
}

interface Proforma {
  proformaNo: string;
  proforma_date: string;
  expiry_date?: string;
  items: ProformaItem[];
  amount: number;
  vat_amount: number;
  vat_percentage: number;
  currency: Currency;
  creator?: Creator;
  stakeholder?: Stakeholder;
  reference?: string | null;
  remarks?: string;
}

interface ProformaInvoicePDFProps {
  proforma: Proforma;
  organization: Organization;
}

function ProformaInvoicePDF({
  proforma,
  organization,
}: ProformaInvoicePDFProps) {
  const currencyCode = proforma.currency?.code;
  const mainColor = organization.settings?.main_color || '#2113AD';
  const lightColor = organization.settings?.light_color || '#bec5da';
  const contrastText = organization.settings?.contrast_text || '#FFFFFF';

  return (
    <Document
      title={`${proforma.proformaNo}`}
      author={`${proforma.creator?.name || ''}`}
      subject='Proforma Invoice'
      creator='ProsERP'
      producer='ProsERP'
      keywords={proforma.stakeholder?.name || ''}
    >
      <PdfPage organization={organization} size='A4'>
        <View style={{ ...pdfStyles.tableRow, marginBottom: 20 }}>
          <View
            style={{ flex: 1, maxWidth: organization?.logo_path ? 130 : 250 }}
          >
            <PdfLogo organization={organization} />
          </View>
          <View style={{ flex: 1, textAlign: 'right' }}>
            <Text style={{ ...pdfStyles.majorInfo, color: mainColor }}>
              PROFORMA INVOICE
            </Text>
            <Text style={{ ...pdfStyles.minInfo }}>{proforma.proformaNo}</Text>
          </View>
        </View>

        {proforma.stakeholder && (
          <DocumentStakeholders
            stakeholder={proforma.stakeholder}
            organization={organization}
          />
        )}

        <View style={{ ...pdfStyles.tableRow, marginBottom: 10 }}>
          <View style={{ flex: 1, padding: 2 }}>
            <Text style={{ ...pdfStyles.minInfo, color: mainColor }}>
              Proforma Date
            </Text>
            <Text style={{ ...pdfStyles.minInfo }}>
              {readableDate(proforma.proforma_date)}
            </Text>
          </View>
          {proforma?.reference && (
            <View style={{ flex: 1, padding: 2 }}>
              <Text style={{ ...pdfStyles.minInfo, color: mainColor }}>
                Reference
              </Text>
              <Text style={{ ...pdfStyles.minInfo }}>{proforma.reference}</Text>
            </View>
          )}
          {proforma?.expiry_date && (
            <View style={{ flex: 1, padding: 2 }}>
              <Text style={{ ...pdfStyles.minInfo, color: mainColor }}>
                Valid Until
              </Text>
              <Text style={{ ...pdfStyles.minInfo }}>
                {readableDate(proforma.expiry_date)}
              </Text>
            </View>
          )}
          <View style={{ flex: 2 }}>{/* Place holder */}</View>
        </View>

        <View style={{ ...pdfStyles.table, minHeight: 230 }}>
          <View style={pdfStyles.tableRow}>
            <Text
              style={{
                ...pdfStyles.tableHeader,
                backgroundColor: mainColor,
                color: contrastText,
                width: '5%',
              }}
            >
              S/N
            </Text>
            <Text
              style={{
                ...pdfStyles.tableHeader,
                backgroundColor: mainColor,
                color: contrastText,
                // flex: 3,
                width: '35%',
              }}
            >
              Product/Service
            </Text>
            <Text
              style={{
                ...pdfStyles.tableHeader,
                backgroundColor: mainColor,
                color: contrastText,
                // flex: 0.5,
                width: '10%',
              }}
            >
              Unit
            </Text>
            <Text
              style={{
                ...pdfStyles.tableHeader,
                backgroundColor: mainColor,
                color: contrastText,
                // flex: 0.8,
                width: '10%',
              }}
            >
              Quantity
            </Text>
            <Text
              style={{
                ...pdfStyles.tableCell,
                ...pdfStyles.tableHeader,
                ...pdfStyles.midInfo,
                backgroundColor: mainColor,
                color: contrastText,
                // flex: 1.2,
                width: proforma?.vat_percentage > 0 ? '16%' : '21%',
              }}
            >
              Price {proforma?.vat_percentage ? ' (Excl. )' : ''}
            </Text>
            {proforma?.vat_percentage > 0 && (
              <Text
                style={{
                  ...pdfStyles.tableCell,
                  ...pdfStyles.tableHeader,
                  ...pdfStyles.midInfo,
                  backgroundColor: mainColor,
                  color: contrastText,
                  // flex: 1,
                  width: '10%',
                }}
              >
                VAT
              </Text>
            )}
            <Text
              style={{
                ...pdfStyles.tableCell,
                ...pdfStyles.tableHeader,
                ...pdfStyles.midInfo,
                backgroundColor: mainColor,
                color: contrastText,
                // flex: 1.5,
                width: proforma?.vat_percentage > 0 ? '14%' : '19%',
              }}
            >
              Amount {proforma?.vat_percentage ? ' (Incl. )' : ''}
            </Text>
          </View>

          {proforma.items.map((proformaItem, index) => (
            <View key={proformaItem.id} style={pdfStyles.tableRow}>
              <Text
                style={{
                  ...pdfStyles.tableCell,
                  backgroundColor: index % 2 === 0 ? '#FFFFFF' : lightColor,
                  width: '5%',
                }}
              >
                {index + 1}
              </Text>
              <View
                style={{
                  ...pdfStyles.tableCell,
                  backgroundColor: index % 2 === 0 ? '#FFFFFF' : lightColor,
                  width: '35%',
                  flexDirection: 'row',
                  alignItems: 'flex-start',
                  gap: 4,
                }}
              >
                {proformaItem.product.main_photo?.full_path && (
                  <Image
                    src={proformaItem.product.main_photo.full_path}
                    style={{
                      width: 48,
                      height: 48,
                      borderRadius: 4,
                      flexShrink: 0,
                    }}
                  />
                )}
                <View style={{ flex: 1 }}>
                  <View
                    style={{
                      display: 'flex',
                      flexDirection: 'row',
                      alignItems: 'center',
                      gap: 1,
                    }}
                  >
                    <Text>{proformaItem.product.name}</Text>
                    {proformaItem.product.description && (
                      <Text
                        style={{ fontSize: 9, color: '#888', marginTop: 2 }}
                      >
                        {' ('}
                        {proformaItem.product.description}
                        {')'}
                      </Text>
                    )}
                  </View>
                  {proformaItem.description && (
                    <Text style={{ fontSize: 10, color: '#888', marginTop: 2 }}>
                      {proformaItem.description}
                    </Text>
                  )}
                </View>
              </View>
              <Text
                style={{
                  ...pdfStyles.tableCell,
                  backgroundColor: index % 2 === 0 ? '#FFFFFF' : lightColor,
                  width: '10%',
                }}
              >
                {proformaItem.measurement_unit.symbol}
              </Text>
              <Text
                style={{
                  ...pdfStyles.tableCell,
                  backgroundColor: index % 2 === 0 ? '#FFFFFF' : lightColor,
                  width: '10%',
                  textAlign: 'right',
                }}
              >
                {proformaItem.quantity}
              </Text>
              <Text
                style={{
                  ...pdfStyles.tableCell,
                  backgroundColor: index % 2 === 0 ? '#FFFFFF' : lightColor,
                  width: proforma?.vat_percentage > 0 ? '16%' : '21%',
                  textAlign: 'right',
                }}
              >
                {proformaItem.rate.toLocaleString('en-US', {
                  maximumFractionDigits: 2,
                  minimumFractionDigits: 2,
                })}
              </Text>
              {proforma?.vat_percentage > 0 && (
                <Text
                  style={{
                    ...pdfStyles.tableCell,
                    backgroundColor: index % 2 === 0 ? '#FFFFFF' : lightColor,
                    width: '10%',
                    textAlign: 'right',
                  }}
                >
                  {(!proformaItem.product?.vat_exempted
                    ? proforma.vat_percentage * proformaItem.rate * 0.01
                    : 0
                  ).toLocaleString('en-US', {
                    maximumFractionDigits: 2,
                    minimumFractionDigits: 2,
                  })}
                </Text>
              )}
              <Text
                style={{
                  ...pdfStyles.tableCell,
                  backgroundColor: index % 2 === 0 ? '#FFFFFF' : lightColor,
                  width: proforma?.vat_percentage > 0 ? '14%' : '19%',
                  textAlign: 'right',
                }}
              >
                {(
                  proformaItem.quantity *
                  proformaItem.rate *
                  (!proformaItem.product?.vat_exempted
                    ? (100 + proforma.vat_percentage) * 0.01
                    : 1)
                ).toLocaleString('en-US', {
                  maximumFractionDigits: 2,
                  minimumFractionDigits: 2,
                })}
              </Text>
            </View>
          ))}
        </View>

        <View style={{ ...pdfStyles.tableRow, marginTop: 4 }}>
          <Text style={{ textAlign: 'center', flex: 4.5 }}></Text>
          <Text
            style={{
              ...pdfStyles.tableHeader,
              backgroundColor: mainColor,
              color: contrastText,
              width: proforma?.vat_percentage > 0 ? '26%' : '21%',
              textAlign: 'left',
            }}
          >
            Total
          </Text>
          <Text
            style={{
              ...pdfStyles.tableHeader,
              backgroundColor: mainColor,
              color: contrastText,
              width: proforma?.vat_percentage > 0 ? '24%' : '19%',
              textAlign: 'right',
            }}
          >
            {proforma.amount?.toLocaleString('en-US', {
              style: 'currency',
              currency: currencyCode,
            })}
          </Text>
        </View>

        {proforma.vat_percentage > 0 && (
          <>
            <View style={{ ...pdfStyles.tableRow, marginTop: 4 }}>
              <Text style={{ textAlign: 'center', flex: 4.5 }}></Text>
              <Text
                style={{
                  ...pdfStyles.tableHeader,
                  backgroundColor: mainColor,
                  color: contrastText,
                  width: proforma?.vat_percentage > 0 ? '26%' : '21%',
                  textAlign: 'left',
                }}
              >
                VAT
              </Text>
              <Text
                style={{
                  ...pdfStyles.tableHeader,
                  backgroundColor: mainColor,
                  color: contrastText,
                  width: proforma?.vat_percentage > 0 ? '24%' : '19%',
                  textAlign: 'right',
                }}
              >
                {proforma.vat_amount?.toLocaleString('en-US', {
                  style: 'currency',
                  currency: currencyCode,
                })}
              </Text>
            </View>
            <View style={{ ...pdfStyles.tableRow, marginTop: 4 }}>
              <Text style={{ textAlign: 'center', flex: 4.5 }}></Text>
              <Text
                style={{
                  ...pdfStyles.tableHeader,
                  backgroundColor: mainColor,
                  color: contrastText,
                  width: proforma?.vat_percentage > 0 ? '26%' : '21%',
                  textAlign: 'left',
                }}
              >
                Grand Total (VAT Incl.)
              </Text>
              <Text
                style={{
                  ...pdfStyles.tableHeader,
                  backgroundColor: mainColor,
                  color: contrastText,
                  width: proforma?.vat_percentage > 0 ? '24%' : '19%',
                  textAlign: 'right',
                }}
              >
                {(proforma.amount + proforma.vat_amount).toLocaleString(
                  'en-US',
                  { style: 'currency', currency: currencyCode }
                )}
              </Text>
            </View>
          </>
        )}

        {proforma?.remarks && (
          <View style={{ ...pdfStyles.tableRow, marginTop: 5 }}>
            <View style={{ flex: 1 }}>
              <Text style={{ ...pdfStyles.minInfo, color: mainColor }}>
                Remarks
              </Text>
              <Text style={{ ...pdfStyles.minInfo }}>{proforma.remarks}</Text>
            </View>
          </View>
        )}

        <PageFooter />
      </PdfPage>
    </Document>
  );
}

export default ProformaInvoicePDF;
