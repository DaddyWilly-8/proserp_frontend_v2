import { Fragment, JSX } from 'react';
import { readableDate } from '@/app/helpers/input-sanitization-helpers';
import pdfStyles from '@/components/pdf/pdf-styles';
import PdfLogo from '@/components/pdf/PdfLogo';
import { Document, StyleSheet, Text, View } from '@react-pdf/renderer';
import PdfPage from '@/components/pdf/PdfPage';
import { getLetterhead } from '@/components/pdf/letterhead';
import { OutputReportResponse } from './productionReportsServices';
import { Organization } from '@/types/auth-types';
import { useTheme } from '@mui/material';

interface UserLike {
  name?: string;
}

interface ProductionOutputReportPdfProps {
  reportData: OutputReportResponse;
  organization?: Organization | null;
  user?: UserLike | null;
  dictionary: any;
}

type SummaryProduct = OutputReportResponse['summary']['products'][number];
type OutputBatch = OutputReportResponse['batches'][number];
type OutputItem = OutputBatch['outputs'][number];
type ByProductItem = OutputBatch['by_products'][number];

interface ColumnDefinition {
  label: string;
  width: string;
  right?: boolean;
}

const styles = StyleSheet.create({
  page: {
    flexDirection: 'column',
    padding: 30,
    fontSize: 8,
    fontFamily: 'Helvetica',
  },
  headerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 16,
  },
  kpiRow: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 14,
  },
  kpiCard: {
    flex: 1,
    borderWidth: 0.5,
    borderColor: '#CCCCCC',
    borderRadius: 3,
    padding: 8,
  },
  kpiLabel: {
    fontSize: 7,
    marginBottom: 3,
    fontFamily: 'Helvetica-Bold',
    textTransform: 'uppercase',
  },
  kpiValue: {
    fontSize: 11,
    fontFamily: 'Helvetica-Bold',
  },
  sectionHeading: {
    fontSize: 9,
    fontFamily: 'Helvetica-Bold',
    marginBottom: 5,
    marginTop: 10,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  table: {
    width: '100%',
  },
  tableCell: {
    fontSize: 8,
    paddingHorizontal: 2,
  },
  tableCellRight: {
    fontSize: 8,
    paddingHorizontal: 2,
    textAlign: 'right',
  },
  batchBlock: {
    marginBottom: 10,
    borderWidth: 0.5,
    borderColor: '#DDDDDD',
    borderRadius: 2,
  },
  subSectionHeading: {
    fontSize: 7,
    fontFamily: 'Helvetica-Bold',
    paddingHorizontal: 6,
    paddingVertical: 3,
    textTransform: 'uppercase',
    letterSpacing: 0.3,
    color: '#444444',
  },
  subTableRow: {
    flexDirection: 'row',
    paddingVertical: 3,
    paddingHorizontal: 10,
  },
  subTableRowAlt: {
    backgroundColor: '#FAFAFA',
  },
  subTableCell: {
    fontSize: 7.5,
    paddingHorizontal: 2,
  },
  subTableCellRight: {
    fontSize: 7.5,
    paddingHorizontal: 2,
    textAlign: 'right',
  },
  footer: {
    position: 'absolute',
    bottom: 16,
    left: 30,
    right: 30,
    flexDirection: 'row',
    justifyContent: 'space-between',
    borderTopWidth: 0.5,
    borderTopColor: '#CCCCCC',
    paddingTop: 4,
  },
  footerText: {
    fontSize: 7,
    color: '#888888',
  },
});

const formatCurrency = (value: number | string | undefined): string =>
  Number(value || 0).toLocaleString(undefined, {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });

const formatQuantity = (value: number | string | undefined): string =>
  Number(value || 0).toLocaleString(undefined, {
    minimumFractionDigits: 3,
    maximumFractionDigits: 3,
  });

const formatUnitCost = (value: number | string | undefined): string =>
  Number(value || 0).toLocaleString(undefined, {
    minimumFractionDigits: 3,
    maximumFractionDigits: 3,
  });

interface SectionHeadingProps {
  label: string;
  color: string;
}

function SectionHeading({ label, color }: SectionHeadingProps): JSX.Element {
  return <Text style={[styles.sectionHeading, { color, textAlign: 'center' }]}>{label}</Text>;
}

interface TableHeaderRowProps {
  columns: ColumnDefinition[];
  contrastText: string;
  mainColor: string;
}

function TableHeaderRow({
  columns,
  contrastText,
  mainColor,
}: TableHeaderRowProps): JSX.Element {
  return (
    <View style={pdfStyles.tableRow}>
      {columns.map((column) => (
        <Text
          key={`${column.label}-${column.width}`}
          style={[
            column.right ? styles.tableCellRight : styles.tableCell,
            {
              ...pdfStyles.tableHeader,
              backgroundColor: mainColor,
              color: contrastText,
              width: column.width,
            },
          ]}
        >
          {column.label}
        </Text>
      ))}
    </View>
  );
}

interface ProductSummaryTableProps {
  products?: SummaryProduct[];
  mainColor: string;
  contrastText: string;
  lightColor: string;
  dict: any;
}

function ProductSummaryTable({
  products,
  mainColor,
  contrastText,
  lightColor,
  dict,
}: ProductSummaryTableProps): JSX.Element {
  const columns: ColumnDefinition[] = [
    { label: dict.finishedProduct, width: '20%' },
    { label: dict.unit, width: '16%' },
    { label: dict.qtyProduced, width: '16%' },
    { label: dict.avgUnitCost, width: '16%' },
    { label: dict.totalValue, width: '16%' },
    { label: dict.batches, width: '16%' },
  ];

  return (
    <View style={styles.table}>
      <TableHeaderRow
        columns={columns}
        contrastText={contrastText}
        mainColor={mainColor}
      />
      {(products || []).map((item, index) => (
        <View
          key={`${item.product?.id || index}-${index}`}
          style={pdfStyles.tableRow}
        >
          <Text
            style={{
              ...pdfStyles.tableCell,
              width: '20%',
              backgroundColor: index % 2 === 0 ? '#FFFFFF' : lightColor,
            }}
          >
            {item.product?.name}
          </Text>
          <Text
            style={{
              ...pdfStyles.tableCell,
              width: '16%',
              backgroundColor: index % 2 === 0 ? '#FFFFFF' : lightColor,
            }}
          >
            {item.measurement_unit?.symbol || item.measurement_unit?.name}
          </Text>
          <Text
            style={{
              ...pdfStyles.tableCell,
              width: '16%',
              textAlign: 'right',
              backgroundColor: index % 2 === 0 ? '#FFFFFF' : lightColor,
            }}
          >
            {formatQuantity(item.total_quantity)}
          </Text>
          <Text
            style={{
              ...pdfStyles.tableCell,
              width: '16%',
              textAlign: 'right',
              backgroundColor: index % 2 === 0 ? '#FFFFFF' : lightColor,
            }}
          >
            {formatUnitCost(item.average_unit_cost)}
          </Text>
          <Text
            style={{
              ...pdfStyles.tableCell,
              width: '16%',
              textAlign: 'right',
              backgroundColor: index % 2 === 0 ? '#FFFFFF' : lightColor,
            }}
          >
            {formatCurrency(item.total_value)}
          </Text>
          <Text
            style={{
              ...pdfStyles.tableCell,
              width: '16%',
              textAlign: 'right',
              backgroundColor: index % 2 === 0 ? '#FFFFFF' : lightColor,
            }}
          >
            {item.batch_count}
          </Text>
        </View>
      ))}
    </View>
  );
}

interface BatchBlockProps {
  batch: OutputBatch;
  mainColor: string;
  contrastText: string;
  lightColor: string;
  dict: any;
}

function BatchBlock({
  batch,
  mainColor,
  contrastText,
  lightColor,
  dict,
}: BatchBlockProps): JSX.Element {
  const outputColumns: ColumnDefinition[] = [
    { label: dict.sn, width: '8%' },
    { label: dict.product, width: '18%' },
    { label: dict.unit, width: '14%' },
    { label: dict.qty, width: '15%', right: true },
    { label: dict.unitCost, width: '15%', right: true },
    { label: dict.totalValue, width: '15%', right: true },
    { label: dict.valuePercent, width: '15%', right: true },
  ];

  const byProductColumns: ColumnDefinition[] = [
    { label: dict.product, width: '20%' },
    { label: dict.unit, width: '20%' },
    { label: dict.qty, width: '20%', right: true },
    { label: dict.marketValuePerUnit, width: '20%', right: true },
    { label: dict.totalMarketValue, width: '20%', right: true },
  ];

  return (
    <View style={styles.batchBlock} wrap={false}>
      <View style={{ ...pdfStyles.tableRow, fontWeight: 'bold' }}>
        <Text style={{ ...pdfStyles.tableCell, width: '20%' }}>
          {readableDate(batch.start_date, true)} - {readableDate(batch.end_date, true)}
        </Text>
        <Text style={{ ...pdfStyles.tableCell, width: '20%' }}>
          {batch.work_center?.name}
        </Text>
        <Text style={{ ...pdfStyles.tableCell, width: '20%' }}>
          {batch.work_center?.cost_center?.name}
        </Text>
        <Text style={{ ...pdfStyles.tableCell, textAlign: 'right', width: '20%' }}>
          {formatCurrency(batch.total_output_value)}
        </Text>
        <Text style={{ ...pdfStyles.tableCell, textAlign: 'right', width: '20%' }}>
          {formatCurrency(batch.total_by_product_value)}
        </Text>
      </View>

      <Text style={{ ...styles.subSectionHeading, textAlign: 'center', fontWeight: 'bold' }}>{dict.outputs}</Text>
      <View style={pdfStyles.tableRow}>
        {outputColumns.map((column) => (
          <Text
            key={`${column.label}-${column.width}`}
            style={{
              ...pdfStyles.tableHeader,
              backgroundColor: mainColor,
              color: contrastText,
              width: column.width,
            }}
          >
            {column.label}
          </Text>
        ))}
      </View>
      {(batch.outputs || []).map((output: OutputItem, index) => (
        <View key={output.id} style={pdfStyles.tableRow}>
          <Text
            style={{
              ...pdfStyles.tableCell,
              backgroundColor: index % 2 === 0 ? '#FFFFFF' : lightColor,
              width: '8%',
            }}
          >
            {index + 1}.
          </Text>
          <Text
            style={{
              ...pdfStyles.tableCell,
              backgroundColor: index % 2 === 0 ? '#FFFFFF' : lightColor,
              width: '18%',
            }}
          >
            {output.product?.name}
          </Text>
          <Text
            style={{
              ...pdfStyles.tableCell,
              backgroundColor: index % 2 === 0 ? '#FFFFFF' : lightColor,
              width: '14%',
            }}
          >
            {output.measurement_unit?.symbol}
          </Text>
          <Text
            style={{
              ...pdfStyles.tableCell,
              backgroundColor: index % 2 === 0 ? '#FFFFFF' : lightColor,
              width: '15%',
              textAlign: 'right',
            }}
          >
            {formatQuantity(output.quantity)}
          </Text>
          <Text
            style={{
              ...pdfStyles.tableCell,
              backgroundColor: index % 2 === 0 ? '#FFFFFF' : lightColor,
              width: '15%',
              textAlign: 'right',
            }}
          >
            {formatUnitCost(output.unit_cost)}
          </Text>
          <Text
            style={{
              ...pdfStyles.tableCell,
              backgroundColor: index % 2 === 0 ? '#FFFFFF' : lightColor,
              width: '15%',
              textAlign: 'right',
            }}
          >
            {formatCurrency(output.total_value)}
          </Text>
          <Text
            style={{
              ...pdfStyles.tableCell,
              backgroundColor: index % 2 === 0 ? '#FFFFFF' : lightColor,
              width: '15%',
              textAlign: 'right',
            }}
          >
            {formatQuantity(output.value_percentage)}%
          </Text>
        </View>
      ))}

      {(batch.by_products || []).length > 0 && (
        <>
          <Text style={[styles.subSectionHeading, { marginTop: 4 }]}>{dict.byProducts}</Text>
          <View
            style={{
              ...pdfStyles.tableRow,
              backgroundColor: mainColor,
              paddingHorizontal: 10,
            }}
          >
            {byProductColumns.map((column) => (
              <Text
                key={`${column.label}-${column.width}`}
                style={{
                  ...(column.right ? styles.subTableCellRight : styles.subTableCell),
                  width: column.width,
                  color: contrastText,
                  fontFamily: 'Helvetica-Bold',
                  fontSize: 7.5,
                }}
              >
                {column.label}
              </Text>
            ))}
          </View>
          {(batch.by_products || []).map((byProduct: ByProductItem, index) => (
            <View
              key={byProduct.id}
              style={
                index % 2 !== 0
                  ? [styles.subTableRow, { backgroundColor: lightColor }]
                  : styles.subTableRow
              }
            >
              <Text style={{ ...styles.subTableCell, width: '20%' }}>
                {byProduct.product?.name}
              </Text>
              <Text style={{ ...styles.subTableCell, width: '20%' }}>
                {byProduct.measurement_unit?.symbol}
              </Text>
              <Text style={{ ...styles.subTableCellRight, width: '20%' }}>
                {formatQuantity(byProduct.quantity)}
              </Text>
              <Text style={{ ...styles.subTableCellRight, width: '20%' }}>
                {formatCurrency(byProduct.market_value_per_unit)}
              </Text>
              <Text style={{ ...styles.subTableCellRight, width: '20%' }}>
                {formatCurrency(byProduct.total_market_value)}
              </Text>
            </View>
          ))}
        </>
      )}
    </View>
  );
}

function ProductionOutputReportPdf({
  reportData,
  organization,
  user,
  dictionary,
}: ProductionOutputReportPdfProps): JSX.Element {
  const dict = dictionary.reports.productionReports;
  const mainColor = organization?.settings?.main_color || "#2113AD";
  const lightColor = organization?.settings?.light_color || "#bec5da";
  const contrastText = organization?.settings?.contrast_text || "#FFFFFF";

  const { period, summary, batches } = reportData;
  const userName = user?.name || '';
  const periodLabel = `${readableDate(period?.from, true)} - ${readableDate(period?.to, true)}`;
  const printedOn = readableDate(new Date().toISOString(), true);

  const batchHeaderColumns: ColumnDefinition[] = [
    { label: dict.duration, width: '20%' },
    { label: dict.workCenter, width: '20%' },
    { label: dict.costCenter, width: '20%' },
    { label: dict.outputValue, width: '20%', right: true },
    { label: dict.byProductVal, width: '20%', right: true },
  ];

  return (
    <Document
      title={`${dict.productionOutputReport} ${periodLabel}`}
      author={userName}
      creator='ERP System'
    >
      <PdfPage organization={organization as Organization} size='A4' orientation='landscape' style={styles.page}>
        <View style={styles.headerRow}>
          <View style={{ flex: 1, maxWidth: 120 }}>
            <PdfLogo organization={organization as Organization} />
          </View>
          <View style={{ flex: 1, textAlign: 'right' }}>
            <Text style={{ ...pdfStyles.majorInfo, color: mainColor }}>
              {dict.productionOutputReport}
            </Text>
            <Text style={pdfStyles.minInfo}>{dict.period}: {periodLabel}</Text>
          </View>
        </View>

        <View style={{ ...pdfStyles.tableRow, marginTop: 10, marginBottom: 10 }}>
          <View style={{ flex: 1, padding: 2 }}>
            <Text style={{ ...pdfStyles.minInfo, color: mainColor }}>
              {dict.printedBy}
            </Text>
            <Text style={pdfStyles.minInfo}>{userName}</Text>
          </View>
          <View style={{ flex: 1, padding: 2 }}>
            <Text style={{ ...pdfStyles.minInfo, color: mainColor }}>
              {dict.printedOn}
            </Text>
            <Text style={pdfStyles.minInfo}>{printedOn}</Text>
          </View>
        </View>

        <View style={styles.kpiRow}>
          <View style={[styles.kpiCard]}>
            <Text style={[styles.kpiLabel, { color: mainColor }]}>{dict.totalBatches}</Text>
            <Text style={pdfStyles.minInfo}>
              {summary?.total_batches ?? 0}
            </Text>
          </View>
          <View style={[styles.kpiCard]}>
            <Text style={[styles.kpiLabel, { color: mainColor }]}>{dict.totalOutputValue}</Text>
            <Text style={pdfStyles.minInfo}>
              {formatCurrency(summary?.total_output_value)}
            </Text>
          </View>
          <View style={[styles.kpiCard]}>
            <Text style={[styles.kpiLabel, { color: mainColor }]}>{dict.byProductValue}</Text>
            <Text style={pdfStyles.minInfo}>
              {formatCurrency(summary?.total_by_product_value)}
            </Text>
          </View>
        </View>

        <SectionHeading label={dict.productSummary} color={mainColor} />
        <ProductSummaryTable
          products={summary?.products}
          mainColor={mainColor}
          contrastText={contrastText}
          lightColor={lightColor}
          dict={dict}
        />

        <SectionHeading label={dict.batchDetail} color={mainColor} />
        {(batches || []).map((batch, index) => (
          <Fragment key={batch.id || index}>
            <Text
              style={{
                ...pdfStyles.minInfo,
                fontWeight: 'bold',
                textAlign: 'center',
                color: mainColor,
                marginTop: index > 0 ? 20 : 4,
                marginBottom: 2,
              }}
            >
              {batch.batchNo}
            </Text>
            <View
              style={{
                ...pdfStyles.tableRow,
              }}
            >
              {batchHeaderColumns.map((column) => (
                <Text
                  key={`${column.label}-${column.width}`}
                  style={{
                    ...pdfStyles.tableHeader,
                    backgroundColor: mainColor,
                    color: contrastText,
                    width: column.width,
                  }}
                >
                  {column.label}
                </Text>
              ))}
            </View>
            <BatchBlock
              batch={batch}
              mainColor={mainColor}
              contrastText={contrastText}
              lightColor={lightColor}
              dict={dict}
            />
          </Fragment>
        ))}

        <View style={[styles.footer, { bottom: 16 + (getLetterhead(organization, 'A4', 'landscape').footer?.height ?? 0) }]} fixed>
          <Text style={styles.footerText}>{dict.productionOutputReport}</Text>
          <Text
            style={styles.footerText}
            render={({ pageNumber, totalPages }) =>
              dict.pageXofY.replace('{page}', String(pageNumber)).replace('{total}', String(totalPages))
            }
          />
          <Text style={styles.footerText}>{dict.period}: {periodLabel}</Text>
        </View>
      </PdfPage>
    </Document>
  );
}

export default ProductionOutputReportPdf;