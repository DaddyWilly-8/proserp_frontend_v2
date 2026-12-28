import PageFooter from '@/components/pdf/PageFooter';
import pdfStyles from '@/components/pdf/pdf-styles';
import PdfLogo from '@/components/pdf/PdfLogo';
import { Organization } from '@/types/auth-types';
import { Document, Text, View } from '@react-pdf/renderer';
import PdfPage from '@/components/pdf/PdfPage';
import dayjs from 'dayjs';
import React from 'react';
import { zeroIfNegligible } from '@/lib/utils/amounts';

interface ProductSalesReportRow {
  groups?: Record<string, string | number> | null;
  product_id: number;
  product_name: string;
  unit_symbol?: string | null;
  quantity_ordered: number;
  quantity_dispatched: number;
  amount_ordered: number;
  amount_dispatched: number;
  payment_received: number;
}

interface ReportTotals {
  quantity_ordered: number;
  quantity_dispatched: number;
  amount_ordered: number;
  amount_dispatched: number;
  payment_received: number;
}

interface CollectionDistributionRow {
  id: number;
  name: string;
  amount: number;
}

interface ProductSalesReportPDFProps {
  organization: Organization;
  rows: ProductSalesReportRow[];
  totals: ReportTotals;
  collectionDistribution?: CollectionDistributionRow[];
  from: string;
  to: string;
  baseCurrencyCode: string;
  printedBy?: string;
}

// Values that round to zero (e.g. -0.0000001 from ordered minus dispatched) must not show a minus sign.
const roundTo2 = (value: number) => Math.round(value * 100) / 100 || 0;

const formatQuantity = (value: number, unitSymbol?: string | null) =>
  `${roundTo2(value).toLocaleString('en-US', { maximumFractionDigits: 2 })}${
    unitSymbol ? ` ${unitSymbol}` : ''
  }`;

const formatAmount = (value: number) =>
  zeroIfNegligible(value).toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });

const rowLabel = (row: ProductSalesReportRow) => {
  const others = Object.entries(row.groups || {}).filter(([key]) => key !== 'price');
  return others.length
    ? `${row.product_name} · ${others.map(([, value]) => String(value)).join(' · ')}`
    : row.product_name;
};
const rowPrice = (row: ProductSalesReportRow) =>
  row.groups && row.groups.price != null ? Number(row.groups.price) : null;

function ProductSalesReportPDF({
  organization,
  rows,
  totals,
  collectionDistribution = [],
  from,
  to,
  baseCurrencyCode,
  printedBy,
}: ProductSalesReportPDFProps) {
  const mainColor = organization.settings?.main_color || '#2113AD';
  const contrastText = organization.settings?.contrast_text || '#FFFFFF';

  const showPrice = rows.some((row) => rowPrice(row) !== null);

  return (
    <Document
      title={`Product Sales Report | ${organization.name}`}
      creator={`${printedBy || ''} | Powered By ProsERP`}
      producer='ProsERP'
    >
      <PdfPage organization={organization} size='A4' orientation='landscape'>
        <View style={{ ...pdfStyles.tableRow, marginBottom: 15 }}>
          <View style={{ flex: 1, maxWidth: organization?.logo_path ? 130 : 250 }}>
            <PdfLogo organization={organization} />
          </View>
          <View style={{ flex: 1, textAlign: 'right' }}>
            <Text style={{ ...pdfStyles.majorInfo, color: mainColor }}>
              PRODUCT SALES REPORT
            </Text>
            <Text style={{ ...pdfStyles.minInfo }}>
              {dayjs(from).format('DD MMM YYYY HH:mm')} to {dayjs(to).format('DD MMM YYYY HH:mm')}
            </Text>
            <Text style={{ ...pdfStyles.minInfo }}>
              Amounts in base currency ({baseCurrencyCode})
            </Text>
          </View>
        </View>

        <View style={{ ...pdfStyles.table, marginTop: 10 }}>
          <View style={pdfStyles.tableRow}>
            <Text style={{ ...pdfStyles.tableHeader, backgroundColor: mainColor, color: contrastText, flex: 2.5 }}>
              Product
            </Text>
            {showPrice && (
              <Text style={{ ...pdfStyles.tableHeader, backgroundColor: mainColor, color: contrastText, flex: 1.2, textAlign: 'right' }}>
                Price
              </Text>
            )}
            <Text style={{ ...pdfStyles.tableHeader, backgroundColor: mainColor, color: contrastText, flex: 1.4, textAlign: 'right' }}>
              Qty Ordered
            </Text>
            <Text style={{ ...pdfStyles.tableHeader, backgroundColor: mainColor, color: contrastText, flex: 1.4, textAlign: 'right' }}>
              Qty Dispatched
            </Text>
            <Text style={{ ...pdfStyles.tableHeader, backgroundColor: mainColor, color: contrastText, flex: 1.4, textAlign: 'right' }}>
              Qty Undispatched
            </Text>
            <Text style={{ ...pdfStyles.tableHeader, backgroundColor: mainColor, color: contrastText, flex: 1.6, textAlign: 'right' }}>
              Amount Ordered
            </Text>
            <Text style={{ ...pdfStyles.tableHeader, backgroundColor: mainColor, color: contrastText, flex: 1.6, textAlign: 'right' }}>
              Amount Dispatched
            </Text>
            <Text style={{ ...pdfStyles.tableHeader, backgroundColor: mainColor, color: contrastText, flex: 1.6, textAlign: 'right' }}>
              Amount Undispatched
            </Text>
            <Text style={{ ...pdfStyles.tableHeader, backgroundColor: mainColor, color: contrastText, flex: 1.6, textAlign: 'right' }}>
              Payment Received
            </Text>
          </View>

          {rows.map((row, index) => (
            <View
              key={`${row.product_id}-${row.groups ? JSON.stringify(row.groups) : ''}`}
              style={{
                ...pdfStyles.tableRow,
                backgroundColor: index % 2 === 0 ? '#FFFFFF' : '#f0f0f0',
              }}
            >
              <Text style={{ ...pdfStyles.tableCell, flex: 2.5 }}>{rowLabel(row)}</Text>
              {showPrice && (
                <Text style={{ ...pdfStyles.tableCell, flex: 1.2, textAlign: 'right' }}>
                  {rowPrice(row) !== null ? formatAmount(rowPrice(row) as number) : ''}
                </Text>
              )}
              <Text style={{ ...pdfStyles.tableCell, flex: 1.4, textAlign: 'right' }}>
                {formatQuantity(row.quantity_ordered, row.unit_symbol)}
              </Text>
              <Text style={{ ...pdfStyles.tableCell, flex: 1.4, textAlign: 'right' }}>
                {formatQuantity(row.quantity_dispatched, row.unit_symbol)}
              </Text>
              <Text style={{ ...pdfStyles.tableCell, flex: 1.4, textAlign: 'right' }}>
                {formatQuantity(
                  row.quantity_ordered - row.quantity_dispatched,
                  row.unit_symbol
                )}
              </Text>
              <Text style={{ ...pdfStyles.tableCell, flex: 1.6, textAlign: 'right' }}>
                {formatAmount(row.amount_ordered)}
              </Text>
              <Text style={{ ...pdfStyles.tableCell, flex: 1.6, textAlign: 'right' }}>
                {formatAmount(row.amount_dispatched)}
              </Text>
              <Text style={{ ...pdfStyles.tableCell, flex: 1.6, textAlign: 'right' }}>
                {formatAmount(row.amount_ordered - row.amount_dispatched)}
              </Text>
              <Text style={{ ...pdfStyles.tableCell, flex: 1.6, textAlign: 'right' }}>
                {formatAmount(row.payment_received)}
              </Text>
            </View>
          ))}

          <View style={{ ...pdfStyles.tableRow, backgroundColor: '#d5d5d5' }}>
            <Text style={{ ...pdfStyles.tableHeader, flex: 2.5 }}>Total</Text>
            {showPrice && <Text style={{ ...pdfStyles.tableHeader, flex: 1.2 }}> </Text>}
            <Text style={{ ...pdfStyles.tableHeader, flex: 1.4, textAlign: 'right' }}>
              {roundTo2(totals.quantity_ordered).toLocaleString('en-US', { maximumFractionDigits: 2 })}
            </Text>
            <Text style={{ ...pdfStyles.tableHeader, flex: 1.4, textAlign: 'right' }}>
              {roundTo2(totals.quantity_dispatched).toLocaleString('en-US', { maximumFractionDigits: 2 })}
            </Text>
            <Text style={{ ...pdfStyles.tableHeader, flex: 1.4, textAlign: 'right' }}>
              {roundTo2(totals.quantity_ordered - totals.quantity_dispatched).toLocaleString('en-US', { maximumFractionDigits: 2 })}
            </Text>
            <Text style={{ ...pdfStyles.tableHeader, flex: 1.6, textAlign: 'right' }}>
              {formatAmount(totals.amount_ordered)}
            </Text>
            <Text style={{ ...pdfStyles.tableHeader, flex: 1.6, textAlign: 'right' }}>
              {formatAmount(totals.amount_dispatched)}
            </Text>
            <Text style={{ ...pdfStyles.tableHeader, flex: 1.6, textAlign: 'right' }}>
              {formatAmount(totals.amount_ordered - totals.amount_dispatched)}
            </Text>
            <Text style={{ ...pdfStyles.tableHeader, flex: 1.6, textAlign: 'right' }}>
              {formatAmount(totals.payment_received)}
            </Text>
          </View>
        </View>

        {!!collectionDistribution.length && (
          <View style={{ ...pdfStyles.table, marginTop: 15, width: 260 }}>
            <View style={pdfStyles.tableRow}>
              <Text style={{ ...pdfStyles.tableHeader, backgroundColor: mainColor, color: contrastText, flex: 1.5 }}>
                Collection Distribution
              </Text>
              <Text style={{ ...pdfStyles.tableHeader, backgroundColor: mainColor, color: contrastText, flex: 1, textAlign: 'right' }}>
                {' '}
              </Text>
            </View>
            {collectionDistribution.map((cd, index) => (
              <View
                key={cd.id}
                style={{
                  ...pdfStyles.tableRow,
                  backgroundColor: index % 2 === 0 ? '#FFFFFF' : '#f0f0f0',
                }}
              >
                <Text style={{ ...pdfStyles.tableCell, flex: 1.5 }}>{cd.name}</Text>
                <Text style={{ ...pdfStyles.tableCell, flex: 1, textAlign: 'right' }}>
                  {formatAmount(cd.amount)}
                </Text>
              </View>
            ))}
            <View style={{ ...pdfStyles.tableRow, backgroundColor: '#d5d5d5' }}>
              <Text style={{ ...pdfStyles.tableHeader, flex: 1.5 }}>Total</Text>
              <Text style={{ ...pdfStyles.tableHeader, flex: 1, textAlign: 'right' }}>
                {formatAmount(
                  collectionDistribution.reduce((sum, cd) => sum + (cd.amount || 0), 0)
                )}
              </Text>
            </View>
          </View>
        )}

        <PageFooter />
      </PdfPage>
    </Document>
  );
}

export default ProductSalesReportPDF;
