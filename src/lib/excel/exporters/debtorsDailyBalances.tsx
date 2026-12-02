import { readableDate } from '@/app/helpers/input-sanitization-helpers';
import { zeroIfNegligible } from '@/lib/utils/amounts';
import { applyCellStyle, CELL_STYLES } from '../styles';
import { createWorkbook } from '../workBook';

export async function exportDebtorsDailyBalancesExcel(exportedData: any) {
  try {
    const { organization, report, baseCurrencyCode, printedBy } = exportedData;
    const days: { date: string }[] = report?.days || [];
    const rows: any[] = report?.rows || [];

    const wb = createWorkbook();
    const ws = wb.addWorksheet('Debtors Daily Balances');
    ws.columns = [{ width: 34 }, ...days.map(() => ({ width: 18 })), { width: 18 }];

    ws.addRow([organization.name]);
    ws.addRow(['DEBTORS DAILY BALANCES']);
    ws.addRow([`As at ${readableDate(report?.filters?.as_at, true)}`]);
    ws.addRow([`Amounts in base currency (${baseCurrencyCode})`]);
    ws.addRow([report?.filters?.sales_only === false ? 'Full receivable balance' : 'Sales-related balances only']);
    ws.getCell('A1').font = { bold: true, size: 12 };
    ws.getCell('A2').font = { bold: true, size: 12 };
    ws.addRow([`Printed By: ${printedBy || ''}`]);
    ws.addRow([]);

    const header = ws.addRow([
      'Customer',
      ...days.map((d, i) => (i === 0 ? `${d.date} (latest)` : d.date)),
      'Change',
    ]);
    header.eachCell((cell, n) => {
      applyCellStyle(cell, CELL_STYLES.tableHeader);
      if (n > 1) cell.alignment = { horizontal: 'right', vertical: 'middle' };
    });

    // Change = latest day less the oldest day shown
    const change = (balances: number[]) =>
      zeroIfNegligible(zeroIfNegligible(balances[0]) - zeroIfNegligible(balances[balances.length - 1]));

    rows.forEach((row) => {
      const r = ws.addRow([
        row.name,
        ...row.balances.map((b: number) => zeroIfNegligible(b)),
        change(row.balances),
      ]);
      r.eachCell((cell, n) => {
        applyCellStyle(cell, n === 1 ? CELL_STYLES.dataRowText : CELL_STYLES.dataRowNumeric);
        if (n > 1) cell.numFmt = '#,##0.00';
      });
    });

    const totals: number[] = report?.totals || [];
    const owed: number[] = report?.totals_owed || [];
    const credit: number[] = report?.totals_credit || [];
    const hasCredit = credit.some((v) => Math.abs(v) > 0.05);

    const addTotalRow = (label: string, values: number[], total: boolean) => {
      const r = ws.addRow([
        label,
        ...values.map((t) => zeroIfNegligible(t)),
        values.length ? change(values) : 0,
      ]);
      r.eachCell((cell, n) => {
        applyCellStyle(
          cell,
          total
            ? n === 1 ? CELL_STYLES.totalRowText : CELL_STYLES.totalRowNumeric
            : n === 1 ? CELL_STYLES.dataRowText : CELL_STYLES.dataRowNumeric
        );
        if (n > 1) cell.numFmt = '#,##0.00';
      });
    };

    // Customers in credit are shown apart so they don't quietly reduce what is owed
    if (hasCredit) {
      addTotalRow('Total owed', owed, true);
      addTotalRow('Customers in credit (overpaid / prepaid)', credit, false);
    }
    addTotalRow(hasCredit ? 'Net total' : 'Total', totals, true);

    return await wb.xlsx.writeBuffer();
  } catch (e: any) {
    console.error('Error exporting Debtors Daily Balances Excel:', e);
    throw new Error(e?.message || 'Excel export failed during workbook generation');
  }
}
