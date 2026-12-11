import { useDictionary } from '@/app/[lang]/contexts/DictionaryContext';
import { readableDate } from '@/app/helpers/input-sanitization-helpers';
import {
  Box,
  Chip,
  Grid,
  Link,
  Paper,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Typography,
  useMediaQuery,
} from '@mui/material';
import { useJumboTheme } from '@jumbo/components/JumboTheme/hooks';
import { useState } from 'react';
import ShiftPreviewDialog from '../shiftsSummaryReport/ShiftPreviewDialog';
import {
  formatQuantity,
  formatSigned,
  groupByStation,
  signedValue,
  totalValue,
  summarizeAdjustments,
  totalsByProduct,
} from './summarizeAdjustments';

const netColor = (value) => (value > 0 ? 'success.main' : value < 0 ? 'error.main' : 'text.primary');

function TankAdjustmentsReportOnScreen({ reportData, organization }) {
  const dictionary = useDictionary();
  const t = dictionary.reports.fuelStationReports.tankAdjustments;
  const [openShiftId, setOpenShiftId] = useState(null);
  // The tables have too many columns for phones and small tablets, which get a list instead
  const { theme } = useJumboTheme();
  const compact = useMediaQuery(theme.breakpoints.down('md'));

  const headSx = {
    bgcolor: organization.settings?.main_color || '#2113AD',
    color: organization.settings?.contrast_text || '#FFFFFF',
    fontWeight: 700,
    whiteSpace: 'nowrap',
  };

  const head = (labels, numericFrom, numericTo) => (
    <TableHead>
      <TableRow>
        {labels.map((label, index) => (
          <TableCell
            key={label}
            align={index >= numericFrom && index <= numericTo ? 'right' : 'left'}
            sx={headSx}
          >
            {label}
          </TableCell>
        ))}
      </TableRow>
    </TableHead>
  );

  const shiftLink = (row) => (
    <>
      <Link component='button' type='button' onClick={() => setOpenShiftId(row.shift_id)}>
        {row.shiftNo}
      </Link>
      {row.shift_status !== 'closed' && (
        <Chip size='small' color='warning' variant='outlined' label={t.openShift} sx={{ ml: 1 }} />
      )}
    </>
  );

  // One line of a compact list item: text on the left, a figure on the right
  const line = (left, right, rightProps = {}) => (
    <Stack direction='row' justifyContent='space-between' alignItems='baseline' spacing={1}>
      <Typography variant='body2' component='div' sx={{ minWidth: 0, wordBreak: 'break-word' }}>
        {left}
      </Typography>
      <Typography variant='body2' component='div' sx={{ whiteSpace: 'nowrap' }} {...rightProps}>
        {right}
      </Typography>
    </Stack>
  );

  const compactSummary = (
    <Paper variant='outlined' sx={{ mb: 3 }}>
      {summarizeAdjustments(reportData).map((row) => (
        <Box key={row.key} sx={{ p: 1.5, borderBottom: 1, borderColor: 'divider' }}>
          {line(<b>{row.tank}</b>, formatSigned(row.net), { color: netColor(row.net), fontWeight: 700 })}
          {line(`${row.station} · ${row.product}`, formatSigned(row.netValue), { color: netColor(row.netValue) })}
          <Typography variant='caption' color='text.secondary'>
            {`${t.added}: ${formatQuantity(row.added)}   ${t.removed}: ${formatQuantity(row.removed)}`}
          </Typography>
        </Box>
      ))}
      <Box sx={{ p: 1.5 }}>
        {line(<b>{t.totalValue}</b>, formatSigned(totalValue(reportData)), {
          color: netColor(totalValue(reportData)),
          fontWeight: 700,
        })}
      </Box>
    </Paper>
  );

  const compactDetails = (items) => (
    <Paper variant='outlined'>
      {items.map((row) => {
        const signed = row.operator === '+' ? row.quantity : -row.quantity;
        return (
          <Box key={row.id} sx={{ p: 1.5, borderBottom: 1, borderColor: 'divider', '&:last-child': { borderBottom: 0 } }}>
            {line(shiftLink(row), formatSigned(signed), { color: netColor(signed), fontWeight: 700 })}
            {line(`${row.tank} · ${row.product}`, formatSigned(signedValue(row)), { color: netColor(signed) })}
            {line(row.description, `@ ${formatQuantity(row.price)}`)}
            <Typography variant='caption' color='text.secondary'>
              {[readableDate(row.date, true), row.cashier, row.creator && `${t.recordedBy}: ${row.creator}`]
                .filter(Boolean)
                .join(' · ')}
            </Typography>
          </Box>
        );
      })}
    </Paper>
  );

  return (
    <Box>
      <Grid container spacing={2} sx={{ mb: 3 }}>
        {totalsByProduct(reportData).map((total) => (
          <Grid key={total.product} size={{ xs: 12, sm: 6, md: 4 }}>
            <Paper variant='outlined' sx={{ p: 2 }}>
              <Typography variant='subtitle2' color='text.secondary'>
                {`${total.product}${total.unit ? ` (${total.unit})` : ''}`}
              </Typography>
              <Typography variant='h4' color={netColor(total.net)} mb={0.5}>
                {formatSigned(total.net)}
              </Typography>
              <Typography variant='body1' color={netColor(total.netValue)} mb={0.5}>
                {`${t.value}: ${formatSigned(total.netValue)}`}
              </Typography>
              <Stack direction='row' spacing={2}>
                <Typography variant='body2'>{`${t.added}: ${formatQuantity(total.added)}`}</Typography>
                <Typography variant='body2'>{`${t.removed}: ${formatQuantity(total.removed)}`}</Typography>
              </Stack>
            </Paper>
          </Grid>
        ))}
      </Grid>

      <Typography variant='h5' mb={1}>{t.summary}</Typography>
      {compact ? compactSummary : (
      <TableContainer component={Paper} variant='outlined' sx={{ mb: 3 }}>
        <Table size='small'>
          {head([t.station, t.tank, t.product, t.added, t.removed, t.net, t.netValue], 3, 6)}
          <TableBody>
            {summarizeAdjustments(reportData).map((row) => (
              <TableRow key={row.key} hover>
                <TableCell>{row.station}</TableCell>
                <TableCell>{row.tank}</TableCell>
                <TableCell>{row.product}</TableCell>
                <TableCell align='right'>{formatQuantity(row.added)}</TableCell>
                <TableCell align='right'>{formatQuantity(row.removed)}</TableCell>
                <TableCell align='right' sx={{ color: netColor(row.net), fontWeight: 700 }}>
                  {formatSigned(row.net)}
                </TableCell>
                <TableCell align='right' sx={{ color: netColor(row.netValue), fontWeight: 700 }}>
                  {formatSigned(row.netValue)}
                </TableCell>
              </TableRow>
            ))}
            <TableRow>
              <TableCell colSpan={6} sx={{ fontWeight: 700 }}>{t.totalValue}</TableCell>
              <TableCell align='right' sx={{ color: netColor(totalValue(reportData)), fontWeight: 700 }}>
                {formatSigned(totalValue(reportData))}
              </TableCell>
            </TableRow>
          </TableBody>
        </Table>
      </TableContainer>
      )}

      {groupByStation(reportData).map((group) => (
        <Box key={group.station} mb={3}>
          <Typography variant='h5' mb={1}>{group.station}</Typography>
          {compact ? compactDetails(group.items) : (
          <TableContainer component={Paper} variant='outlined'>
            <Table size='small'>
              {head([t.date, t.shift, t.cashier, t.tank, t.product, t.quantity, t.price, t.value, t.description, t.recordedBy], 5, 7)}
              <TableBody>
                {group.items.map((row) => {
                  const signed = row.operator === '+' ? row.quantity : -row.quantity;
                  return (
                    <TableRow key={row.id} hover>
                      <TableCell sx={{ whiteSpace: 'nowrap' }}>{readableDate(row.date, true)}</TableCell>
                      <TableCell sx={{ whiteSpace: 'nowrap' }}>
                        {shiftLink(row)}
                      </TableCell>
                      <TableCell>{row.cashier}</TableCell>
                      <TableCell>{row.tank}</TableCell>
                      <TableCell>{row.product}</TableCell>
                      <TableCell align='right' sx={{ color: netColor(signed), whiteSpace: 'nowrap' }}>
                        {formatSigned(signed)}
                      </TableCell>
                      <TableCell align='right'>{formatQuantity(row.price)}</TableCell>
                      <TableCell align='right' sx={{ color: netColor(signed), whiteSpace: 'nowrap' }}>
                        {formatSigned(signedValue(row))}
                      </TableCell>
                      <TableCell>{row.description}</TableCell>
                      <TableCell>{row.creator}</TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </TableContainer>
          )}
        </Box>
      ))}

      <ShiftPreviewDialog
        shiftId={openShiftId}
        open={!!openShiftId}
        onClose={() => setOpenShiftId(null)}
        organization={organization}
      />
    </Box>
  );
}

export default TankAdjustmentsReportOnScreen;
