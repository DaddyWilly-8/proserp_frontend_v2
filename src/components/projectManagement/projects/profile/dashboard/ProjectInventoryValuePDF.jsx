import PdfLogo from '@/components/pdf/PdfLogo';
import pdfStyles from '@/components/pdf/pdf-styles';
import { Document, Text, View } from '@react-pdf/renderer';
import PdfPage from '@/components/pdf/PdfPage';
import dayjs from 'dayjs';

const formatReportAmount = (value) =>
  Number(value || 0).toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });

function ProjectInventoryValuePDF({
  organization,
  project,
  currencyCode,
  rows,
  total,
  dictionary,
}) {
  const mainColor = organization?.settings?.main_color ?? '#2113AD';
  const lightColor = organization?.settings?.light_color ?? '#F4F6FB';
  const contrastText = organization?.settings?.contrast_text ?? '#FFFFFF';
  const organizationName = organization?.name || dictionary.projectManagement.dashboard.organization;
  const projectName =
    project?.name || project?.project_name || project?.title || dictionary.projectManagement.dashboard.project;

  return (
    <Document
      title={`${dictionary.projectManagement.dashboard.projectInventoryValueSummary} | ${organizationName}`}
      author={organizationName}
      subject={dictionary.projectManagement.dashboard.projectInventoryValueSummary}
      creator='Powered By ProsERP'
      producer='ProsERP'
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
              {dictionary.projectManagement.dashboard.projectInventoryValue}
            </Text>
            <Text style={pdfStyles.midInfo}>{projectName}</Text>
          </View>
        </View>

        <View style={{ marginBottom: 12 }}>
          <Text style={{ ...pdfStyles.midInfo, color: mainColor }}>{dictionary.projectManagement.dashboard.asAt}</Text>
          <Text style={pdfStyles.midInfo}>
            {dayjs().format('DD MMM YYYY, HH:mm')}
          </Text>
        </View>

        <View style={pdfStyles.table}>
          <View style={pdfStyles.tableRow}>
            <Text
              style={{
                ...pdfStyles.tableHeader,
                ...pdfStyles.tableCell,
                backgroundColor: mainColor,
                color: contrastText,
                flex: 2,
              }}
            >
              {dictionary.projectManagement.dashboard.category}
            </Text>
            <Text
              style={{
                ...pdfStyles.tableHeader,
                ...pdfStyles.tableCell,
                backgroundColor: mainColor,
                color: contrastText,
                flex: 1,
                textAlign: 'right',
              }}
            >
              {currencyCode || dictionary.projectManagement.dashboard.amount}
            </Text>
          </View>

          {rows.length ? (
            rows.map((row, index) => (
              <View style={pdfStyles.tableRow} key={`${row.label}-${index}`}>
                <Text
                  style={{
                    ...pdfStyles.tableCell,
                    backgroundColor: index % 2 === 0 ? '#FFFFFF' : lightColor,
                    flex: 2,
                  }}
                >
                  {row.label}
                </Text>
                <Text
                  style={{
                    ...pdfStyles.tableCell,
                    backgroundColor: index % 2 === 0 ? '#FFFFFF' : lightColor,
                    flex: 1,
                    textAlign: 'right',
                  }}
                >
                  {formatReportAmount(row.value)}
                </Text>
              </View>
            ))
          ) : (
            <View style={pdfStyles.tableRow}>
              <Text style={{ ...pdfStyles.tableCell, padding: 10, flex: 1 }}>
                {dictionary.projectManagement.dashboard.noInventoryValuesAvailable}
              </Text>
            </View>
          )}

          <View style={pdfStyles.tableRow}>
            <Text
              style={{
                ...pdfStyles.tableHeader,
                ...pdfStyles.tableCell,
                backgroundColor: mainColor,
                color: contrastText,
                flex: 2,
              }}
            >
              {dictionary.projectManagement.dashboard.total}
            </Text>
            <Text
              style={{
                ...pdfStyles.tableHeader,
                ...pdfStyles.tableCell,
                backgroundColor: mainColor,
                color: contrastText,
                flex: 1,
                textAlign: 'right',
              }}
            >
              {formatReportAmount(total)}
            </Text>
          </View>
        </View>
      </PdfPage>
    </Document>
  );
}

export default ProjectInventoryValuePDF;
