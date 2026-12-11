import { readableDate } from '@/app/helpers/input-sanitization-helpers';
import { signedValue, summarizeAdjustments, totalValue } from '@/components/fuelStation/reports/tankAdjustmentsReport/summarizeAdjustments';
import { applyCellStyle, CELL_STYLES } from '../styles';
import { createWorkbook } from '../workBook';

const BORDER = {
  top: { style: 'thin', color: { argb: 'FF000000' } },
  bottom: { style: 'thin', color: { argb: 'FF000000' } },
  left: { style: 'thin', color: { argb: 'FF000000' } },
  right: { style: 'thin', color: { argb: 'FF000000' } },
} as const;

export async function exportTankAdjustmentsReportToExcel(exportedData: any) {
  try {
    const { stationNames, filters, organization, reportData } = exportedData;

    const wb = createWorkbook();
    const ws = wb.addWorksheet('Tank Adjustments');
    ws.columns = [20, 20, 18, 16, 20, 16, 16, 14, 14, 18, 40].map((width) => ({ width }));

    ws.addRow([organization.name]);
    ws.addRow(['Tank Adjustments Report']);
    ws.addRow([stationNames || 'All stations']);
    ws.addRow([`${readableDate(filters.from, true)} - ${readableDate(filters.to, true)}`]);
    for (let r = 1; r <= 4; r++) {
      ws.getRow(r).font = { bold: true, size: 12 };
    }
    ws.addRow([]);

    const writeHeader = (headings: string[]) => {
      const row = ws.addRow(headings);
      row.height = 20;
      row.eachCell((cell) => applyCellStyle(cell, CELL_STYLES.tableHeader));
    };

    const writeRow = (values: any[]) => {
      const row = ws.addRow(values);
      row.eachCell({ includeEmpty: true }, (cell) => {
        cell.border = BORDER;
        if (typeof cell.value === 'number') {
          cell.numFmt = '#,##0.00';
        }
      });
    };

    writeHeader(['Date', 'Station', 'Shift', 'Cashier', 'Tank', 'Product', 'Added', 'Removed', 'Price', 'Value', 'Description']);
    reportData.forEach((row: any) => {
      writeRow([
        readableDate(row.date, true),
        row.station,
        row.shiftNo,
        row.cashier,
        row.tank,
        row.product,
        row.operator === '+' ? row.quantity : null,
        row.operator === '-' ? row.quantity : null,
        row.price,
        signedValue(row),
        row.description,
      ]);
    });

    ws.addRow([]);
    ws.addRow(['Summary']).font = { bold: true, size: 12 };
    writeHeader(['Station', 'Tank', 'Product', 'Added', 'Removed', 'Net', 'Net Value']);
    summarizeAdjustments(reportData).forEach((row: any) => {
      writeRow([row.station, row.tank, row.product, row.added, row.removed, row.net, row.netValue]);
    });
    writeRow(['Total Value', '', '', null, null, null, totalValue(reportData)]);

    return await wb.xlsx.writeBuffer();
  } catch (error: any) {
    console.error('Error exporting tank adjustments report:', error);
    throw new Error(error?.message || 'Excel export failed during workbook generation');
  }
}
