'use client';

import { LoadingButton } from '@mui/lab';
import {
  Alert,
  Button,
  Checkbox,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  FormControlLabel,
  Grid,
  Stack,
  TextField,
  Typography,
  useMediaQuery,
  useTheme,
} from '@mui/material';
import { DatePicker } from '@mui/x-date-pickers';
import { useMutation } from '@tanstack/react-query';
import dayjs, { Dayjs } from 'dayjs';
import { useSnackbar } from 'notistack';
import { useEffect, useState } from 'react';
import EmployeeSelector from '../../employees/EmployeeSelector';
import { EmployeesProvider } from '../../employees/EmployeesProvider';
import { Employee } from '../../employees/EmployeesType';
import humanResourcesServices from '../../humanResourcesServices';

interface LogAbsenceRangeDialogProps {
  open: boolean;
  onClose: () => void;
  payrollPeriodId: number;
  periodStart: Dayjs;
  periodEnd: Dayjs;
  monthName: string | number;
  year: number;
  onSaved: () => void;
}

const getErrorMessage = (error: any): string => {
  const validation = error?.response?.data?.validation_errors;
  if (validation && typeof validation === 'object') {
    const first = Object.values(validation)[0] as any;
    return Array.isArray(first) ? first[0] : String(first);
  }
  return error?.response?.data?.message || error?.message || 'Something went wrong';
};

/**
 * Log one employee absent across a date range (e.g. the whole week) in one
 * go. Saved as one entry per day, exactly as if each had been typed. Which
 * days count is decided here, per request: Saturdays, Sundays and public
 * holidays are each skipped only when ticked. "Preview" shows the days,
 * hours and deduction before anything is saved.
 */
const LogAbsenceRangeDialog = ({
  open,
  onClose,
  payrollPeriodId,
  periodStart,
  periodEnd,
  monthName,
  year,
  onSaved,
}: LogAbsenceRangeDialogProps) => {
  const theme = useTheme();
  const belowLargeScreen = useMediaQuery(theme.breakpoints.down('lg'));
  const { enqueueSnackbar } = useSnackbar();

  const [employee, setEmployee] = useState<Employee | null>(null);
  const [fromDate, setFromDate] = useState<Dayjs | null>(null);
  const [toDate, setToDate] = useState<Dayjs | null>(null);
  const [hours, setHours] = useState<number | ''>(8);
  const [skipSaturdays, setSkipSaturdays] = useState(false);
  const [skipSundays, setSkipSundays] = useState(false);
  const [skipHolidays, setSkipHolidays] = useState(false);
  const [remarks, setRemarks] = useState('');
  const [preview, setPreview] = useState<any | null>(null);
  const [previewError, setPreviewError] = useState('');

  const handleClose = () => {
    setEmployee(null);
    setFromDate(null);
    setToDate(null);
    setHours(8);
    setSkipSaturdays(false);
    setSkipSundays(false);
    setSkipHolidays(false);
    setRemarks('');
    setPreview(null);
    setPreviewError('');
    onClose();
  };

  const canSubmit =
    !!employee && !!fromDate && !!toDate && hours !== '' && Number(hours) > 0;

  // Any change to the inputs invalidates the previous preview.
  useEffect(() => {
    setPreview(null);
    setPreviewError('');
  }, [employee, fromDate, toDate, hours, skipSaturdays, skipSundays, skipHolidays]);

  const buildPayload = (dryRun: boolean) => ({
    payroll_period_id: payrollPeriodId,
    employee_id: employee!.id,
    from_date: fromDate!.format('YYYY-MM-DD'),
    to_date: toDate!.format('YYYY-MM-DD'),
    hours: Number(hours),
    remarks: remarks || undefined,
    skip_saturdays: skipSaturdays,
    skip_sundays: skipSundays,
    skip_public_holidays: skipHolidays,
    dry_run: dryRun,
  });

  const { mutate: run, isPending } = useMutation({
    mutationFn: (dryRun: boolean) =>
      humanResourcesServices.addPeriodAbsenceRange(buildPayload(dryRun)),
    onSuccess: (response: any) => {
      const data = response?.data || response;
      if (data.dry_run) {
        setPreview(data);
        setPreviewError('');
      } else {
        enqueueSnackbar(data.message, { variant: 'success' });
        onSaved();
        handleClose();
      }
    },
    onError: (error: any, dryRun: boolean) => {
      const message = getErrorMessage(error);
      if (dryRun) {
        setPreview(null);
        setPreviewError(message);
      } else {
        enqueueSnackbar(message, { variant: 'error' });
      }
    },
  });

  const skippedCount = preview
    ? Object.values(preview.skipped as Record<string, string[]>).reduce(
        (n, list) => n + list.length,
        0
      )
    : 0;

  return (
    <Dialog
      open={open}
      onClose={handleClose}
      maxWidth='sm'
      fullWidth
      fullScreen={belowLargeScreen}
    >
      <DialogTitle>Log Absence by Date Range</DialogTitle>
      <DialogContent>
        <Stack spacing={2.5} sx={{ pt: 1 }}>
          <Typography variant='body2' color='text.secondary'>
            One entry is logged for each day in the range, within {monthName} {year}.
          </Typography>

          <EmployeesProvider>
            <EmployeeSelector
              value={employee || undefined}
              onChange={(newValue) =>
                setEmployee(newValue && !Array.isArray(newValue) ? newValue : null)
              }
            />
          </EmployeesProvider>

          <Grid container spacing={2}>
            <Grid size={{ xs: 12, sm: 4 }}>
              <DatePicker
                label='From'
                value={fromDate}
                onChange={(v) => setFromDate(v ? dayjs(v) : null)}
                minDate={periodStart}
                maxDate={periodEnd}
                slotProps={{ textField: { fullWidth: true } }}
              />
            </Grid>
            <Grid size={{ xs: 12, sm: 4 }}>
              <DatePicker
                label='To'
                value={toDate}
                onChange={(v) => setToDate(v ? dayjs(v) : null)}
                minDate={fromDate ?? periodStart}
                maxDate={periodEnd}
                slotProps={{ textField: { fullWidth: true } }}
              />
            </Grid>
            <Grid size={{ xs: 12, sm: 4 }}>
              <TextField
                label='Hours per day'
                fullWidth
                type='number'
                value={hours}
                onChange={(e) =>
                  setHours(e.target.value === '' ? '' : Number(e.target.value))
                }
                inputProps={{ min: 0.25, step: 0.25 }}
              />
            </Grid>
          </Grid>

          <Stack>
            <Typography variant='subtitle2'>Skip these days</Typography>
            <Stack direction='row' flexWrap='wrap'>
              <FormControlLabel
                control={
                  <Checkbox
                    checked={skipSaturdays}
                    onChange={(e) => setSkipSaturdays(e.target.checked)}
                  />
                }
                label='Saturdays'
              />
              <FormControlLabel
                control={
                  <Checkbox
                    checked={skipSundays}
                    onChange={(e) => setSkipSundays(e.target.checked)}
                  />
                }
                label='Sundays'
              />
              <FormControlLabel
                control={
                  <Checkbox
                    checked={skipHolidays}
                    onChange={(e) => setSkipHolidays(e.target.checked)}
                  />
                }
                label='Public holidays'
              />
            </Stack>
          </Stack>

          <TextField
            label='Remarks'
            fullWidth
            value={remarks}
            onChange={(e) => setRemarks(e.target.value)}
            placeholder='Optional'
          />

          {previewError && <Alert severity='error'>{previewError}</Alert>}

          {preview && (
            <Alert severity='info'>
              <Typography variant='body2' fontWeight={600}>
                {preview.days} day(s) · {preview.total_hours} hours · deduction{' '}
                {Number(preview.total_amount).toLocaleString()}
              </Typography>
              <Typography variant='caption' display='block'>
                {preview.dates.map((d: string) => dayjs(d).format('ddd D MMM')).join(', ')}
              </Typography>
              {skippedCount > 0 && (
                <Typography variant='caption' display='block' sx={{ mt: 1 }}>
                  Skipped:{' '}
                  {[
                    preview.skipped.saturdays.length &&
                      `${preview.skipped.saturdays.length} Saturday(s)`,
                    preview.skipped.sundays.length &&
                      `${preview.skipped.sundays.length} Sunday(s)`,
                    preview.skipped.public_holidays.length &&
                      `${preview.skipped.public_holidays.length} public holiday(s)`,
                    preview.skipped.already_logged.length &&
                      `${preview.skipped.already_logged.length} already logged`,
                  ]
                    .filter(Boolean)
                    .join(', ')}
                </Typography>
              )}
            </Alert>
          )}
        </Stack>
      </DialogContent>
      <DialogActions>
        <Button onClick={handleClose}>Close</Button>
        <LoadingButton
          variant='outlined'
          disabled={!canSubmit}
          loading={isPending}
          onClick={() => run(true)}
        >
          Preview
        </LoadingButton>
        <LoadingButton
          variant='contained'
          disabled={!canSubmit || !preview}
          loading={isPending}
          onClick={() => run(false)}
        >
          {preview ? `Log ${preview.days} day(s)` : 'Log'}
        </LoadingButton>
      </DialogActions>
    </Dialog>
  );
};

export default LogAbsenceRangeDialog;
