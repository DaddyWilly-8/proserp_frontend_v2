'use client';
import { useJumboAuth } from '@/app/providers/JumboAuthProvider';
import { useCurrencySelect } from '@/components/masters/Currencies/CurrencySelectProvider';
import PDFContent from '@/components/pdf/PDFContent';
import { FileExportGrid } from '@/components/sharedComponents/FileExportGrid';
import { zeroIfNegligible } from '@/lib/utils/amounts';
import { PERMISSIONS } from '@/utilities/constants/permissions';
import { useJumboTheme } from '@jumbo/components/JumboTheme/hooks';
import {
  Alert,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  FormControl,
  FormControlLabel,
  Grid,
  InputLabel,
  LinearProgress,
  MenuItem,
  Select,
  Stack,
  Switch,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  TextField,
  Typography,
  useMediaQuery,
} from '@mui/material';
import { DatePicker } from '@mui/x-date-pickers';
import { useMutation } from '@tanstack/react-query';
import dayjs, { Dayjs } from 'dayjs';
import { useSnackbar } from 'notistack';
import React, { useState } from 'react';
import posServices from '../../pos-services';
import DebtorsDailyBalancesPDF from './DebtorsDailyBalancesPDF';

interface Props {
  open: boolean;
  onClose: () => void;
}

interface Report {
  days: { date: string }[];
  rows: { stakeholder_id: number | null; name: string; balances: number[] }[];
  totals: number[];
  totals_owed?: number[];
  totals_credit?: number[];
  filters: { as_at: string; sales_only?: boolean };
}

const fmt = (v: number) =>
  zeroIfNegligible(v).toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });

// Latest day less the oldest day shown
const changeOf = (balances: number[]) =>
  zeroIfNegligible(
    zeroIfNegligible(balances[0]) - zeroIfNegligible(balances[balances.length - 1])
  );

const DebtorsDailyBalances: React.FC<Props> = ({ open, onClose }) => {
  const { authUser, authOrganization, checkOrganizationPermission } = useJumboAuth();
  const { theme } = useJumboTheme();
  const belowSmScreen = useMediaQuery(theme.breakpoints.down('sm'));
  const { enqueueSnackbar } = useSnackbar();
  const { currencies } = useCurrencySelect();
  const baseCurrencyCode = currencies?.find((c) => !!c.is_base)?.code || '';
  const organization = (authOrganization as any)?.organization;
  const costCenters = (authOrganization as any)?.costCenters;

  const [asAt, setAsAt] = useState<Dayjs | null>(dayjs());
  const [days, setDays] = useState(7);
  const [salesOnly, setSalesOnly] = useState(true);
  const [keyword, setKeyword] = useState('');
  const [report, setReport] = useState<Report | null>(null);
  const [isExporting, setIsExporting] = useState(false);
  const [showPdf, setShowPdf] = useState(false);

  const generate = useMutation({
    mutationFn: posServices.debtorsDailyBalances,
    onSuccess: (data) => {
      setReport(data);
      setShowPdf(false);
    },
    onError: (error: any) =>
      enqueueSnackbar(error?.response?.data?.message || 'Failed to generate the report', {
        variant: 'error',
      }),
  });

  const handleGenerate = () => {
    if (!asAt) return;
    generate.mutate({
      as_at: asAt.format('YYYY-MM-DD'),
      days,
      sales_only: salesOnly ? 1 : 0,
      cost_center_ids: checkOrganizationPermission(PERMISSIONS.COST_CENTERS_ALL)
        ? 'all'
        : (costCenters || []).map((cc: any) => cc.id),
    });
  };

  const hasCredit = !!report?.totals_credit?.some((v) => Math.abs(v) > 0.05);

  const visibleRows = (report?.rows || []).filter((row) =>
    row.name.toLowerCase().includes(keyword.trim().toLowerCase())
  );

  const handleExcel = async () => {
    if (!report) return;
    setIsExporting(true);
    try {
      const blob = await posServices.exportDebtorsDailyBalancesExcel({
        organization,
        report: { ...report, rows: visibleRows },
        baseCurrencyCode,
        printedBy: authUser?.user?.name,
      });
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `Debtors Daily Balances ${dayjs(asAt).format('YYYY-MM-DD')}.xlsx`;
      a.click();
      window.URL.revokeObjectURL(url);
    } catch {
      enqueueSnackbar('Failed to export the report', { variant: 'error' });
    } finally {
      setIsExporting(false);
    }
  };

  const dayLabel = (index: number, date: string) =>
    index === 0 ? 'Latest' : index === 1 ? 'Previous day' : dayjs(date).format('DD MMM');
  const headCell = { whiteSpace: 'nowrap' } as const;
  const mono = { fontFamily: 'monospace' } as const;
  const changeColor = (v: number) =>
    v > 0 ? 'error.main' : v < 0 ? 'success.main' : 'text.secondary';

  return (
    <Dialog open={open} onClose={onClose} fullWidth fullScreen={belowSmScreen} maxWidth='xl' scroll='paper'>
      <DialogTitle>
        Debtors Daily Balances
        <Typography variant='caption' display='block' color='text.secondary'>
          Customers with sales from your outlets, and what they owed at the end of each day
          {baseCurrencyCode ? ` (${baseCurrencyCode})` : ''}. Change is the latest day less the oldest day shown.
        </Typography>
      </DialogTitle>
      <DialogContent dividers>
        <Grid container spacing={1} sx={{ mb: 2 }}>
          <Grid size={{ xs: 12, md: 3 }}>
            <DatePicker
              label='As at'
              value={asAt}
              onChange={setAsAt}
              disableFuture
              slotProps={{ textField: { size: 'small', fullWidth: true } }}
            />
          </Grid>
          <Grid size={{ xs: 12, md: 2 }}>
            <FormControl fullWidth size='small'>
              <InputLabel id='ddb-days'>Days</InputLabel>
              <Select labelId='ddb-days' label='Days' value={days} onChange={(e) => setDays(Number(e.target.value))}>
                {[3, 5, 7, 10, 14, 21, 31].map((d) => (
                  <MenuItem key={d} value={d}>{d}</MenuItem>
                ))}
              </Select>
            </FormControl>
          </Grid>
          <Grid size={{ xs: 12, md: 4 }}>
            <TextField
              size='small'
              fullWidth
              label='Search customer'
              value={keyword}
              onChange={(e) => setKeyword(e.target.value)}
            />
          </Grid>
          <Grid size={{ xs: 12 }}>
            <FormControlLabel
              control={<Switch size='small' checked={salesOnly} onChange={(e) => setSalesOnly(e.target.checked)} />}
              label='Sales only (exclude payments to customers, journal vouchers and other non-sales postings)'
            />
          </Grid>
          <Grid size={{ xs: 12, md: 12 }} textAlign='right'>
            <Stack direction='row' spacing={1} alignItems='center' justifyContent={{ xs: 'space-between', md: 'flex-end' }}>
              {report && report.rows.length > 0 && (
                <FileExportGrid
                  exportExcel
                  handlExcelExport={handleExcel}
                  exportingExcel={isExporting}
                  exportPdf
                  handlePdf={() => setShowPdf((prev) => !prev)}
                />
              )}
              <Button variant='contained' size='small' onClick={handleGenerate} disabled={!asAt || generate.isPending}>
                Generate
              </Button>
            </Stack>
          </Grid>
        </Grid>

        {generate.isPending && <LinearProgress />}
        {report && report.rows.length === 0 && (
          <Alert severity='info' variant='outlined'>
            No customers with sales from your outlets owe anything in this period
          </Alert>
        )}
        {report && report.rows.length > 0 && showPdf && (
          <PDFContent
            fileName='Debtors Daily Balances'
            document={
              <DebtorsDailyBalancesPDF
                organization={organization}
                report={{ ...report, rows: visibleRows }}
                baseCurrencyCode={baseCurrencyCode}
                printedBy={authUser?.user?.name}
              />
            }
          />
        )}
        {report && report.rows.length > 0 && !showPdf && (
          <TableContainer sx={{ maxHeight: '60vh' }}>
            <Table size='small' stickyHeader>
              <TableHead>
                <TableRow>
                  <TableCell sx={headCell}>Customer</TableCell>
                  {report.days.map((d, i) => (
                    <TableCell key={d.date} align='right' sx={headCell}>
                      {dayLabel(i, d.date)}
                      <Typography variant='caption' display='block' color='text.secondary'>
                        {dayjs(d.date).format('DD MMM YYYY')}
                      </Typography>
                    </TableCell>
                  ))}
                  <TableCell align='right' sx={headCell}>Change</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {visibleRows.map((row) => {
                  const change = changeOf(row.balances);
                  return (
                    <TableRow key={row.stakeholder_id ?? row.name} hover>
                      <TableCell>{row.name}</TableCell>
                      {row.balances.map((b, i) => (
                        <TableCell key={i} align='right' sx={mono}>{fmt(b)}</TableCell>
                      ))}
                      <TableCell align='right' sx={{ ...mono, color: changeColor(change) }}>{fmt(change)}</TableCell>
                    </TableRow>
                  );
                })}
                {hasCredit && (
                  <>
                    <TableRow>
                      <TableCell><strong>Total owed{keyword ? ' (all customers)' : ''}</strong></TableCell>
                      {(report.totals_owed || []).map((t, i) => (
                        <TableCell key={i} align='right' sx={mono}><strong>{fmt(t)}</strong></TableCell>
                      ))}
                      <TableCell align='right' sx={{ ...mono, color: changeColor(changeOf(report.totals_owed || [])) }}>
                        <strong>{fmt(changeOf(report.totals_owed || []))}</strong>
                      </TableCell>
                    </TableRow>
                    <TableRow>
                      <TableCell>Customers in credit (overpaid / prepaid)</TableCell>
                      {(report.totals_credit || []).map((t, i) => (
                        <TableCell key={i} align='right' sx={mono}>{fmt(t)}</TableCell>
                      ))}
                      <TableCell align='right' sx={{ ...mono, color: changeColor(changeOf(report.totals_credit || [])) }}>
                        {fmt(changeOf(report.totals_credit || []))}
                      </TableCell>
                    </TableRow>
                  </>
                )}
                <TableRow>
                  <TableCell><strong>{hasCredit ? 'Net total' : 'Total'}{keyword ? ' (all customers)' : ''}</strong></TableCell>
                  {report.totals.map((t, i) => (
                    <TableCell key={i} align='right' sx={mono}><strong>{fmt(t)}</strong></TableCell>
                  ))}
                  <TableCell align='right' sx={{ ...mono, color: changeColor(changeOf(report.totals)) }}>
                    <strong>{fmt(changeOf(report.totals))}</strong>
                  </TableCell>
                </TableRow>
              </TableBody>
            </Table>
          </TableContainer>
        )}
      </DialogContent>
      <DialogActions>
        <Button size='small' onClick={onClose}>Close</Button>
      </DialogActions>
    </Dialog>
  );
};

export default DebtorsDailyBalances;
