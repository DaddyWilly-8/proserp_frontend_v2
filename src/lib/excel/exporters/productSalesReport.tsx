import { readableDate } from '@/app/helpers/input-sanitization-helpers';
import { applyCellStyle, CELL_STYLES } from '../styles';
import { createWorkbook } from '../workBook';
import { zeroIfNegligible } from '@/lib/utils/amounts';

export async function exportProductSalesReportExcel(exportedData: any) {
  try {
    const {
      organization,
      rows,
      totals,
      collectionDistribution,
      from,
      to,
      baseCurrencyCode,
      printedBy,
    } = exportedData;

    const showPrice = (rows || []).some((r: any) => r.groups && r.groups.price != null);
    // Price gets its own column right after Product, only when rows are grouped by price
    const withPrice = (cells: any[]) =>
      showPrice ? [cells[0], ...[cells[0] === 'Product' ? 'Price' : ''], ...cells.slice(1)] : cells;
    // Values that round to zero must not display as -0.00
    const r2 = (n: any) => (typeof n === 'number' ? Math.round(n * 100) / 100 || 0 : n);
    const amt = (n: any) => (typeof n === 'number' ? zeroIfNegligible(n) : n);
    const wb = createWorkbook();
    const ws = wb.addWorksheet('Product Sales Report');

    ws.columns = [
      { width: 30 }, // Product
      ...(showPrice ? [{ width: 16 }] : []), // Price
      { width: 18 }, // Qty Ordered
      { width: 18 }, // Qty Dispatched
      { width: 18 }, // Qty Undispatched
      { width: 20 }, // Amount Ordered
      { width: 20 }, // Amount Dispatched
      { width: 20 }, // Amount Undispatched
      { width: 20 }, // Payment Received
    ];

    ws.addRow([organization.name, ' ', ' ', ' ', ' ', ' ', ' ', 'PRODUCT SALES REPORT']);
    ws.addRow([
      ' ',
      ' ',
      ' ',
      ' ',
      ' ',
      ' ',
      ' ',
      `${readableDate(from, true)} - ${readableDate(to, true)}`,
    ]);
    ws.addRow([' ', ' ', ' ', ' ', ' ', ' ', ' ', `Amounts in base currency (${baseCurrencyCode})`]);
    ws.getCell('A1').font = { bold: true, size: 12 };
    ws.getCell('H1').font = { bold: true, size: 12 };

    ws.addRow([]);
    const infoRow = ws.addRow(['Printed By', ' ', 'Printed On', ' ', ' ', ' ', ' ', ' ']);
    ws.addRow([printedBy || '', ' ', readableDate(undefined, true), ' ', ' ', ' ', ' ', ' ']);
    infoRow.eachCell((cell) => applyCellStyle(cell, CELL_STYLES.filterLabel));

    ws.addRow([]);

    const headerRow = ws.addRow(withPrice([
      'Product',
      'Qty Ordered',
      'Qty Dispatched',
      'Qty Undispatched',
      'Amount Ordered',
      'Amount Dispatched',
      'Amount Undispatched',
      'Payment Received',
    ]));
    headerRow.eachCell((cell, colNumber) => {
      applyCellStyle(
        cell,
        colNumber === 1 ? CELL_STYLES.tableHeader : CELL_STYLES.tableHeader
      );
      if (colNumber > 1) {
        cell.alignment = { horizontal: 'right', vertical: 'middle' };
      }
    });

    (rows || []).forEach((row: any) => {
      const dataRow = ws.addRow(withPrice([
        (() => {
          const others = Object.entries(row.groups || {}).filter(([k]) => k !== 'price');
          return others.length
            ? `${row.product_name} · ${others.map(([, v]) => String(v)).join(' · ')}`
            : row.product_name;
        })(),
        row.quantity_ordered,
        row.quantity_dispatched,
        row.quantity_ordered - row.quantity_dispatched,
        amt(row.amount_ordered),
        amt(row.amount_dispatched),
        amt(row.amount_ordered - row.amount_dispatched),
        amt(row.payment_received),
      ].map(r2)));
      if (showPrice) {
        dataRow.getCell(2).value = row.groups?.price != null ? Number(row.groups.price) : '';
      }
      dataRow.eachCell((cell, colNumber) => {
        applyCellStyle(
          cell,
          colNumber === 1 ? CELL_STYLES.dataRowText : CELL_STYLES.dataRowNumeric
        );
        if (colNumber > 1) {
          cell.numFmt = '#,##0.00';
        }
      });
    });

    const totalRow = ws.addRow(withPrice([
      'Total',
      totals.quantity_ordered,
      totals.quantity_dispatched,
      totals.quantity_ordered - totals.quantity_dispatched,
      amt(totals.amount_ordered),
      amt(totals.amount_dispatched),
      amt(totals.amount_ordered - totals.amount_dispatched),
      amt(totals.payment_received),
    ].map(r2)));
    totalRow.eachCell((cell, colNumber) => {
      applyCellStyle(
        cell,
        colNumber === 1 ? CELL_STYLES.totalRowText : CELL_STYLES.totalRowNumeric
      );
      if (colNumber > 1) {
        cell.numFmt = '#,##0.00';
      }
    });

    if ((collectionDistribution || []).length) {
      ws.addRow([]);
      const cdHeaderRow = ws.addRow(['Collection Distribution', 'Amount']);
      cdHeaderRow.eachCell((cell, colNumber) => {
        applyCellStyle(cell, CELL_STYLES.tableHeader);
        if (colNumber > 1) {
          cell.alignment = { horizontal: 'right', vertical: 'middle' };
        }
      });

      (collectionDistribution || []).forEach((cd: any) => {
        const cdRow = ws.addRow([cd.name, zeroIfNegligible(cd.amount)]);
        cdRow.eachCell((cell, colNumber) => {
          applyCellStyle(
            cell,
            colNumber === 1 ? CELL_STYLES.dataRowText : CELL_STYLES.dataRowNumeric
          );
          if (colNumber > 1) {
            cell.numFmt = '#,##0.00';
          }
        });
      });

      const cdTotalRow = ws.addRow([
        'Total',
        zeroIfNegligible(
          (collectionDistribution || []).reduce(
            (sum: number, cd: any) => sum + (cd.amount || 0),
            0
          )
        ),
      ]);
      cdTotalRow.eachCell((cell, colNumber) => {
        applyCellStyle(
          cell,
          colNumber === 1 ? CELL_STYLES.totalRowText : CELL_STYLES.totalRowNumeric
        );
        if (colNumber > 1) {
          cell.numFmt = '#,##0.00';
        }
      });
    }

    return await wb.xlsx.writeBuffer();
  } catch (e: any) {
    console.error('Error exporting Product Sales Report Excel:', e);
    throw new Error(
      e?.message || 'Excel export failed during workbook generation'
    );
  }
}
