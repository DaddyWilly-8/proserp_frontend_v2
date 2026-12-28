import { readableDate } from '@/app/helpers/input-sanitization-helpers';
import pdfStyles from '@/components/pdf/pdf-styles';
import PdfLogo from '@/components/pdf/PdfLogo';
import { Document, Font, Text, View } from '@react-pdf/renderer';
import PdfPage from '@/components/pdf/PdfPage';
import { getLetterhead } from '@/components/pdf/letterhead';
import {
  formatQuantity,
  formatSigned,
  groupByStation,
  signedValue,
  totalValue,
  summarizeAdjustments,
  totalsByProduct,
} from './summarizeAdjustments';

const MUTED = '#6B7280';
const LINE = '#E5E7EB';
const TINT = '#F7F7F9';
const GAIN = '#15803D';
const LOSS = '#B91C1C';

const netColor = (value) => (value > 0 ? GAIN : value < 0 ? LOSS : '#111827');

function TankAdjustmentsReportPDF({ reportData, organization, filters, stationNames, dictionary }) {
  const t = dictionary.reports.fuelStationReports.tankAdjustments;
  const mainColor = organization.settings?.main_color || '#2113AD';
  const contrastText = organization.settings?.contrast_text || '#FFFFFF';

  Font.registerHyphenationCallback((word) => [word]);

  const cell = { fontSize: 8, paddingVertical: 4, paddingHorizontal: 5 };

  const header = (
    <View
      style={{
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'flex-end',
        borderBottomWidth: 2,
        borderBottomColor: mainColor,
        paddingBottom: 8,
        marginBottom: 14,
      }}
    >
      <View style={{ maxWidth: organization?.logo_path ? 130 : 280 }}>
        <PdfLogo organization={organization} />
      </View>
      <View style={{ alignItems: 'flex-end', maxWidth: 460 }}>
        <Text style={{ fontSize: 16, color: mainColor }}>{t.title}</Text>
        <Text style={{ fontSize: 9, marginTop: 3 }}>{stationNames || t.allStations}</Text>
        <Text style={{ fontSize: 9, marginTop: 2, color: MUTED }}>
          {`${readableDate(filters.from, true)} - ${readableDate(filters.to, true)}`}
        </Text>
      </View>
    </View>
  );

  const tableHead = (columns, props = {}) => (
    <View style={{ flexDirection: 'row', backgroundColor: mainColor }} {...props}>
      {columns.map((column) => (
        <Text
          key={column.label}
          style={{ ...cell, width: column.width, color: contrastText, textAlign: column.number ? 'right' : 'left' }}
        >
          {column.label}
        </Text>
      ))}
    </View>
  );

  const tableRow = (columns, row, index, key) => (
    <View
      key={key}
      wrap={false}
      style={{
        flexDirection: 'row',
        borderBottomWidth: 0.5,
        borderBottomColor: LINE,
        backgroundColor: index % 2 ? TINT : '#FFFFFF',
      }}
    >
      {columns.map((column) => (
        <Text
          key={column.label}
          style={{
            ...cell,
            width: column.width,
            textAlign: column.number ? 'right' : 'left',
            color: column.color ? column.color(row) : '#111827',
          }}
        >
          {column.value(row)}
        </Text>
      ))}
    </View>
  );

  const signedQuantity = (row) => (row.operator === '+' ? row.quantity : -row.quantity);

  const summaryColumns = [
    { label: t.station, width: '20%', value: (row) => row.station },
    { label: t.tank, width: '19%', value: (row) => row.tank },
    { label: t.product, width: '14%', value: (row) => row.product },
    { label: t.added, width: '11%', number: true, value: (row) => formatQuantity(row.added) },
    { label: t.removed, width: '11%', number: true, value: (row) => formatQuantity(row.removed) },
    { label: t.net, width: '11%', number: true, value: (row) => formatSigned(row.net), color: (row) => netColor(row.net) },
    { label: t.netValue, width: '14%', number: true, value: (row) => formatSigned(row.netValue), color: (row) => netColor(row.netValue) },
  ];

  const detailColumns = [
    { label: t.date, width: '12%', value: (row) => readableDate(row.date, true) },
    {
      label: t.shift,
      width: '9%',
      value: (row) => (row.shift_status === 'closed' ? row.shiftNo : `${row.shiftNo} (${t.openShift})`),
    },
    { label: t.cashier, width: '8%', value: (row) => row.cashier },
    { label: t.tank, width: '11%', value: (row) => row.tank },
    { label: t.product, width: '9%', value: (row) => row.product },
    {
      label: t.quantity,
      width: '8%',
      number: true,
      value: (row) => formatSigned(signedQuantity(row)),
      color: (row) => netColor(signedQuantity(row)),
    },
    { label: t.price, width: '7%', number: true, value: (row) => formatQuantity(row.price) },
    {
      label: t.value,
      width: '11%',
      number: true,
      value: (row) => formatSigned(signedValue(row)),
      color: (row) => netColor(signedValue(row)),
    },
    { label: t.description, width: '15%', value: (row) => row.description },
    { label: t.recordedBy, width: '10%', value: (row) => row.creator },
  ];

  const footer = (
    <Text
      fixed
      style={{ position: 'absolute', bottom: 15 + (getLetterhead(organization, 'A4', 'landscape').footer?.height ?? 0), left: 30, right: 30, fontSize: 7, color: MUTED, textAlign: 'right' }}
      render={({ pageNumber, totalPages }) => `${organization.name}  |  ${pageNumber} / ${totalPages}`}
    />
  );

  const pageProps = { size: 'A4', orientation: 'landscape', style: { ...pdfStyles.page, paddingBottom: 35 } };

  return (
    <Document
      title={`${t.title} | ${organization.name}`}
      subject={t.title}
      creator='Powered By ProsERP'
      producer='ProsERP'
    >
      <PdfPage organization={organization} {...pageProps}>
        {header}

        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 16 }}>
          {totalsByProduct(reportData).map((total) => (
            <View
              key={total.product}
              wrap={false}
              style={{ width: 190, borderWidth: 0.5, borderColor: LINE, borderLeftWidth: 3, borderLeftColor: mainColor, padding: 8 }}
            >
              <Text style={{ fontSize: 8, color: MUTED }}>
                {`${total.product}${total.unit ? ` (${total.unit})` : ''}`}
              </Text>
              <Text style={{ fontSize: 15, marginVertical: 3, color: netColor(total.net) }}>
                {formatSigned(total.net)}
              </Text>
              <Text style={{ fontSize: 9, marginBottom: 3, color: netColor(total.netValue) }}>
                {`${t.value} ${formatSigned(total.netValue)}`}
              </Text>
              <Text style={{ fontSize: 7.5, color: MUTED }}>
                {`${t.added} ${formatQuantity(total.added)}   |   ${t.removed} ${formatQuantity(total.removed)}`}
              </Text>
            </View>
          ))}
        </View>

        <Text style={{ fontSize: 11, color: mainColor, marginBottom: 5 }}>{t.summary}</Text>
        {tableHead(summaryColumns)}
        {summarizeAdjustments(reportData).map((row, index) => tableRow(summaryColumns, row, index, row.key))}
        <View wrap={false} style={{ flexDirection: 'row', justifyContent: 'space-between', borderTopWidth: 1, borderTopColor: mainColor }}>
          <Text style={{ ...cell, fontSize: 9 }}>{t.totalValue}</Text>
          <Text style={{ ...cell, fontSize: 9, color: netColor(totalValue(reportData)) }}>
            {formatSigned(totalValue(reportData))}
          </Text>
        </View>
        {footer}
      </PdfPage>

      <PdfPage organization={organization} {...pageProps}>
        {/* Repeats on every detail page */}
        {tableHead(detailColumns, { fixed: true })}
        {groupByStation(reportData).map((group) => (
          <View key={group.station}>
            <View minPresenceAhead={40} style={{ borderBottomWidth: 1, borderBottomColor: mainColor, marginTop: 8 }}>
              <Text style={{ fontSize: 10, color: mainColor, paddingVertical: 3 }}>{group.station}</Text>
            </View>
            {group.items.map((row, index) => tableRow(detailColumns, row, index, row.id))}
          </View>
        ))}
        {footer}
      </PdfPage>
    </Document>
  );
}

export default TankAdjustmentsReportPDF;
