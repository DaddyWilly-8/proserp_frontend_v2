'use client';

import costCenterservices from '@/components/masters/costCenters/cost-center-services';
import { LoadingButton } from '@mui/lab';
import {
  Alert,
  Autocomplete,
  Button,
  DialogActions,
  DialogContent,
  DialogTitle,
  Stack,
  TextField,
  Typography,
} from '@mui/material';
import { DatePicker } from '@mui/x-date-pickers';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import dayjs, { Dayjs } from 'dayjs';
import { useSnackbar } from 'notistack';
import { useState } from 'react';
import humanResourcesServices from '../../../humanResourcesServices';

type Option = { id: number; label: string };

const getErrorMessage = (error: any): string => {
  const validation = error?.response?.data?.validation_errors;
  if (validation && typeof validation === 'object') {
    const first = Object.values(validation)[0] as any;
    return Array.isArray(first) ? first[0] : String(first);
  }
  return error?.response?.data?.message || error?.message || 'Something went wrong';
};

/**
 * Assign one standing allowance to every active employee matching the chosen
 * departments / designations / cost centers. Filters narrow each other (an
 * employee must match every filter that has a selection). "Preview" lists who
 * would receive it — and who would be skipped for already holding the same
 * allowance type for an overlapping period — before anything is saved.
 */
const EmployeeAllowanceBulkAssignDialog = ({ onClose }: { onClose: () => void }) => {
  const { enqueueSnackbar } = useSnackbar();
  const queryClient = useQueryClient();

  const [allowanceType, setAllowanceType] = useState<Option | null>(null);
  const [amount, setAmount] = useState('');
  const [from, setFrom] = useState<Dayjs | null>(null);
  const [to, setTo] = useState<Dayjs | null>(null);
  const [departments, setDepartments] = useState<Option[]>([]);
  const [designations, setDesignations] = useState<Option[]>([]);
  const [costCenters, setCostCenters] = useState<Option[]>([]);
  const [preview, setPreview] = useState<any | null>(null);
  const [done, setDone] = useState<any | null>(null);

  const { data: typeOptions = [] } = useQuery<Option[]>({
    queryKey: ['bulkAllowance', 'allowanceTypes'],
    queryFn: async () =>
      ((await humanResourcesServices.getAllowanceTypesList({ page: 1, limit: 200 })).data || []).map(
        (t: any) => ({ id: t.id, label: t.name })
      ),
  });
  const { data: departmentOptions = [] } = useQuery<Option[]>({
    queryKey: ['bulkAllowance', 'departments'],
    queryFn: async () =>
      ((await humanResourcesServices.getDepartmentsList({ page: 1, limit: 500 })).data || []).map(
        (d: any) => ({ id: d.id, label: d.name })
      ),
  });
  const { data: designationOptions = [] } = useQuery<Option[]>({
    queryKey: ['bulkAllowance', 'designations'],
    queryFn: async () =>
      ((await humanResourcesServices.getDesignationsList({ page: 1, limit: 500 })).data || []).map(
        (d: any) => ({ id: d.id, label: d.title })
      ),
  });
  const { data: costCenterOptions = [] } = useQuery<Option[]>({
    queryKey: ['bulkAllowance', 'costCenters'],
    queryFn: async () => {
      const res = await costCenterservices.getCostCenters();
      const list = Array.isArray(res) ? res : res?.data || [];
      return list.map((c: any) => ({ id: c.id, label: c.name }));
    },
  });

  const hasFilter = departments.length + designations.length + costCenters.length > 0;
  const canSubmit = !!allowanceType && Number(amount) > 0 && !!from && hasFilter;

  const buildPayload = (dryRun: boolean) => ({
    allowance_type_id: allowanceType?.id,
    amount: Number(amount),
    effective_from: from?.format('YYYY-MM-DD'),
    effective_to: to ? to.format('YYYY-MM-DD') : null,
    department_ids: departments.map((o) => o.id),
    designation_ids: designations.map((o) => o.id),
    cost_center_ids: costCenters.map((o) => o.id),
    dry_run: dryRun,
  });

  const { mutate: run, isPending } = useMutation({
    mutationFn: (dryRun: boolean) =>
      humanResourcesServices.bulkAssignEmployeeAllowances(buildPayload(dryRun)),
    onSuccess: (response: any) => {
      if (response.dry_run) {
        setPreview(response);
      } else {
        setDone(response);
        setPreview(null);
        queryClient.invalidateQueries({ queryKey: ['employeeAllowances'] });
      }
    },
    onError: (error: any) => enqueueSnackbar(getErrorMessage(error), { variant: 'error' }),
  });

  // Any change to the inputs invalidates a previous preview.
  const edit = <T,>(setter: (v: T) => void) => (v: T) => {
    setter(v);
    setPreview(null);
  };

  const multi = (
    label: string,
    options: Option[],
    value: Option[],
    setter: (v: Option[]) => void
  ) => (
    <Autocomplete
      multiple
      size='small'
      options={options}
      value={value}
      disabled={!!done}
      disableCloseOnSelect
      isOptionEqualToValue={(o, v) => o.id === v.id}
      onChange={(_, v) => edit(setter)(v)}
      renderInput={(params) => <TextField {...params} label={label} />}
    />
  );

  return (
    <>
      <DialogTitle>Assign Allowance to Employees</DialogTitle>
      <DialogContent>
        <Stack spacing={2} sx={{ pt: 1 }}>
          <Autocomplete
            size='small'
            options={typeOptions}
            value={allowanceType}
            disabled={!!done}
            isOptionEqualToValue={(o, v) => o.id === v.id}
            onChange={(_, v) => edit(setAllowanceType)(v)}
            renderInput={(params) => <TextField {...params} label='Allowance Type' />}
          />
          <TextField
            size='small'
            label='Amount'
            disabled={!!done}
            value={amount ? Number(amount).toLocaleString('en-US') : ''}
            onChange={(e) => edit(setAmount)(e.target.value.replace(/[^0-9.]/g, ''))}
          />
          <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2}>
            <DatePicker
              label='Effective From'
              value={from}
              disabled={!!done}
              onChange={(v) => edit(setFrom)(v ? dayjs(v) : null)}
              slotProps={{ textField: { size: 'small', fullWidth: true } }}
            />
            <DatePicker
              label='Effective To (optional)'
              value={to}
              minDate={from ?? undefined}
              disabled={!!done}
              onChange={(v) => edit(setTo)(v ? dayjs(v) : null)}
              slotProps={{ textField: { size: 'small', fullWidth: true } }}
            />
          </Stack>

          <Typography variant='subtitle2'>Assign to employees in…</Typography>
          {multi('Departments', departmentOptions, departments, setDepartments)}
          {multi('Designations', designationOptions, designations, setDesignations)}
          {multi('Cost Centers', costCenterOptions, costCenters, setCostCenters)}
          <Typography variant='caption' color='text.secondary'>
            Choose at least one. When several are chosen, an employee must match
            all of them. Only active employees are included.
          </Typography>

          {preview && (
            <Alert severity={preview.assigned ? 'info' : 'warning'}>
              {preview.message}
              {preview.assigned > 0 && (
                <Typography variant='body2' sx={{ mt: 1, maxHeight: 140, overflow: 'auto' }}>
                  {preview.employees.join(', ')}
                </Typography>
              )}
              {preview.skipped > 0 && (
                <Typography variant='body2' sx={{ mt: 1 }}>
                  Already have this allowance for an overlapping period:{' '}
                  {preview.skipped_employees.join(', ')}
                </Typography>
              )}
            </Alert>
          )}
          {done && <Alert severity='success'>{done.message}</Alert>}
        </Stack>
      </DialogContent>
      <DialogActions>
        <Button size='small' onClick={onClose}>
          Close
        </Button>
        {!done && (
          <>
            <LoadingButton
              size='small'
              variant='outlined'
              disabled={!canSubmit}
              loading={isPending}
              onClick={() => run(true)}
            >
              Preview
            </LoadingButton>
            <LoadingButton
              size='small'
              variant='contained'
              disabled={!canSubmit || !preview || preview.assigned === 0}
              loading={isPending}
              onClick={() => run(false)}
            >
              {preview?.assigned ? `Assign to ${preview.assigned}` : 'Assign'}
            </LoadingButton>
          </>
        )}
      </DialogActions>
    </>
  );
};

export default EmployeeAllowanceBulkAssignDialog;
