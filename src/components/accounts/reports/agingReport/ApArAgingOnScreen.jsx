import { useJumboTheme } from '@jumbo/components/JumboTheme/hooks';
import { KeyboardArrowDown, KeyboardArrowRight } from '@mui/icons-material';
import {
  Box,
  Dialog,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  Paper as TablePaper,
  TableRow,
  Tooltip,
  Typography,
  useMediaQuery,
  useTheme,
} from '@mui/material';
import React, { useState } from 'react';
import LedgerStatementDialogContent from '../../ledgers/list/ledgerStatement/LedgerStatementDialogContent';
import { useDictionary } from '@/app/[lang]/contexts/DictionaryContext';
import { zeroIfNegligible } from '@/lib/utils/amounts';

const getBucketColumns = (currentLabel) => [
  { key: 'current', label: currentLabel },
  { key: 'days_31_60', label: '31-60' },
  { key: 'days_61_90', label: '61-90' },
  { key: 'days_91_120', label: '91-120' },
  { key: 'over_120', label: '120+' },
];

const formatMoney = (value) =>
  zeroIfNegligible(value).toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });

const ApArAgingOnScreen = ({ reportData, authOrganization }) => {
  const dictionary = useDictionary();
  const t = dictionary.reports.accountsReports;
  const BUCKET_COLUMNS = getBucketColumns(t.agingReport.current);
  const theme = useTheme();
  const { theme: jumboTheme } = useJumboTheme();
  const belowLargeScreen = useMediaQuery(jumboTheme.breakpoints.down('lg'));
  const mainColor =
    authOrganization?.organization.settings?.main_color || '#2113AD';
  const contrastText =
    authOrganization?.organization.settings?.contrast_text || '#FFFFFF';

  const [ledgerDialogOpen, setLedgerDialogOpen] = useState(false);
  const [ledgerFilters, setLedgerFilters] = useState(null);
  const [openRows, setOpenRows] = useState([]);

  const increasesWith = reportData?.filters?.type === 'receivable' ? 'DR' : 'CR';

  const toggleRow = (rowId) => {
    setOpenRows((prev) =>
      prev.includes(rowId) ? prev.filter((id) => id !== rowId) : [...prev, rowId]
    );
  };

  const handleViewLedger = (row) => {
    const costCenters = reportData.filters?.cost_centers || [];
    setLedgerFilters({
      from: authOrganization?.organization?.recording_start_date,
      to: reportData.as_at,
      cost_center_ids: costCenters.length ? costCenters.map((cc) => cc.id) : 'all',
      ledger_id: row.ledger_id,
      ledgerName: row.name,
      increasesWith,
    });
    setLedgerDialogOpen(true);
  };

  if (!reportData || !reportData.group) return null;

  const renderGroup = (group, level) => {
    const hasChildren = (group.children?.length > 0) || (group.ledgers?.length > 0);
    const isOpen = level === 0 || openRows.includes(`g-${group.id}`);

    return (
      <React.Fragment key={`g-${group.id}`}>
        <TableRow
          onClick={() => level > 0 && hasChildren && toggleRow(`g-${group.id}`)}
          sx={{
            cursor: level > 0 && hasChildren ? 'pointer' : 'default',
            backgroundColor: level === 0 ? mainColor : theme.palette.action.hover,
            '&:hover': level > 0 ? { bgcolor: 'action.selected' } : undefined,
          }}
        >
          <TableCell
            style={{ paddingLeft: level * 20 }}
            sx={{ color: level === 0 ? contrastText : undefined, fontWeight: 'bold' }}
          >
            {level > 0 && hasChildren && (isOpen ? <KeyboardArrowDown /> : <KeyboardArrowRight />)}
            <span style={{ marginLeft: 5 }}>{group.name}</span>
          </TableCell>
          {BUCKET_COLUMNS.map((col) => (
            <TableCell
              key={col.key}
              align='right'
              sx={{ color: level === 0 ? contrastText : undefined, fontWeight: 'bold' }}
            >
              {formatMoney(group.buckets[col.key])}
            </TableCell>
          ))}
          <TableCell
            align='right'
            sx={{ color: level === 0 ? contrastText : undefined, fontWeight: 'bold' }}
          >
            {formatMoney(group.total)}
          </TableCell>
        </TableRow>
        {isOpen && group.children?.map((child) => renderGroup(child, level + 1))}
        {isOpen && group.ledgers?.map((row, index) => (
          <TableRow
            key={`l-${row.ledger_id}`}
            sx={{
              backgroundColor:
                index % 2 === 0 ? theme.palette.background.paper : theme.palette.action.hover,
            }}
          >
            <TableCell style={{ paddingLeft: (level + 1) * 20 }}>
              <Tooltip title={dictionary.tooltips.clickToViewStatement} placement='top' arrow>
                <Typography
                  component='span'
                  variant='body2'
                  color='primary.main'
                  sx={{ cursor: 'pointer', '&:hover': { textDecoration: 'underline' } }}
                  onClick={() => handleViewLedger(row)}
                >
                  {row.name}
                </Typography>
              </Tooltip>
            </TableCell>
            {BUCKET_COLUMNS.map((col) => (
              <TableCell key={col.key} align='right'>
                {formatMoney(row.buckets[col.key])}
              </TableCell>
            ))}
            <TableCell align='right'>
              <strong>{formatMoney(row.total)}</strong>
            </TableCell>
          </TableRow>
        ))}
      </React.Fragment>
    );
  };

  return (
    <Box sx={{ marginTop: 3 }}>
      <Typography variant='caption' color='text.secondary' sx={{ mb: 1, display: 'block' }}>
        {t.agingReport.agingNote}
      </Typography>
      <TableContainer component={TablePaper}>
        <Table size='small'>
          <TableHead>
            <TableRow>
              <TableCell sx={{ backgroundColor: mainColor, color: contrastText }}>
                {t.agingReport.name}
              </TableCell>
              {BUCKET_COLUMNS.map((col) => (
                <TableCell
                  key={col.key}
                  align='right'
                  sx={{ backgroundColor: mainColor, color: contrastText }}
                >
                  {col.label}
                </TableCell>
              ))}
              <TableCell align='right' sx={{ backgroundColor: mainColor, color: contrastText }}>
                {t.common.total}
              </TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {renderGroup(reportData.group, 0)}
            <TableRow>
              <TableCell sx={{ backgroundColor: mainColor, color: contrastText, borderBottom: 'none' }}>
                {t.common.total}
              </TableCell>
              {BUCKET_COLUMNS.map((col) => (
                <TableCell
                  key={col.key}
                  align='right'
                  sx={{ backgroundColor: mainColor, color: contrastText, borderBottom: 'none' }}
                >
                  {formatMoney(reportData.totals[col.key])}
                </TableCell>
              ))}
              <TableCell align='right' sx={{ backgroundColor: mainColor, color: contrastText, borderBottom: 'none' }}>
                {formatMoney(reportData.grand_total)}
              </TableCell>
            </TableRow>
          </TableBody>
        </Table>
      </TableContainer>

      {ledgerDialogOpen && (
        <Dialog
          open={ledgerDialogOpen}
          onClose={() => setLedgerDialogOpen(false)}
          maxWidth='lg'
          fullWidth
          fullScreen={belowLargeScreen}
        >
          <LedgerStatementDialogContent
            commingFilters={ledgerFilters}
            setOpen={setLedgerDialogOpen}
          />
        </Dialog>
      )}
    </Box>
  );
};

export default ApArAgingOnScreen;
