import PageFooter from '@/components/pdf/PageFooter';
import pdfStyles from '@/components/pdf/pdf-styles';
import PdfLogo from '@/components/pdf/PdfLogo';
import { zeroIfNegligible } from '@/lib/utils/amounts';
import { Organization } from '@/types/auth-types';
import { Document, Text, View } from '@react-pdf/renderer';
import PdfPage from '@/components/pdf/PdfPage';
import dayjs from 'dayjs';
import React from 'react';

interface Report {
  days: { date: string }[];
  rows: { stakeholder_id: number | null; name: string; balances: number[] }[];
  totals: number[];
  totals_owed?: number[];
  totals_credit?: number[];
  filters: { as_at: string; sales_only?: boolean };
}

interface Props {
  organization: Organization;
  report: Report;
  baseCurrencyCode: string;
  printedBy?: string;
}

const fmt = (value: number) =>
  zeroIfNegligible(value).toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });

// Latest day less the oldest day shown
const changeOf = (balances: number[]) =>
  zeroIfNegligible(
    zeroIfNegligible(balances[0]) - zeroIfNegligible(balances[balances.length - 1])
  );

function DebtorsDailyBalancesPDF({ organization, report, baseCurrencyCode, printedBy }: Props) {
  const mainColor = organization.settings?.main_color || '#2113AD';
  const contrastText = organization.settings?.contrast_text || '#FFFFFF';

  const days = report.days;
  // Many days make for narrow columns, so the type shrinks to keep every day on the page
  const fontSize = days.length <= 7 ? undefined : days.length <= 14 ? 7 : days.length <= 21 ? 6 : 5;
  const text = fontSize ? { fontSize } : {};
  const dayFlex = 1.4;
  const hasCredit = (report.totals_credit || []).some((v) => Math.abs(v) > 0.05);

  const numberCells = (values: number[], style: object) => (
    <>
      {values.map((value, i) => (
        <Text key={i} style={{ ...style, ...text, flex: dayFlex, textAlign: 'right' }}>
          {fmt(value)}
        </Text>
      ))}
      <Text style={{ ...style, ...text, flex: dayFlex, textAlign: 'right' }}>
        {fmt(changeOf(values))}
      </Text>
    </>
  );

  const totalRow = (label: string, values: number[], key: string) => (
    <View key={key} style={{ ...pdfStyles.tableRow, backgroundColor: '#d5d5d5' }}>
      <Text style={{ ...pdfStyles.tableHeader, ...text, flex: 2.6 }}>{label}</Text>
      {numberCells(values, pdfStyles.tableHeader)}
    </View>
  );

  return (
    <Document
      title={`Debtors Daily Balances | ${organization.name}`}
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
              DEBTORS DAILY BALANCES
            </Text>
            <Text style={{ ...pdfStyles.minInfo }}>
              As at {dayjs(report.filters.as_at).format('DD MMM YYYY')}
            </Text>
            <Text style={{ ...pdfStyles.minInfo }}>
              {report.filters.sales_only === false
                ? 'Full receivable balance'
                : 'Sales-related balances only'}
              {' | '}Amounts in base currency ({baseCurrencyCode})
            </Text>
          </View>
        </View>

        <View style={{ ...pdfStyles.table, marginTop: 10 }}>
          <View style={pdfStyles.tableRow} fixed>
            <Text style={{ ...pdfStyles.tableHeader, ...text, backgroundColor: mainColor, color: contrastText, flex: 2.6 }}>
              Customer
            </Text>
            {days.map((day, i) => (
              <Text
                key={day.date}
                style={{ ...pdfStyles.tableHeader, ...text, backgroundColor: mainColor, color: contrastText, flex: dayFlex, textAlign: 'right' }}
              >
                {i === 0 ? 'Latest ' : ''}
                {dayjs(day.date).format('DD MMM')}
              </Text>
            ))}
            <Text style={{ ...pdfStyles.tableHeader, ...text, backgroundColor: mainColor, color: contrastText, flex: dayFlex, textAlign: 'right' }}>
              Change
            </Text>
          </View>

          {report.rows.map((row, index) => (
            <View
              key={row.stakeholder_id ?? row.name}
              wrap={false}
              style={{
                ...pdfStyles.tableRow,
                backgroundColor: index % 2 === 0 ? '#FFFFFF' : '#f0f0f0',
              }}
            >
              <Text style={{ ...pdfStyles.tableCell, ...text, flex: 2.6 }}>{row.name}</Text>
              {numberCells(row.balances, pdfStyles.tableCell)}
            </View>
          ))}

          {hasCredit && totalRow('Total owed', report.totals_owed || [], 'owed')}
          {hasCredit && totalRow('Customers in credit (overpaid / prepaid)', report.totals_credit || [], 'credit')}
          {totalRow(hasCredit ? 'Net total' : 'Total', report.totals, 'net')}
        </View>

        <Text style={{ ...pdfStyles.minInfo, marginTop: 8 }}>
          Change is the latest day less the oldest day shown.
          {printedBy ? ` Printed by ${printedBy}.` : ''}
        </Text>

        <PageFooter />
      </PdfPage>
    </Document>
  );
}

export default DebtorsDailyBalancesPDF;
