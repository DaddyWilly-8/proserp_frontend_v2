import { readableDate } from '@/app/helpers/input-sanitization-helpers';
import PdfLogo from '@/components/pdf/PdfLogo';
import pdfStyles from '@/components/pdf/pdf-styles';
import { Document, Text, View } from '@react-pdf/renderer';
import PdfPage from '@/components/pdf/PdfPage';

type LeaveBalanceRow = {
  employee_number: string;
  employee_name: string;
  department: string | null;
  leave_type: string | null;
  allocated_days: number;
  used_days: number;
  remaining_days: number;
};

type LeaveBalancesResponse = {
  year: number;
  rows: LeaveBalanceRow[];
  totals: {
    allocated_days: number;
    used_days: number;
    remaining_days: number;
    count: number;
  };
};

interface LeaveBalancesReportDocumentProps {
  data: LeaveBalancesResponse;
  organization: any;
  userName: string;
  filtersLabel: string;
  dictionary: any;
}

function formatNumber(value: number | string | null | undefined) {
  const numeric = Number(value ?? 0);
  return numeric.toLocaleString(undefined, { minimumFractionDigits: 0, maximumFractionDigits: 0 });
}

const buildColumns = (dictionary: any) => [
  { label: dictionary.humanResources.reports.common.employeeNo, flex: 1.2 },
  { label: dictionary.humanResources.reports.common.name, flex: 2 },
  { label: dictionary.humanResources.reports.common.department, flex: 1.5 },
  { label: dictionary.humanResources.reports.common.leaveType, flex: 1.5 },
  { label: dictionary.humanResources.reports.leaveBalances.columns.allocated, flex: 1, align: 'right' as const },
  { label: dictionary.humanResources.reports.leaveBalances.columns.used, flex: 1, align: 'right' as const },
  { label: dictionary.humanResources.reports.leaveBalances.columns.remaining, flex: 1, align: 'right' as const },
];

export default function LeaveBalancesReportDocument({
  data,
  organization,
  userName,
  filtersLabel,
  dictionary,
}: LeaveBalancesReportDocumentProps) {
  const columns = buildColumns(dictionary);
  const mainColor = organization?.settings?.main_color || '#2113AD';
  const lightColor = organization?.settings?.light_color || '#bec5da';
  const contrastText = organization?.settings?.contrast_text || '#FFFFFF';

  const rows = data?.rows ?? [];
  const totals = data?.totals;

  return (
    <Document
      title={`${dictionary.humanResources.reports.leaveBalances.title} ${data?.year ?? ''}`}
      creator={` ${userName} | Powered By ProsERP`}
      producer='ProsERP'
    >
      <PdfPage organization={organization} size='A4'>
        <View style={{ ...pdfStyles.tableRow, marginBottom: 20 }}>
          <View style={{ flex: 1, maxWidth: 120 }}>
            <PdfLogo organization={organization} />
          </View>
          <View style={{ flex: 1, textAlign: 'right' }}>
            <Text style={{ ...pdfStyles.majorInfo, color: mainColor }}>{dictionary.humanResources.reports.leaveBalances.title}</Text>
          </View>
        </View>

        <View style={{ ...pdfStyles.tableRow, marginBottom: 12 }}>
          <View style={{ flex: 1 }}>
            <Text style={{ ...pdfStyles.minInfo, color: mainColor }}>{dictionary.humanResources.reports.common.year}</Text>
            <Text style={pdfStyles.minInfo}>{data?.year}</Text>
          </View>
          <View style={{ flex: 2 }}>
            <Text style={{ ...pdfStyles.minInfo, color: mainColor }}>{dictionary.humanResources.reports.common.filters}</Text>
            <Text style={pdfStyles.minInfo}>{filtersLabel}</Text>
          </View>
          <View style={{ flex: 1 }}>
            <Text style={{ ...pdfStyles.minInfo, color: mainColor }}>{dictionary.humanResources.reports.common.printedOn}</Text>
            <Text style={pdfStyles.minInfo}>{readableDate(undefined, true)}</Text>
          </View>
        </View>

        <View style={pdfStyles.table}>
          <View style={pdfStyles.tableRow}>
            {columns.map((column) => (
              <Text
                key={column.label}
                style={{
                  ...pdfStyles.tableHeader,
                  backgroundColor: mainColor,
                  color: contrastText,
                  flex: column.flex,
                  textAlign: column.align || 'left',
                }}
              >
                {column.label}
              </Text>
            ))}
          </View>

          {rows.map((row, index) => (
            <View key={`${row.employee_number}-${row.leave_type}-${index}`} style={pdfStyles.tableRow}>
              <Text style={{ ...pdfStyles.tableCell, backgroundColor: index % 2 === 0 ? '#FFFFFF' : lightColor, flex: 1.2 }}>
                {row.employee_number}
              </Text>
              <Text style={{ ...pdfStyles.tableCell, backgroundColor: index % 2 === 0 ? '#FFFFFF' : lightColor, flex: 2 }}>
                {row.employee_name}
              </Text>
              <Text style={{ ...pdfStyles.tableCell, backgroundColor: index % 2 === 0 ? '#FFFFFF' : lightColor, flex: 1.5 }}>
                {row.department || '-'}
              </Text>
              <Text style={{ ...pdfStyles.tableCell, backgroundColor: index % 2 === 0 ? '#FFFFFF' : lightColor, flex: 1.5 }}>
                {row.leave_type || '-'}
              </Text>
              <Text style={{ ...pdfStyles.tableCell, backgroundColor: index % 2 === 0 ? '#FFFFFF' : lightColor, flex: 1, textAlign: 'right' }}>
                {formatNumber(row.allocated_days)}
              </Text>
              <Text style={{ ...pdfStyles.tableCell, backgroundColor: index % 2 === 0 ? '#FFFFFF' : lightColor, flex: 1, textAlign: 'right' }}>
                {formatNumber(row.used_days)}
              </Text>
              <Text style={{ ...pdfStyles.tableCell, backgroundColor: index % 2 === 0 ? '#FFFFFF' : lightColor, flex: 1, textAlign: 'right' }}>
                {formatNumber(row.remaining_days)}
              </Text>
            </View>
          ))}

          {totals && (
            <View style={pdfStyles.tableRow}>
              <Text style={{ ...pdfStyles.tableHeader, backgroundColor: mainColor, color: contrastText, flex: 6.2 }}>
                {dictionary.humanResources.reports.common.totalWithCount.replace('{count}', String(totals.count))}
              </Text>
              <Text style={{ ...pdfStyles.tableHeader, backgroundColor: mainColor, color: contrastText, flex: 1, textAlign: 'right' }}>
                {formatNumber(totals.allocated_days)}
              </Text>
              <Text style={{ ...pdfStyles.tableHeader, backgroundColor: mainColor, color: contrastText, flex: 1, textAlign: 'right' }}>
                {formatNumber(totals.used_days)}
              </Text>
              <Text style={{ ...pdfStyles.tableHeader, backgroundColor: mainColor, color: contrastText, flex: 1, textAlign: 'right' }}>
                {formatNumber(totals.remaining_days)}
              </Text>
            </View>
          )}
        </View>
      </PdfPage>
    </Document>
  );
}
