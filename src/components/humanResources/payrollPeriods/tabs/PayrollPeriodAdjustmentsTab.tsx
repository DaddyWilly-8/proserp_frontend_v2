'use client';

import {
  AccessTimeOutlined,
  AddCircleOutline,
  CheckCircleOutline,
  ClearOutlined,
  DeleteOutline,
  DescriptionOutlined,
  DownloadOutlined,
  EditOutlined,
  ErrorOutline,
  EventAvailableOutlined,
  EventBusyOutlined,
  InsertDriveFileOutlined,
  RemoveCircleOutline,
  SearchOutlined,
  UploadOutlined,
} from '@mui/icons-material';
import {
  Alert,
  alpha,
  Autocomplete,
  Box,
  Button,
  Chip,
  CircularProgress,
  Dialog,
  IconButton,
  InputAdornment,
  LinearProgress,
  DialogActions as MuiDialogActions,
  DialogContent as MuiDialogContent,
  DialogTitle as MuiDialogTitle,
  Paper,
  Stack,
  Tab,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableFooter,
  TableHead,
  TableRow,
  Tabs,
  TextField,
  Tooltip,
  Typography,
  useMediaQuery,
  useTheme,
} from '@mui/material';
import { DatePicker } from '@mui/x-date-pickers';
import { useMutation, useQuery } from '@tanstack/react-query';
import dayjs from 'dayjs';
import { useSnackbar } from 'notistack';
import React, { ChangeEvent, useEffect, useState } from 'react';
import { useDictionary } from '@/app/[lang]/contexts/DictionaryContext';
import { sanitizedNumber } from '@/app/helpers/input-sanitization-helpers';
import CommaSeparatedField from '@/shared/Inputs/CommaSeparatedField';
import EmployeeSelector from '../../employees/EmployeeSelector';
import { EmployeesProvider } from '../../employees/EmployeesProvider';
import { Employee } from '../../employees/EmployeesType';
import humanResourcesServices from '../../humanResourcesServices';
import AddAdjustmentsBatchDialog from './AddAdjustmentsBatchDialog';
import LogAbsenceBatchDialog from './LogAbsenceBatchDialog';
import LogAbsenceRangeDialog from './LogAbsenceRangeDialog';
import LogOvertimeBatchDialog from './LogOvertimeBatchDialog';

interface PayrollPeriodAdjustmentsTabProps {
  payrollPeriodId: number;
  year: number;
  month: number;
}

interface AdjustmentEmployee {
  id: number;
  employee_number: string;
  first_name: string;
  last_name: string;
}

interface PeriodAllowance {
  id: number;
  payroll_period_id: number;
  employee_id: number;
  allowance_type_id: number;
  amount: number;
  remarks: string | null;
  employee: AdjustmentEmployee;
  allowance_type: {
    id: number;
    name: string;
  };
  allowanceType: {
    id: number;
    name: string;
  };
}

interface PeriodDeduction {
  id: number;
  payroll_period_id: number;
  employee_id: number;
  deduction_type_id: number;
  amount: number;
  remarks: string | null;
  employee: AdjustmentEmployee;
  deduction_type: {
    id: number;
    name: string;
  };
  deductionType?: {
    id: number;
    name: string;
  };
}

interface PeriodOvertime {
  id: number;
  payroll_period_id: number;
  employee_id: number;
  overtime_type_id: number;
  date: string;
  hours: number;
  remarks: string | null;
  employee: AdjustmentEmployee;
  // Laravel snake-cases relation names when serializing to JSON, so the
  // overtimeType() relation comes back as overtime_type, not overtimeType.
  overtime_type?: {
    id: number;
    name: string;
    multiplier: number;
  };
}

interface OvertimeType {
  id: number;
  name: string;
  multiplier: number;
}

interface PeriodAbsence {
  id: number;
  payroll_period_id: number;
  employee_id: number;
  date: string;
  hours: number;
  hourly_rate: number | null;
  amount: number;
  remarks: string | null;
  employee: AdjustmentEmployee;
}

interface LeaveTypeOption {
  id: number;
  name: string;
}

interface PeriodLeaveEncashment {
  id: number;
  payroll_period_id: number;
  employee_id: number;
  leave_type_id: number;
  days_bought: number;
  amount: number;
  remarks: string | null;
  employee: AdjustmentEmployee;
  leave_type?: {
    id: number;
    name: string;
  };
}

interface PeriodAdjustments {
  allowances: PeriodAllowance[];
  deductions: PeriodDeduction[];
  overtime: PeriodOvertime[];
  absences: PeriodAbsence[];
  leaveEncashments: PeriodLeaveEncashment[];
}

interface ImportResult {
  message: string;
  imported: number;
  skipped: number;
  errors: Array<{
    row: number;
    error: string;
  }>;
}

const MONTH_KEYS = [
  'january',
  'february',
  'march',
  'april',
  'may',
  'june',
  'july',
  'august',
  'september',
  'october',
  'november',
  'december',
];

const getApiErrorMessage = (error: any, fallback: string) => {
  const validationErrors = error?.response?.data?.validation_errors;
  if (validationErrors && typeof validationErrors === 'object') {
    const first = Object.values(validationErrors)[0] as any;
    return Array.isArray(first) ? first[0] : String(first);
  }
  return (
    error?.response?.data?.message || error?.message || fallback
  );
};

interface TabPanelProps {
  children?: React.ReactNode;
  index: number;
  value: number;
}

const TabPanel = ({ children, value, index }: TabPanelProps) => (
  <div hidden={value !== index} role='tabpanel'>
    {value === index && <Box sx={{ pt: 3 }}>{children}</Box>}
  </div>
);

const PayrollPeriodAdjustmentsTab = ({
  payrollPeriodId,
  year,
  month,
}: PayrollPeriodAdjustmentsTabProps) => {
  const dictionary = useDictionary();
  const t = dictionary.humanResources.payrollPeriods;
  const getErrorMessage = (error: any) =>
    getApiErrorMessage(error, t.adjustmentsTab.somethingWentWrong);
  const theme = useTheme();
  const belowLargeScreen = useMediaQuery(theme.breakpoints.down('lg'));
  const { enqueueSnackbar } = useSnackbar();
  const isDark = theme.type === 'dark';

  const [tabValue, setTabValue] = useState(0);
  const [allowanceSearch, setAllowanceSearch] = useState('');
  const [deductionSearch, setDeductionSearch] = useState('');
  const [uploadDialogOpen, setUploadDialogOpen] = useState(false);
  const [file, setFile] = useState<File | null>(null);
  const [importResult, setImportResult] = useState<ImportResult | null>(null);

  // Edit states
  const [editingAllowance, setEditingAllowance] =
    useState<PeriodAllowance | null>(null);
  const [editingDeduction, setEditingDeduction] =
    useState<PeriodDeduction | null>(null);
  const [editAmount, setEditAmount] = useState<number>(0);
  const [editRemarks, setEditRemarks] = useState<string>('');

  // Delete confirmation
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [deletingId, setDeletingId] = useState<number | null>(null);
  const [deletingType, setDeletingType] = useState<
    | 'allowance'
    | 'deduction'
    | 'overtime'
    | 'absence'
    | 'leaveEncashment'
    | null
  >(null);

  // Overtime — logged one dated entry at a time (not bulk-uploaded).
  // Dates are bounded to the period itself — an entry claims to have
  // happened within the month it's being recovered against.
  const periodStart = dayjs(new Date(year, month - 1, 1));
  const periodEnd = periodStart.endOf('month');
  const defaultOvertimeDate = () => {
    const today = dayjs();
    if (today.isAfter(periodEnd)) return periodEnd.toISOString();
    if (today.isBefore(periodStart)) return periodStart.toISOString();
    return today.toISOString();
  };

  const [overtimeSearch, setOvertimeSearch] = useState('');
  const [overtimeDialogOpen, setOvertimeDialogOpen] = useState(false);
  const [editingOvertime, setEditingOvertime] =
    useState<PeriodOvertime | null>(null);
  const [overtimeEmployee, setOvertimeEmployee] = useState<Employee | null>(
    null
  );
  const [overtimeType, setOvertimeType] = useState<OvertimeType | null>(null);
  const [overtimeDate, setOvertimeDate] = useState<string>(
    defaultOvertimeDate()
  );
  const [overtimeHours, setOvertimeHours] = useState<number | ''>('');
  const [overtimeRemarks, setOvertimeRemarks] = useState('');

  // Absent hours — same dated-entry shape as Overtime above, but the amount
  // it produces at payslip time is a pre-tax deduction, not extra pay. No
  // "type" selector: an absent hour is just an absent hour.
  const [absenceSearch, setAbsenceSearch] = useState('');
  const [absenceDialogOpen, setAbsenceDialogOpen] = useState(false);
  const [editingAbsence, setEditingAbsence] = useState<PeriodAbsence | null>(
    null
  );
  const [absenceEmployee, setAbsenceEmployee] = useState<Employee | null>(
    null
  );
  const [absenceDate, setAbsenceDate] = useState<string>(
    defaultOvertimeDate()
  );
  const [absenceHours, setAbsenceHours] = useState<number | ''>('');
  const [absenceHourlyRate, setAbsenceHourlyRate] = useState<number | ''>('');
  const [absenceHourlyRateTouched, setAbsenceHourlyRateTouched] =
    useState(false);
  const [absenceRemarks, setAbsenceRemarks] = useState('');

  // Derived hourly rate (basic_salary / standard_hours_per_month) for the
  // entry being edited — same idea as the Leave Encashment daily-rate query
  // below, used to auto-fill Rate/Hour so HR can see (and override) it
  // rather than typing arithmetic the system already has every input for.
  const { data: absenceHourlyRateResponse } = useQuery({
    queryKey: ['absenceHourlyRate', absenceEmployee?.id],
    queryFn: () =>
      humanResourcesServices.getAbsenceHourlyRate(absenceEmployee?.id),
    enabled: absenceDialogOpen && !!absenceEmployee,
  });
  const derivedAbsenceHourlyRate: number | null =
    absenceHourlyRateResponse?.hourly_rate ?? null;

  useEffect(() => {
    if (absenceHourlyRateTouched || derivedAbsenceHourlyRate === null) return;
    setAbsenceHourlyRate(derivedAbsenceHourlyRate);
  }, [derivedAbsenceHourlyRate, absenceHourlyRateTouched]);

  const absenceComputedAmount =
    absenceHours === '' || absenceHourlyRate === ''
      ? null
      : Math.round(Number(absenceHours) * Number(absenceHourlyRate) * 100) /
        100;

  // Leave Encashment — "employer buys back unused leave days". A single-entry
  // form only (no bulk upload, no edit): each save pairs a taxable payroll
  // allowance with a decrement of the employee's leave_allocations balance,
  // so changing days/amount after the fact means delete-and-redo, the same
  // way the balance-affecting Leave Request flow works.
  const [leaveEncashmentSearch, setLeaveEncashmentSearch] = useState('');
  const [leaveEncashmentDialogOpen, setLeaveEncashmentDialogOpen] =
    useState(false);
  const [leaveEncashmentEmployee, setLeaveEncashmentEmployee] =
    useState<Employee | null>(null);
  const [leaveEncashmentType, setLeaveEncashmentType] =
    useState<LeaveTypeOption | null>(null);
  const [leaveEncashmentDaysBought, setLeaveEncashmentDaysBought] = useState<
    number | ''
  >('');
  const [leaveEncashmentAmount, setLeaveEncashmentAmount] = useState<
    number | ''
  >('');
  // Once HR edits Amount directly, auto-fill stops overwriting it — days
  // bought or employee changing after that no longer recomputes it.
  const [leaveEncashmentAmountTouched, setLeaveEncashmentAmountTouched] =
    useState(false);
  const [leaveEncashmentRemarks, setLeaveEncashmentRemarks] = useState('');

  // Add Allowances / Deductions — the multi-row counterpart to the Excel
  // upload, for when HR has a handful of adjustments to make and it isn't
  // worth building a sheet for. 'allowance' | 'deduction' picks which kind
  // the dialog is adding, mirroring which sub-tab it was opened from.
  const [addAdjustmentBatchKind, setAddAdjustmentBatchKind] = useState<
    'allowance' | 'deduction' | null
  >(null);
  const [overtimeBatchDialogOpen, setOvertimeBatchDialogOpen] = useState(false);
  const [absenceBatchDialogOpen, setAbsenceBatchDialogOpen] = useState(false);
  const [absenceRangeDialogOpen, setAbsenceRangeDialogOpen] = useState(false);

  const monthKey = MONTH_KEYS[month - 1];
  const monthName = (monthKey && (t.common.months as Record<string, string>)[monthKey]) || month;

  // Query to fetch adjustments using periodAdjustmentReview
  const {
    data: adjustmentsData,
    isLoading: isLoadingAdjustments,
    refetch: refetchAdjustments,
  } = useQuery({
    queryKey: ['periodAdjustments', String(payrollPeriodId)],
    queryFn: () =>
      humanResourcesServices.periodAdjustmentReview(payrollPeriodId),
  });

  const adjustments: PeriodAdjustments = adjustmentsData?.data ||
    adjustmentsData || {
      allowances: [],
      deductions: [],
      overtime: [],
      absences: [],
      leaveEncashments: [],
    };

  // Ad-hoc entries here are only ever read by PayrollService::computePayslip()
  // at the moment a run's payslips are generated — a locked snapshot from
  // then on. Once this period's run has moved past Draft, adding/editing/
  // deleting one silently wouldn't apply to it, so the forms are disabled
  // rather than letting HR submit something that quietly does nothing (the
  // backend enforces this too — see GuardsPayrollPeriodEditability).
  const { data: periodRunsData } = useQuery({
    queryKey: ['payrollRunsForPeriod', String(payrollPeriodId)],
    queryFn: () =>
      humanResourcesServices.getPayrollRunsList({
        payroll_period_id: payrollPeriodId,
      }),
  });
  const periodRuns: { status: string }[] = periodRunsData?.data || [];
  const lockedRun = periodRuns.find((run) => run.status !== 'draft');
  const isPeriodLocked = !!lockedRun;
  const lockedStatus = lockedRun
    ? (t.common.status as Record<string, string>)[(lockedRun.status || '').toLowerCase()] ||
      lockedRun.status
    : '';

  // Overtime types for the "Log Overtime" dialog's type selector.
  const { data: overtimeTypesResponse } = useQuery({
    queryKey: ['overtimeTypesForPeriodOvertime'],
    queryFn: () => humanResourcesServices.getOvertimeTypesList({ limit: 200 }),
  });
  const overtimeTypes: OvertimeType[] = overtimeTypesResponse?.data || [];

  // Leave types for the "Buy Leave" dialog's type selector.
  const { data: leaveTypesResponse } = useQuery({
    queryKey: ['leaveTypesForLeaveEncashment'],
    queryFn: () => humanResourcesServices.getAllLeaveTypes(),
    enabled: leaveEncashmentDialogOpen,
  });
  const leaveTypeOptions: LeaveTypeOption[] = leaveTypesResponse?.data || [];

  // The employee's remaining balance for the selected leave type/year, shown
  // as a live check before HR commits to a days-bought figure — the backend
  // re-validates this anyway, but surfacing it here avoids a round-trip.
  const { data: leaveEncashmentAllocationsResponse } = useQuery({
    queryKey: [
      'leaveAllocationsForLeaveEncashment',
      leaveEncashmentEmployee?.id,
      year,
    ],
    queryFn: () =>
      humanResourcesServices.getLeaveAllocationsList({
        employee_id: leaveEncashmentEmployee?.id,
        year,
        limit: 200,
      }),
    enabled: leaveEncashmentDialogOpen && !!leaveEncashmentEmployee,
  });
  const leaveEncashmentAllocation = (
    leaveEncashmentAllocationsResponse?.data || []
  ).find((a: any) => a.leave_type_id === leaveEncashmentType?.id);

  // The employee's daily rate (basic_salary / standard_hours_per_month *
  // standard_hours_per_day — same derivation PayrollService uses for
  // overtime/absence), used to auto-fill Amount as days_bought * rate so HR
  // isn't typing arithmetic the system already has every input for.
  const { data: leaveEncashmentDailyRateResponse } = useQuery({
    queryKey: ['leaveEncashmentDailyRate', leaveEncashmentEmployee?.id],
    queryFn: () =>
      humanResourcesServices.getLeaveEncashmentDailyRate(
        leaveEncashmentEmployee?.id
      ),
    enabled: leaveEncashmentDialogOpen && !!leaveEncashmentEmployee,
    retry: false,
  });
  const leaveEncashmentDailyRate: number | null =
    leaveEncashmentDailyRateResponse?.daily_rate ?? null;

  useEffect(() => {
    if (
      leaveEncashmentAmountTouched ||
      leaveEncashmentDaysBought === '' ||
      leaveEncashmentDailyRate === null
    )
      return;

    setLeaveEncashmentAmount(
      Math.round(Number(leaveEncashmentDaysBought) * leaveEncashmentDailyRate * 100) / 100
    );
  }, [
    leaveEncashmentDaysBought,
    leaveEncashmentDailyRate,
    leaveEncashmentAmountTouched,
  ]);

  // Download template mutation
  const { mutate: downloadTemplate, isPending: isDownloading } = useMutation({
    mutationFn: humanResourcesServices.downloadPeriodAdjustmentTemplate,
    onSuccess: (blob: Blob) => {
      const url = window.URL.createObjectURL(blob);
      const anchor = document.createElement('a');
      anchor.href = url;
      anchor.download = 'payroll-adjustments-template.xlsx';
      anchor.click();
      window.URL.revokeObjectURL(url);
      enqueueSnackbar(t.adjustmentsTab.messages.templateDownloaded, {
        variant: 'success',
      });
    },
    onError: (error: any) =>
      enqueueSnackbar(getErrorMessage(error), { variant: 'error' }),
  });

  // Upload adjustments mutation
  const { mutate: importAdjustments, isPending: isImporting } = useMutation({
    mutationFn: (file: File) =>
      humanResourcesServices.importPeriodAdjustmentExcel(payrollPeriodId, {
        adjustments_excel: file,
      }),
    onSuccess: (response: any) => {
      const result = response.data || response;
      setImportResult(result);
      setFile(null);

      if (result.errors && result.errors.length > 0) {
        enqueueSnackbar(
          t.adjustmentsTab.messages.errorsFound
            .replace('{message}', String(result.message))
            .replace('{count}', String(result.errors.length)),
          { variant: 'warning' }
        );
      } else if (result.imported > 0 && result.skipped === 0) {
        enqueueSnackbar(result.message || t.adjustmentsTab.messages.importSuccess, {
          variant: 'success',
        });
      } else if (result.imported > 0 && result.skipped > 0) {
        enqueueSnackbar(
          t.adjustmentsTab.messages.importedSkipped
            .replace('{message}', String(result.message))
            .replace('{imported}', String(result.imported))
            .replace('{skipped}', String(result.skipped)),
          { variant: 'warning' }
        );
      } else {
        enqueueSnackbar(
          result.message ||
            t.adjustmentsTab.messages.noneImported,
          { variant: 'error' }
        );
      }

      // Any successful row (even alongside some skipped/errored ones) changes
      // what the active Allowances/Deductions tab should be showing.
      if (result.imported > 0) {
        refetchAdjustments();
      }
    },
    onError: (error: any) => {
      enqueueSnackbar(getErrorMessage(error), { variant: 'error' });
    },
  });

  // Edit allowance mutation
  const editAllowanceMutation = useMutation({
    mutationFn: (payload: { id: number; amount: number; remarks: string }) =>
      humanResourcesServices.updateperiodAdjustmentAllowance({
        id: payload.id,
        amount: payload.amount,
        remarks: payload.remarks,
      }),
    onSuccess: () => {
      setEditingAllowance(null);
      refetchAdjustments();
      enqueueSnackbar(t.adjustmentsTab.messages.allowanceUpdated, { variant: 'success' });
    },
    onError: (error: any) => {
      enqueueSnackbar(getErrorMessage(error), { variant: 'error' });
    },
  });

  // Edit deduction mutation
  const editDeductionMutation = useMutation({
    mutationFn: (payload: { id: number; amount: number; remarks: string }) =>
      humanResourcesServices.updateperiodAdjustmentDeducction({
        id: payload.id,
        amount: payload.amount,
        remarks: payload.remarks,
      }),
    onSuccess: () => {
      setEditingDeduction(null);
      refetchAdjustments();
      enqueueSnackbar(t.adjustmentsTab.messages.deductionUpdated, { variant: 'success' });
    },
    onError: (error: any) => {
      enqueueSnackbar(getErrorMessage(error), { variant: 'error' });
    },
  });

  // Delete allowance mutation
  const deleteAllowanceMutation = useMutation({
    mutationFn: (id: number) =>
      humanResourcesServices.deleteperiodAdjustmentAllowance(id),
    onSuccess: () => {
      setDeleteDialogOpen(false);
      setDeletingId(null);
      setDeletingType(null);
      refetchAdjustments();
      enqueueSnackbar(t.adjustmentsTab.messages.allowanceDeleted, { variant: 'success' });
    },
    onError: (error: any) => {
      setDeleteDialogOpen(false);
      enqueueSnackbar(getErrorMessage(error), { variant: 'error' });
    },
  });

  // Delete deduction mutation
  const deleteDeductionMutation = useMutation({
    mutationFn: (id: number) =>
      humanResourcesServices.deleteperiodAdjustmentDeduction(id),
    onSuccess: () => {
      setDeleteDialogOpen(false);
      setDeletingId(null);
      setDeletingType(null);
      refetchAdjustments();
      enqueueSnackbar(t.adjustmentsTab.messages.deductionDeleted, { variant: 'success' });
    },
    onError: (error: any) => {
      setDeleteDialogOpen(false);
      enqueueSnackbar(getErrorMessage(error), { variant: 'error' });
    },
  });

  // Edit overtime entry mutation
  const editOvertimeMutation = useMutation({
    mutationFn: humanResourcesServices.updatePeriodOvertime,
    onSuccess: () => {
      closeOvertimeDialog();
      refetchAdjustments();
      enqueueSnackbar(t.adjustmentsTab.messages.overtimeUpdated, {
        variant: 'success',
      });
    },
    onError: (error: any) => {
      enqueueSnackbar(getErrorMessage(error), { variant: 'error' });
    },
  });

  // Delete overtime entry mutation
  const deleteOvertimeMutation = useMutation({
    mutationFn: (id: number) => humanResourcesServices.deletePeriodOvertime(id),
    onSuccess: () => {
      setDeleteDialogOpen(false);
      setDeletingId(null);
      setDeletingType(null);
      refetchAdjustments();
      enqueueSnackbar(t.adjustmentsTab.messages.overtimeRemoved, {
        variant: 'success',
      });
    },
    onError: (error: any) => {
      setDeleteDialogOpen(false);
      enqueueSnackbar(getErrorMessage(error), { variant: 'error' });
    },
  });

  // Edit absence entry mutation
  const editAbsenceMutation = useMutation({
    mutationFn: humanResourcesServices.updatePeriodAbsence,
    onSuccess: () => {
      closeAbsenceDialog();
      refetchAdjustments();
      enqueueSnackbar(t.adjustmentsTab.messages.absenceUpdated, {
        variant: 'success',
      });
    },
    onError: (error: any) => {
      enqueueSnackbar(getErrorMessage(error), { variant: 'error' });
    },
  });

  // Delete absence entry mutation
  const deleteAbsenceMutation = useMutation({
    mutationFn: (id: number) => humanResourcesServices.deletePeriodAbsence(id),
    onSuccess: () => {
      setDeleteDialogOpen(false);
      setDeletingId(null);
      setDeletingType(null);
      refetchAdjustments();
      enqueueSnackbar(t.adjustmentsTab.messages.absenceRemoved, {
        variant: 'success',
      });
    },
    onError: (error: any) => {
      setDeleteDialogOpen(false);
      enqueueSnackbar(getErrorMessage(error), { variant: 'error' });
    },
  });

  // Add leave encashment mutation
  const addLeaveEncashmentMutation = useMutation({
    mutationFn: humanResourcesServices.addPeriodLeaveEncashment,
    onSuccess: () => {
      closeLeaveEncashmentDialog();
      refetchAdjustments();
      enqueueSnackbar(t.adjustmentsTab.messages.leaveEncashmentAdded, {
        variant: 'success',
      });
    },
    onError: (error: any) => {
      enqueueSnackbar(getErrorMessage(error), { variant: 'error' });
    },
  });

  // Delete leave encashment mutation
  const deleteLeaveEncashmentMutation = useMutation({
    mutationFn: (id: number) =>
      humanResourcesServices.deletePeriodLeaveEncashment(id),
    onSuccess: () => {
      setDeleteDialogOpen(false);
      setDeletingId(null);
      setDeletingType(null);
      refetchAdjustments();
      enqueueSnackbar(t.adjustmentsTab.messages.leaveEncashmentRemoved, {
        variant: 'success',
      });
    },
    onError: (error: any) => {
      setDeleteDialogOpen(false);
      enqueueSnackbar(getErrorMessage(error), { variant: 'error' });
    },
  });

  const closeOvertimeDialog = () => {
    setOvertimeDialogOpen(false);
    setEditingOvertime(null);
    setOvertimeEmployee(null);
    setOvertimeType(null);
    setOvertimeDate(defaultOvertimeDate());
    setOvertimeHours('');
    setOvertimeRemarks('');
  };

  const handleOvertimeEditClick = (item: PeriodOvertime) => {
    setEditingOvertime(item);
    setOvertimeEmployee(item.employee as unknown as Employee);
    setOvertimeType(
      item.overtime_type
        ? { id: item.overtime_type.id, name: item.overtime_type.name, multiplier: item.overtime_type.multiplier }
        : null
    );
    setOvertimeDate(dayjs(item.date).toISOString());
    setOvertimeHours(item.hours);
    setOvertimeRemarks(item.remarks || '');
    setOvertimeDialogOpen(true);
  };

  const handleOvertimeSave = () => {
    if (!overtimeType || !overtimeDate || overtimeHours === '' || !editingOvertime)
      return;

    editOvertimeMutation.mutate({
      id: editingOvertime.id,
      overtime_type_id: overtimeType.id,
      date: dayjs(overtimeDate).format('YYYY-MM-DD'),
      hours: Number(overtimeHours),
      remarks: overtimeRemarks || undefined,
    });
  };

  const filterOvertimeEntries = (items: PeriodOvertime[], query: string) => {
    const q = query.trim().toLowerCase();
    if (!q) return items;

    return items.filter((item) => {
      const employee = item.employee;
      const haystack = [
        employee?.employee_number,
        employee?.first_name,
        employee?.last_name,
        item.overtime_type?.name,
        item.remarks,
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();
      return haystack.includes(q);
    });
  };

  const closeAbsenceDialog = () => {
    setAbsenceDialogOpen(false);
    setEditingAbsence(null);
    setAbsenceEmployee(null);
    setAbsenceDate(defaultOvertimeDate());
    setAbsenceHours('');
    setAbsenceHourlyRate('');
    setAbsenceHourlyRateTouched(false);
    setAbsenceRemarks('');
  };

  const handleAbsenceEditClick = (item: PeriodAbsence) => {
    setEditingAbsence(item);
    setAbsenceEmployee(item.employee as unknown as Employee);
    setAbsenceDate(dayjs(item.date).toISOString());
    setAbsenceHours(item.hours);
    // A previously-saved override is shown as-is (touched=true, so the
    // derived-rate query below never clobbers it); no override on record
    // falls back to showing (and re-deriving) the contract rate, same as a
    // brand new entry would.
    setAbsenceHourlyRate(item.hourly_rate ?? '');
    setAbsenceHourlyRateTouched(item.hourly_rate !== null);
    setAbsenceRemarks(item.remarks || '');
    setAbsenceDialogOpen(true);
  };

  const handleAbsenceSave = () => {
    if (!absenceDate || absenceHours === '' || !editingAbsence) return;

    editAbsenceMutation.mutate({
      id: editingAbsence.id,
      date: dayjs(absenceDate).format('YYYY-MM-DD'),
      hours: Number(absenceHours),
      hourly_rate: absenceHourlyRate === '' ? null : Number(absenceHourlyRate),
      remarks: absenceRemarks || undefined,
    });
  };

  const filterAbsenceEntries = (items: PeriodAbsence[], query: string) => {
    const q = query.trim().toLowerCase();
    if (!q) return items;

    return items.filter((item) => {
      const employee = item.employee;
      const haystack = [
        employee?.employee_number,
        employee?.first_name,
        employee?.last_name,
        item.remarks,
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();
      return haystack.includes(q);
    });
  };

  const closeLeaveEncashmentDialog = () => {
    setLeaveEncashmentDialogOpen(false);
    setLeaveEncashmentEmployee(null);
    setLeaveEncashmentType(null);
    setLeaveEncashmentDaysBought('');
    setLeaveEncashmentAmount('');
    setLeaveEncashmentAmountTouched(false);
    setLeaveEncashmentRemarks('');
  };

  const handleLeaveEncashmentSave = () => {
    if (
      !leaveEncashmentEmployee ||
      !leaveEncashmentType ||
      leaveEncashmentDaysBought === '' ||
      leaveEncashmentAmount === ''
    )
      return;

    addLeaveEncashmentMutation.mutate({
      payroll_period_id: payrollPeriodId,
      employee_id: leaveEncashmentEmployee.id,
      leave_type_id: leaveEncashmentType.id,
      year,
      days_bought: Number(leaveEncashmentDaysBought),
      amount: Number(leaveEncashmentAmount),
      remarks: leaveEncashmentRemarks || undefined,
    });
  };

  const filterLeaveEncashmentEntries = (
    items: PeriodLeaveEncashment[],
    query: string
  ) => {
    const q = query.trim().toLowerCase();
    if (!q) return items;

    return items.filter((item) => {
      const employee = item.employee;
      const haystack = [
        employee?.employee_number,
        employee?.first_name,
        employee?.last_name,
        item.leave_type?.name,
        item.remarks,
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();
      return haystack.includes(q);
    });
  };

  const handleFileChange = (event: ChangeEvent<HTMLInputElement>) => {
    setFile(event.target.files?.[0] || null);
    setImportResult(null);
  };

  const handleTabChange = (_event: React.SyntheticEvent, newValue: number) => {
    setTabValue(newValue);
    refetchAdjustments();
  };

  const handleCloseUploadDialog = () => {
    setUploadDialogOpen(false);
    setFile(null);
    setImportResult(null);
  };

  const handleEditClick = (
    item: PeriodAllowance | PeriodDeduction,
    type: 'allowance' | 'deduction'
  ) => {
    if (type === 'allowance') {
      const allowance = item as PeriodAllowance;
      setEditingAllowance(allowance);
      setEditAmount(allowance.amount);
      setEditRemarks(allowance.remarks || '');
    } else {
      const deduction = item as PeriodDeduction;
      setEditingDeduction(deduction);
      setEditAmount(deduction.amount);
      setEditRemarks(deduction.remarks || '');
    }
  };

  const handleEditSave = () => {
    if (editingAllowance) {
      editAllowanceMutation.mutate({
        id: editingAllowance.id,
        amount: editAmount,
        remarks: editRemarks,
      });
    } else if (editingDeduction) {
      editDeductionMutation.mutate({
        id: editingDeduction.id,
        amount: editAmount,
        remarks: editRemarks,
      });
    }
  };

  const handleDeleteClick = (
    id: number,
    type: 'allowance' | 'deduction' | 'overtime' | 'absence' | 'leaveEncashment'
  ) => {
    setDeletingId(id);
    setDeletingType(type);
    setDeleteDialogOpen(true);
  };

  const handleDeleteConfirm = () => {
    if (deletingId && deletingType) {
      if (deletingType === 'allowance') {
        deleteAllowanceMutation.mutate(deletingId);
      } else if (deletingType === 'deduction') {
        deleteDeductionMutation.mutate(deletingId);
      } else if (deletingType === 'overtime') {
        deleteOvertimeMutation.mutate(deletingId);
      } else if (deletingType === 'absence') {
        deleteAbsenceMutation.mutate(deletingId);
      } else {
        deleteLeaveEncashmentMutation.mutate(deletingId);
      }
    }
  };

  const getTypeName = (
    item: PeriodAllowance | PeriodDeduction,
    type: 'allowance' | 'deduction'
  ) =>
    type === 'allowance'
      ? (item as PeriodAllowance).allowance_type?.name ||
        (item as PeriodAllowance).allowanceType?.name ||
        t.common.notAvailable
      : (item as PeriodDeduction).deduction_type?.name ||
        (item as PeriodDeduction).deductionType?.name ||
        t.common.notAvailable;

  const filterAdjustments = (
    items: (PeriodAllowance | PeriodDeduction)[],
    type: 'allowance' | 'deduction',
    query: string
  ): (PeriodAllowance | PeriodDeduction)[] => {
    const q = query.trim().toLowerCase();
    if (!q) return items;

    return items.filter((item) => {
      const employee = item.employee;
      const haystack = [
        employee?.employee_number,
        employee?.first_name,
        employee?.last_name,
        getTypeName(item, type),
        item.remarks,
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();
      return haystack.includes(q);
    });
  };

  const renderAdjustmentsTable = (
    type: 'allowance' | 'deduction',
    searchQuery: string
  ) => {
    const allItems: PeriodAllowance[] | PeriodDeduction[] =
      (type === 'allowance' ? adjustments?.allowances : adjustments?.deductions) ||
      [];

    if (allItems.length === 0) {
      return (
        <Alert severity='info' sx={{ borderRadius: 2 }}>
          {type === 'allowance'
            ? t.adjustmentsTab.empty.noAllowances
            : t.adjustmentsTab.empty.noDeductions}
        </Alert>
      );
    }

    const items = filterAdjustments(allItems, type, searchQuery);

    if (items.length === 0) {
      return (
        <Alert severity='info' sx={{ borderRadius: 2 }}>
          {(type === 'allowance'
            ? t.adjustmentsTab.empty.noAllowancesMatch
            : t.adjustmentsTab.empty.noDeductionsMatch
          ).replace('{query}', searchQuery)}
        </Alert>
      );
    }

    const total = items.reduce((sum, item) => sum + Number(item.amount || 0), 0);

    const renderTableRows = (
      items: (PeriodAllowance | PeriodDeduction)[],
      type: 'allowance' | 'deduction'
    ) => {
      if (items.length === 0) return null;

      return items.map((item) => {
        const isAllowance = type === 'allowance';
        const employee = item.employee;
        const typeName = getTypeName(item, type);

        return (
          <TableRow key={item.id} hover>
            <TableCell>
              <Typography variant='body2' noWrap>
                {employee?.employee_number || t.common.notAvailable} —{' '}
                {employee?.first_name || ''} {employee?.last_name || ''}
              </Typography>
            </TableCell>
            <TableCell>
              <Chip
                label={typeName}
                size='small'
                color={isAllowance ? 'success' : 'error'}
                variant='outlined'
              />
            </TableCell>
            <TableCell align='right'>
              <Typography variant='body2' fontWeight='medium'>
                {item.amount.toLocaleString()}
              </Typography>
            </TableCell>
            <TableCell>
              <Typography variant='body2' color='text.secondary'>
                {item.remarks || '-'}
              </Typography>
            </TableCell>
            <TableCell align='center'>
              <Stack direction='row' spacing={0.5} justifyContent='center'>
                <Tooltip title={isPeriodLocked ? t.adjustmentsTab.tooltips.periodLocked : t.common.edit}>
                  <span>
                    <IconButton
                      size='small'
                      onClick={() => handleEditClick(item, type)}
                      disabled={isPeriodLocked}
                      color='primary'
                    >
                      <EditOutlined fontSize='small' />
                    </IconButton>
                  </span>
                </Tooltip>
                <Tooltip title={isPeriodLocked ? t.adjustmentsTab.tooltips.periodLocked : t.common.delete}>
                  <span>
                    <IconButton
                      size='small'
                      onClick={() => handleDeleteClick(item.id, type)}
                      disabled={isPeriodLocked}
                      color='error'
                    >
                      <DeleteOutline fontSize='small' />
                    </IconButton>
                  </span>
                </Tooltip>
              </Stack>
            </TableCell>
          </TableRow>
        );
      });
    };

    return (
      <TableContainer
        component={Paper}
        variant='outlined'
        sx={{ borderRadius: 2, overflowX: 'auto' }}
      >
        <Table size='small' sx={{ minWidth: 650 }}>
          <TableHead>
            <TableRow sx={{ bgcolor: isDark ? 'action.hover' : 'grey.50' }}>
              <TableCell>{t.adjustmentsTab.columns.employee}</TableCell>
              <TableCell>{t.adjustmentsTab.columns.type}</TableCell>
              <TableCell align='right'>{t.common.amount}</TableCell>
              <TableCell>{t.common.remarks}</TableCell>
              <TableCell align='center'>{t.adjustmentsTab.columns.actions}</TableCell>
            </TableRow>
          </TableHead>
          <TableBody>{renderTableRows(items, type)}</TableBody>
          <TableFooter>
            <TableRow sx={{ bgcolor: isDark ? 'action.hover' : 'grey.50' }}>
              <TableCell colSpan={2}>
                <Typography variant='body2' fontWeight={700}>
                  {(items.length !== allItems.length
                    ? t.adjustmentsTab.totalOf
                    : t.adjustmentsTab.total
                  )
                    .replace('{count}', String(items.length))
                    .replace('{all}', String(allItems.length))}
                </Typography>
              </TableCell>
              <TableCell align='right'>
                <Typography variant='body2' fontWeight={700}>
                  {total.toLocaleString()}
                </Typography>
              </TableCell>
              <TableCell colSpan={2} />
            </TableRow>
          </TableFooter>
        </Table>
      </TableContainer>
    );
  };

  const renderOvertimeTable = (searchQuery: string) => {
    const allItems = adjustments?.overtime || [];

    if (allItems.length === 0) {
      return (
        <Alert severity='info' sx={{ borderRadius: 2 }}>
          {t.adjustmentsTab.empty.noOvertime}
        </Alert>
      );
    }

    const items = filterOvertimeEntries(allItems, searchQuery);

    if (items.length === 0) {
      return (
        <Alert severity='info' sx={{ borderRadius: 2 }}>
          {t.adjustmentsTab.empty.noOvertimeMatch.replace('{query}', searchQuery)}
        </Alert>
      );
    }

    const totalHours = items.reduce((sum, item) => sum + Number(item.hours || 0), 0);

    return (
      <TableContainer
        component={Paper}
        variant='outlined'
        sx={{ borderRadius: 2, overflowX: 'auto' }}
      >
        <Table size='small' sx={{ minWidth: 750 }}>
          <TableHead>
            <TableRow sx={{ bgcolor: isDark ? 'action.hover' : 'grey.50' }}>
              <TableCell>{t.adjustmentsTab.columns.employee}</TableCell>
              <TableCell>{t.adjustmentsTab.columns.type}</TableCell>
              <TableCell>{t.common.date}</TableCell>
              <TableCell align='right'>{t.adjustmentsTab.columns.hours}</TableCell>
              <TableCell>{t.common.remarks}</TableCell>
              <TableCell align='center'>{t.adjustmentsTab.columns.actions}</TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {items.map((item) => {
              const employee = item.employee;

              return (
                <TableRow key={item.id} hover>
                  <TableCell>
                    <Typography variant='body2' noWrap>
                      {employee?.employee_number || t.common.notAvailable} —{' '}
                      {employee?.first_name || ''} {employee?.last_name || ''}
                    </Typography>
                  </TableCell>
                  <TableCell>
                    <Chip
                      label={
                        item.overtime_type
                          ? `${item.overtime_type.name} (${Number(item.overtime_type.multiplier).toFixed(2)}x)`
                          : t.common.notAvailable
                      }
                      size='small'
                      color='info'
                      variant='outlined'
                    />
                  </TableCell>
                  <TableCell>
                    <Typography variant='body2' noWrap>
                      {dayjs(item.date).format('DD MMM YYYY')}
                    </Typography>
                  </TableCell>
                  <TableCell align='right'>
                    <Typography variant='body2' fontWeight='medium'>
                      {item.hours}
                    </Typography>
                  </TableCell>
                  <TableCell>
                    <Typography variant='body2' color='text.secondary'>
                      {item.remarks || '-'}
                    </Typography>
                  </TableCell>
                  <TableCell align='center'>
                    <Stack direction='row' spacing={0.5} justifyContent='center'>
                      <Tooltip title={isPeriodLocked ? t.adjustmentsTab.tooltips.periodLocked : t.common.edit}>
                        <span>
                          <IconButton
                            size='small'
                            onClick={() => handleOvertimeEditClick(item)}
                            disabled={isPeriodLocked}
                            color='primary'
                          >
                            <EditOutlined fontSize='small' />
                          </IconButton>
                        </span>
                      </Tooltip>
                      <Tooltip title={isPeriodLocked ? t.adjustmentsTab.tooltips.periodLocked : t.common.delete}>
                        <span>
                          <IconButton
                            size='small'
                            onClick={() => handleDeleteClick(item.id, 'overtime')}
                            disabled={isPeriodLocked}
                            color='error'
                          >
                            <DeleteOutline fontSize='small' />
                          </IconButton>
                        </span>
                      </Tooltip>
                    </Stack>
                  </TableCell>
                </TableRow>
              );
            })}
          </TableBody>
          <TableFooter>
            <TableRow sx={{ bgcolor: isDark ? 'action.hover' : 'grey.50' }}>
              <TableCell colSpan={3}>
                <Typography variant='body2' fontWeight={700}>
                  {(items.length !== allItems.length
                    ? t.adjustmentsTab.totalOf
                    : t.adjustmentsTab.total
                  )
                    .replace('{count}', String(items.length))
                    .replace('{all}', String(allItems.length))}
                </Typography>
              </TableCell>
              <TableCell align='right'>
                <Typography variant='body2' fontWeight={700}>
                  {totalHours.toLocaleString()}
                </Typography>
              </TableCell>
              <TableCell colSpan={2} />
            </TableRow>
          </TableFooter>
        </Table>
      </TableContainer>
    );
  };

  const renderAbsenceTable = (searchQuery: string) => {
    const allItems = adjustments?.absences || [];

    if (allItems.length === 0) {
      return (
        <Alert severity='info' sx={{ borderRadius: 2 }}>
          {t.adjustmentsTab.empty.noAbsences}
        </Alert>
      );
    }

    const items = filterAbsenceEntries(allItems, searchQuery);

    if (items.length === 0) {
      return (
        <Alert severity='info' sx={{ borderRadius: 2 }}>
          {t.adjustmentsTab.empty.noAbsencesMatch.replace('{query}', searchQuery)}
        </Alert>
      );
    }

    const totalHours = items.reduce((sum, item) => sum + Number(item.hours || 0), 0);
    const totalAmount = items.reduce((sum, item) => sum + Number(item.amount || 0), 0);

    return (
      <TableContainer
        component={Paper}
        variant='outlined'
        sx={{ borderRadius: 2, overflowX: 'auto' }}
      >
        <Table size='small' sx={{ minWidth: 800 }}>
          <TableHead>
            <TableRow sx={{ bgcolor: isDark ? 'action.hover' : 'grey.50' }}>
              <TableCell>{t.adjustmentsTab.columns.employee}</TableCell>
              <TableCell>{t.common.date}</TableCell>
              <TableCell align='right'>{t.adjustmentsTab.columns.hours}</TableCell>
              <TableCell align='right'>{t.adjustmentsTab.columns.ratePerHour}</TableCell>
              <TableCell align='right'>{t.common.amount}</TableCell>
              <TableCell>{t.common.remarks}</TableCell>
              <TableCell align='center'>{t.adjustmentsTab.columns.actions}</TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {items.map((item) => {
              const employee = item.employee;

              return (
                <TableRow key={item.id} hover>
                  <TableCell>
                    <Typography variant='body2' noWrap>
                      {employee?.employee_number || t.common.notAvailable} —{' '}
                      {employee?.first_name || ''} {employee?.last_name || ''}
                    </Typography>
                  </TableCell>
                  <TableCell>
                    <Typography variant='body2' noWrap>
                      {dayjs(item.date).format('DD MMM YYYY')}
                    </Typography>
                  </TableCell>
                  <TableCell align='right'>
                    <Typography variant='body2' fontWeight='medium'>
                      {item.hours}
                    </Typography>
                  </TableCell>
                  <TableCell align='right'>
                    <Tooltip title={item.hourly_rate !== null ? t.adjustmentsTab.tooltips.overridden : t.adjustmentsTab.tooltips.derivedFromContract}>
                      <Typography variant='body2' color={item.hourly_rate !== null ? 'text.primary' : 'text.secondary'}>
                        {item.hourly_rate !== null ? Number(item.hourly_rate).toLocaleString() : '—'}
                      </Typography>
                    </Tooltip>
                  </TableCell>
                  <TableCell align='right'>
                    <Typography variant='body2' fontWeight='medium'>
                      {Number(item.amount || 0).toLocaleString()}
                    </Typography>
                  </TableCell>
                  <TableCell>
                    <Typography variant='body2' color='text.secondary'>
                      {item.remarks || '-'}
                    </Typography>
                  </TableCell>
                  <TableCell align='center'>
                    <Stack direction='row' spacing={0.5} justifyContent='center'>
                      <Tooltip title={isPeriodLocked ? t.adjustmentsTab.tooltips.periodLocked : t.common.edit}>
                        <span>
                          <IconButton
                            size='small'
                            onClick={() => handleAbsenceEditClick(item)}
                            disabled={isPeriodLocked}
                            color='primary'
                          >
                            <EditOutlined fontSize='small' />
                          </IconButton>
                        </span>
                      </Tooltip>
                      <Tooltip title={isPeriodLocked ? t.adjustmentsTab.tooltips.periodLocked : t.common.delete}>
                        <span>
                          <IconButton
                            size='small'
                            onClick={() => handleDeleteClick(item.id, 'absence')}
                            disabled={isPeriodLocked}
                            color='error'
                          >
                            <DeleteOutline fontSize='small' />
                          </IconButton>
                        </span>
                      </Tooltip>
                    </Stack>
                  </TableCell>
                </TableRow>
              );
            })}
          </TableBody>
          <TableFooter>
            <TableRow sx={{ bgcolor: isDark ? 'action.hover' : 'grey.50' }}>
              <TableCell>
                <Typography variant='body2' fontWeight={700}>
                  {(items.length !== allItems.length
                    ? t.adjustmentsTab.totalOf
                    : t.adjustmentsTab.total
                  )
                    .replace('{count}', String(items.length))
                    .replace('{all}', String(allItems.length))}
                </Typography>
              </TableCell>
              <TableCell />
              <TableCell align='right'>
                <Typography variant='body2' fontWeight={700}>
                  {totalHours.toLocaleString()}
                </Typography>
              </TableCell>
              <TableCell />
              <TableCell align='right'>
                <Typography variant='body2' fontWeight={700}>
                  {totalAmount.toLocaleString()}
                </Typography>
              </TableCell>
              <TableCell colSpan={2} />
            </TableRow>
          </TableFooter>
        </Table>
      </TableContainer>
    );
  };

  const renderLeaveEncashmentTable = (searchQuery: string) => {
    const allItems = adjustments?.leaveEncashments || [];

    if (allItems.length === 0) {
      return (
        <Alert severity='info' sx={{ borderRadius: 2 }}>
          {t.adjustmentsTab.empty.noLeaveEncashments}
        </Alert>
      );
    }

    const items = filterLeaveEncashmentEntries(allItems, searchQuery);

    if (items.length === 0) {
      return (
        <Alert severity='info' sx={{ borderRadius: 2 }}>
          {t.adjustmentsTab.empty.noLeaveEncashmentsMatch.replace('{query}', searchQuery)}
        </Alert>
      );
    }

    const totalDays = items.reduce(
      (sum, item) => sum + Number(item.days_bought || 0),
      0
    );
    const totalAmount = items.reduce(
      (sum, item) => sum + Number(item.amount || 0),
      0
    );

    return (
      <TableContainer
        component={Paper}
        variant='outlined'
        sx={{ borderRadius: 2, overflowX: 'auto' }}
      >
        <Table size='small' sx={{ minWidth: 750 }}>
          <TableHead>
            <TableRow sx={{ bgcolor: isDark ? 'action.hover' : 'grey.50' }}>
              <TableCell>{t.adjustmentsTab.columns.employee}</TableCell>
              <TableCell>{t.adjustmentsTab.columns.leaveType}</TableCell>
              <TableCell align='right'>{t.adjustmentsTab.columns.daysBought}</TableCell>
              <TableCell align='right'>{t.common.amount}</TableCell>
              <TableCell>{t.common.remarks}</TableCell>
              <TableCell align='center'>{t.adjustmentsTab.columns.actions}</TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {items.map((item) => {
              const employee = item.employee;

              return (
                <TableRow key={item.id} hover>
                  <TableCell>
                    <Typography variant='body2' noWrap>
                      {employee?.employee_number || t.common.notAvailable} —{' '}
                      {employee?.first_name || ''} {employee?.last_name || ''}
                    </Typography>
                  </TableCell>
                  <TableCell>
                    <Chip
                      label={item.leave_type?.name || t.common.notAvailable}
                      size='small'
                      color='success'
                      variant='outlined'
                    />
                  </TableCell>
                  <TableCell align='right'>
                    <Typography variant='body2' fontWeight='medium'>
                      {item.days_bought}
                    </Typography>
                  </TableCell>
                  <TableCell align='right'>
                    <Typography variant='body2' fontWeight='medium'>
                      {item.amount.toLocaleString()}
                    </Typography>
                  </TableCell>
                  <TableCell>
                    <Typography variant='body2' color='text.secondary'>
                      {item.remarks || '-'}
                    </Typography>
                  </TableCell>
                  <TableCell align='center'>
                    <Tooltip
                      title={
                        isPeriodLocked
                          ? t.adjustmentsTab.tooltips.periodLocked
                          : t.adjustmentsTab.tooltips.deleteRestores
                      }
                    >
                      <span>
                        <IconButton
                          size='small'
                          onClick={() =>
                            handleDeleteClick(item.id, 'leaveEncashment')
                          }
                          disabled={isPeriodLocked}
                          color='error'
                        >
                          <DeleteOutline fontSize='small' />
                        </IconButton>
                      </span>
                    </Tooltip>
                  </TableCell>
                </TableRow>
              );
            })}
          </TableBody>
          <TableFooter>
            <TableRow sx={{ bgcolor: isDark ? 'action.hover' : 'grey.50' }}>
              <TableCell colSpan={2}>
                <Typography variant='body2' fontWeight={700}>
                  {(items.length !== allItems.length
                    ? t.adjustmentsTab.totalOf
                    : t.adjustmentsTab.total
                  )
                    .replace('{count}', String(items.length))
                    .replace('{all}', String(allItems.length))}
                </Typography>
              </TableCell>
              <TableCell align='right'>
                <Typography variant='body2' fontWeight={700}>
                  {totalDays.toLocaleString()}
                </Typography>
              </TableCell>
              <TableCell align='right'>
                <Typography variant='body2' fontWeight={700}>
                  {totalAmount.toLocaleString()}
                </Typography>
              </TableCell>
              <TableCell colSpan={2} />
            </TableRow>
          </TableFooter>
        </Table>
      </TableContainer>
    );
  };

  return (
    <Box>
      {isPeriodLocked && (
        <Alert severity='warning' sx={{ borderRadius: 2, mb: 2 }}>
          <Typography variant='body2' fontWeight={600} gutterBottom>
            {t.adjustmentsTab.locked.title.replace('{status}', String(lockedStatus))}
          </Typography>
          <Typography variant='body2' color='text.secondary'>
            {t.adjustmentsTab.locked.description}
          </Typography>
        </Alert>
      )}
      <Box
        sx={{
          display: 'flex',
          flexDirection: { xs: 'column', md: 'row' },
          alignItems: { xs: 'stretch', md: 'center' },
          gap: { xs: 1, md: 2 },
          borderBottom: 1,
          borderColor: 'divider',
          pb: { xs: 1, md: 0 },
        }}
      >
        <Tabs
          value={tabValue}
          onChange={handleTabChange}
          variant='scrollable'
          scrollButtons='auto'
          allowScrollButtonsMobile
          sx={{
            flex: 1,
            minWidth: 0,
            '& .MuiTab-root': {
              textTransform: 'none',
              fontWeight: 500,
              py: { xs: 1, md: 2 },
              minHeight: { xs: 40, md: 48 },
              minWidth: 'auto',
              px: { xs: 1.25, md: 2 },
              fontSize: { xs: '0.8125rem', md: '0.875rem' },
              '&.Mui-selected': {
                color: theme.palette.primary.main,
              },
            },
            '& .MuiTabs-indicator': {
              height: 3,
              borderRadius: '3px 3px 0 0',
            },
          }}
        >
          <Tab
            icon={<AddCircleOutline />}
            label={t.adjustmentsTab.tabs.allowances}
            iconPosition='start'
          />
          <Tab
            icon={<RemoveCircleOutline />}
            label={t.adjustmentsTab.tabs.deductions}
            iconPosition='start'
          />
          <Tab
            icon={<AccessTimeOutlined />}
            label={t.adjustmentsTab.tabs.overtime}
            iconPosition='start'
          />
          <Tab
            icon={<EventBusyOutlined />}
            label={t.adjustmentsTab.tabs.absent}
            iconPosition='start'
          />
          <Tab
            icon={<EventAvailableOutlined />}
            label={t.adjustmentsTab.tabs.leaveEncashment}
            iconPosition='start'
          />
        </Tabs>
        {tabValue === 2 ? (
          <Tooltip
            title={
              isPeriodLocked
                ? t.adjustmentsTab.locked.overtime.replace('{status}', String(lockedStatus))
                : ''
            }
          >
            <span>
              <Button
                variant='contained'
                startIcon={<AccessTimeOutlined />}
                onClick={() => setOvertimeBatchDialogOpen(true)}
                disabled={isPeriodLocked}
                sx={{
                  borderRadius: 2,
                  textTransform: 'none',
                  fontWeight: 600,
                  width: { xs: '100%', md: 'auto' },
                }}
              >
                {t.adjustmentsTab.buttons.logOvertime}
              </Button>
            </span>
          </Tooltip>
        ) : tabValue === 3 ? (
          <>
          <Tooltip
            title={
              isPeriodLocked
                ? t.adjustmentsTab.locked.absence.replace('{status}', String(lockedStatus))
                : ''
            }
          >
            <span>
              <Button
                variant='contained'
                startIcon={<EventBusyOutlined />}
                onClick={() => setAbsenceBatchDialogOpen(true)}
                disabled={isPeriodLocked}
                sx={{
                  borderRadius: 2,
                  textTransform: 'none',
                  fontWeight: 600,
                  width: { xs: '100%', md: 'auto' },
                }}
              >
                {t.adjustmentsTab.buttons.logAbsence}
              </Button>
            </span>
          </Tooltip>
          <Tooltip
            title={
              isPeriodLocked
                ? t.adjustmentsTab.locked.absence.replace('{status}', String(lockedStatus))
                : ''
            }
          >
            <span>
              <Button
                variant='outlined'
                startIcon={<EventBusyOutlined />}
                onClick={() => setAbsenceRangeDialogOpen(true)}
                disabled={isPeriodLocked}
                sx={{
                  borderRadius: 2,
                  textTransform: 'none',
                  fontWeight: 600,
                  width: { xs: '100%', md: 'auto' },
                }}
              >
                Log by Date Range
              </Button>
            </span>
          </Tooltip>
          </>
        ) : tabValue === 4 ? (
          <Tooltip
            title={
              isPeriodLocked
                ? t.adjustmentsTab.locked.leaveEncashment.replace('{status}', String(lockedStatus))
                : ''
            }
          >
            <span>
              <Button
                variant='contained'
                startIcon={<EventAvailableOutlined />}
                onClick={() => setLeaveEncashmentDialogOpen(true)}
                disabled={isPeriodLocked}
                sx={{
                  borderRadius: 2,
                  textTransform: 'none',
                  fontWeight: 600,
                  width: { xs: '100%', md: 'auto' },
                }}
              >
                {t.adjustmentsTab.buttons.buyLeave}
              </Button>
            </span>
          </Tooltip>
        ) : (
          <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1}>
            <Tooltip
              title={
                isPeriodLocked
                  ? t.adjustmentsTab.locked.adjustments.replace('{status}', String(lockedStatus))
                  : ''
              }
            >
              <span>
                <Button
                  variant='outlined'
                  startIcon={<AddCircleOutline />}
                  onClick={() =>
                    setAddAdjustmentBatchKind(tabValue === 0 ? 'allowance' : 'deduction')
                  }
                  disabled={isPeriodLocked}
                  sx={{
                    borderRadius: 2,
                    textTransform: 'none',
                    fontWeight: 600,
                    width: { xs: '100%', sm: 'auto' },
                  }}
                >
                  {tabValue === 0
                    ? t.adjustmentsTab.buttons.addAllowance
                    : t.adjustmentsTab.buttons.addDeduction}
                </Button>
              </span>
            </Tooltip>
            <Tooltip
              title={
                isPeriodLocked
                  ? t.adjustmentsTab.locked.adjustments.replace('{status}', String(lockedStatus))
                  : ''
              }
            >
              <span>
                <Button
                  variant='contained'
                  startIcon={<UploadOutlined />}
                  onClick={() => setUploadDialogOpen(true)}
                  disabled={isPeriodLocked}
                  sx={{
                    borderRadius: 2,
                    textTransform: 'none',
                    fontWeight: 600,
                    width: { xs: '100%', sm: 'auto' },
                  }}
                >
                  {t.adjustmentsTab.buttons.uploadAdjustments}
                </Button>
              </span>
            </Tooltip>
          </Stack>
        )}
      </Box>

      <TabPanel value={tabValue} index={0}>
        <Stack spacing={3}>
          <Alert
            severity='info'
            icon={<DescriptionOutlined />}
            sx={{
              borderRadius: 2,
              '& .MuiAlert-icon': {
                alignItems: 'center',
              },
              bgcolor: isDark ? alpha(theme.palette.info.main, 0.1) : undefined,
            }}
          >
            <Typography variant='body2' fontWeight={600} gutterBottom>
              {t.adjustmentsTab.panels.allowancesTitle
                .replace('{month}', String(monthName))
                .replace('{year}', String(year))}
            </Typography>
            <Typography variant='body2' color='text.secondary'>
              {t.adjustmentsTab.panels.adHocDescription}
            </Typography>
          </Alert>

          <TextField
            size='small'
            placeholder={t.adjustmentsTab.search.typeRemarks}
            value={allowanceSearch}
            onChange={(e) => setAllowanceSearch(e.target.value)}
            InputProps={{
              startAdornment: (
                <InputAdornment position='start'>
                  <SearchOutlined fontSize='small' />
                </InputAdornment>
              ),
              endAdornment: allowanceSearch && (
                <InputAdornment position='end'>
                  <IconButton
                    size='small'
                    onClick={() => setAllowanceSearch('')}
                  >
                    <ClearOutlined fontSize='small' />
                  </IconButton>
                </InputAdornment>
              ),
            }}
          />

          {isLoadingAdjustments ? (
            <Box display='flex' justifyContent='center' py={4}>
              <CircularProgress size={30} />
            </Box>
          ) : (
            renderAdjustmentsTable('allowance', allowanceSearch)
          )}
        </Stack>
      </TabPanel>

      <TabPanel value={tabValue} index={1}>
        <Stack spacing={3}>
          <Alert
            severity='info'
            icon={<DescriptionOutlined />}
            sx={{
              borderRadius: 2,
              '& .MuiAlert-icon': {
                alignItems: 'center',
              },
              bgcolor: isDark ? alpha(theme.palette.info.main, 0.1) : undefined,
            }}
          >
            <Typography variant='body2' fontWeight={600} gutterBottom>
              {t.adjustmentsTab.panels.deductionsTitle
                .replace('{month}', String(monthName))
                .replace('{year}', String(year))}
            </Typography>
            <Typography variant='body2' color='text.secondary'>
              {t.adjustmentsTab.panels.adHocDescription}
            </Typography>
          </Alert>

          <TextField
            size='small'
            placeholder={t.adjustmentsTab.search.typeRemarks}
            value={deductionSearch}
            onChange={(e) => setDeductionSearch(e.target.value)}
            InputProps={{
              startAdornment: (
                <InputAdornment position='start'>
                  <SearchOutlined fontSize='small' />
                </InputAdornment>
              ),
              endAdornment: deductionSearch && (
                <InputAdornment position='end'>
                  <IconButton
                    size='small'
                    onClick={() => setDeductionSearch('')}
                  >
                    <ClearOutlined fontSize='small' />
                  </IconButton>
                </InputAdornment>
              ),
            }}
          />

          {isLoadingAdjustments ? (
            <Box display='flex' justifyContent='center' py={4}>
              <CircularProgress size={30} />
            </Box>
          ) : (
            renderAdjustmentsTable('deduction', deductionSearch)
          )}
        </Stack>
      </TabPanel>

      <TabPanel value={tabValue} index={2}>
        <Stack spacing={3}>
          <Alert
            severity='info'
            icon={<DescriptionOutlined />}
            sx={{
              borderRadius: 2,
              '& .MuiAlert-icon': {
                alignItems: 'center',
              },
              bgcolor: isDark ? alpha(theme.palette.info.main, 0.1) : undefined,
            }}
          >
            <Typography variant='body2' fontWeight={600} gutterBottom>
              {t.adjustmentsTab.panels.overtimeTitle
                .replace('{month}', String(monthName))
                .replace('{year}', String(year))}
            </Typography>
            <Typography variant='body2' color='text.secondary'>
              {t.adjustmentsTab.panels.overtimeDescription}
            </Typography>
          </Alert>

          <TextField
            size='small'
            placeholder={t.adjustmentsTab.search.typeRemarks}
            value={overtimeSearch}
            onChange={(e) => setOvertimeSearch(e.target.value)}
            InputProps={{
              startAdornment: (
                <InputAdornment position='start'>
                  <SearchOutlined fontSize='small' />
                </InputAdornment>
              ),
              endAdornment: overtimeSearch && (
                <InputAdornment position='end'>
                  <IconButton size='small' onClick={() => setOvertimeSearch('')}>
                    <ClearOutlined fontSize='small' />
                  </IconButton>
                </InputAdornment>
              ),
            }}
          />

          {isLoadingAdjustments ? (
            <Box display='flex' justifyContent='center' py={4}>
              <CircularProgress size={30} />
            </Box>
          ) : (
            renderOvertimeTable(overtimeSearch)
          )}
        </Stack>
      </TabPanel>

      <TabPanel value={tabValue} index={3}>
        <Stack spacing={3}>
          <Alert
            severity='info'
            icon={<DescriptionOutlined />}
            sx={{
              borderRadius: 2,
              '& .MuiAlert-icon': {
                alignItems: 'center',
              },
              bgcolor: isDark ? alpha(theme.palette.info.main, 0.1) : undefined,
            }}
          >
            <Typography variant='body2' fontWeight={600} gutterBottom>
              {t.adjustmentsTab.panels.absencesTitle
                .replace('{month}', String(monthName))
                .replace('{year}', String(year))}
            </Typography>
            <Typography variant='body2' color='text.secondary'>
              {t.adjustmentsTab.panels.absencesDescription}
            </Typography>
          </Alert>

          <TextField
            size='small'
            placeholder={t.adjustmentsTab.search.nameRemarks}
            value={absenceSearch}
            onChange={(e) => setAbsenceSearch(e.target.value)}
            InputProps={{
              startAdornment: (
                <InputAdornment position='start'>
                  <SearchOutlined fontSize='small' />
                </InputAdornment>
              ),
              endAdornment: absenceSearch && (
                <InputAdornment position='end'>
                  <IconButton size='small' onClick={() => setAbsenceSearch('')}>
                    <ClearOutlined fontSize='small' />
                  </IconButton>
                </InputAdornment>
              ),
            }}
          />

          {isLoadingAdjustments ? (
            <Box display='flex' justifyContent='center' py={4}>
              <CircularProgress size={30} />
            </Box>
          ) : (
            renderAbsenceTable(absenceSearch)
          )}
        </Stack>
      </TabPanel>

      <TabPanel value={tabValue} index={4}>
        <Stack spacing={3}>
          <Alert
            severity='info'
            icon={<DescriptionOutlined />}
            sx={{
              borderRadius: 2,
              '& .MuiAlert-icon': {
                alignItems: 'center',
              },
              bgcolor: isDark ? alpha(theme.palette.info.main, 0.1) : undefined,
            }}
          >
            <Typography variant='body2' fontWeight={600} gutterBottom>
              {t.adjustmentsTab.panels.leaveEncashmentTitle
                .replace('{month}', String(monthName))
                .replace('{year}', String(year))}
            </Typography>
            <Typography variant='body2' color='text.secondary'>
              {t.adjustmentsTab.panels.leaveEncashmentDescription}
            </Typography>
          </Alert>

          <TextField
            size='small'
            placeholder={t.adjustmentsTab.search.leaveType}
            value={leaveEncashmentSearch}
            onChange={(e) => setLeaveEncashmentSearch(e.target.value)}
            InputProps={{
              startAdornment: (
                <InputAdornment position='start'>
                  <SearchOutlined fontSize='small' />
                </InputAdornment>
              ),
              endAdornment: leaveEncashmentSearch && (
                <InputAdornment position='end'>
                  <IconButton
                    size='small'
                    onClick={() => setLeaveEncashmentSearch('')}
                  >
                    <ClearOutlined fontSize='small' />
                  </IconButton>
                </InputAdornment>
              ),
            }}
          />

          {isLoadingAdjustments ? (
            <Box display='flex' justifyContent='center' py={4}>
              <CircularProgress size={30} />
            </Box>
          ) : (
            renderLeaveEncashmentTable(leaveEncashmentSearch)
          )}
        </Stack>
      </TabPanel>

      {/* Upload Adjustments Dialog */}
      <Dialog
        open={uploadDialogOpen}
        onClose={handleCloseUploadDialog}
        maxWidth='sm'
        fullWidth
        fullScreen={belowLargeScreen}
        scroll={belowLargeScreen ? 'body' : 'paper'}
      >
        <MuiDialogTitle>{t.adjustmentsTab.upload.title}</MuiDialogTitle>
        <MuiDialogContent>
        {(isDownloading || isImporting) && (
          <LinearProgress sx={{ mb: 2, borderRadius: 1 }} />
        )}
        <Stack spacing={3} sx={{ pt: 1 }}>
          <Alert
            severity='info'
            sx={{
              borderRadius: 2,
              '& .MuiAlert-icon': {
                alignItems: 'center',
              },
              bgcolor: isDark ? alpha(theme.palette.info.main, 0.1) : undefined,
            }}
          >
            <Typography variant='body2' fontWeight={600} gutterBottom>
              {t.adjustmentsTab.upload.instructionsTitle}
            </Typography>
            <Typography variant='body2' color='text.secondary'>
              {t.adjustmentsTab.upload.instructions}
            </Typography>
          </Alert>

          <Paper
            variant='outlined'
            sx={{
              p: 4,
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              gap: 2,
              bgcolor: isDark
                ? alpha(theme.palette.background.paper, 0.6)
                : 'background.default',
              borderRadius: 2,
              border: `2px dashed ${file ? theme.palette.success.main : isDark ? alpha(theme.palette.divider, 0.3) : theme.palette.divider}`,
              transition: 'all 0.3s ease',
              '&:hover': {
                borderColor: file
                  ? theme.palette.success.main
                  : theme.palette.primary.main,
                bgcolor: isDark
                  ? alpha(theme.palette.primary.main, 0.05)
                  : alpha(theme.palette.primary.main, 0.02),
              },
            }}
          >
            <Box
              sx={{
                width: 64,
                height: 64,
                borderRadius: '50%',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                bgcolor: file
                  ? isDark
                    ? alpha(theme.palette.success.main, 0.15)
                    : alpha(theme.palette.success.main, 0.08)
                  : isDark
                    ? alpha(theme.palette.text.secondary, 0.05)
                    : alpha(theme.palette.text.secondary, 0.04),
                transition: 'all 0.3s ease',
              }}
            >
              <InsertDriveFileOutlined
                sx={{
                  fontSize: 32,
                  color: file ? theme.palette.success.main : 'text.secondary',
                  opacity: file ? 1 : 0.5,
                }}
              />
            </Box>

            {file ? (
              <>
                <Typography variant='h6' fontWeight={600} color='success.main'>
                  {file.name}
                </Typography>
                <Typography variant='body2' color='text.secondary'>
                  {t.adjustmentsTab.upload.readyToUpload.replace(
                    '{size}',
                    (file.size / 1024).toFixed(1)
                  )}
                </Typography>
                <Button
                  variant='outlined'
                  color='error'
                  size='small'
                  onClick={() => setFile(null)}
                  sx={{ borderRadius: 2, textTransform: 'none' }}
                >
                  {t.adjustmentsTab.upload.removeFile}
                </Button>
              </>
            ) : (
              <>
                <Typography variant='body2' color='text.secondary'>
                  {t.adjustmentsTab.upload.noFile}
                </Typography>
                <Button
                  variant='outlined'
                  component='label'
                  startIcon={<UploadOutlined />}
                  sx={{
                    minWidth: 200,
                    borderRadius: 2,
                    textTransform: 'none',
                    fontWeight: 500,
                  }}
                >
                  {t.adjustmentsTab.upload.selectFile}
                  <input
                    hidden
                    type='file'
                    accept='.xlsx,.xls'
                    onChange={handleFileChange}
                  />
                </Button>
              </>
            )}
          </Paper>

          <Stack direction='row' spacing={2} justifyContent='flex-end'>
            {!file && (
              <Button
                variant='contained'
                startIcon={<DownloadOutlined />}
                onClick={() => downloadTemplate()}
                disabled={isDownloading}
                size='large'
                sx={{
                  minWidth: 200,
                  borderRadius: 2,
                  textTransform: 'none',
                  fontWeight: 600,
                }}
              >
                {isDownloading
                  ? t.adjustmentsTab.upload.downloading
                  : t.adjustmentsTab.upload.downloadTemplate}
              </Button>
            )}
            {file && (
              <Button
                variant='contained'
                color='success'
                startIcon={<UploadOutlined />}
                onClick={() => importAdjustments(file)}
                disabled={isImporting}
                size='large'
                sx={{
                  minWidth: 200,
                  borderRadius: 2,
                  textTransform: 'none',
                  fontWeight: 600,
                }}
              >
                {isImporting
                  ? t.adjustmentsTab.upload.uploading
                  : t.adjustmentsTab.upload.uploadImport}
              </Button>
            )}
          </Stack>

          {importResult && (
            <Paper
              variant='outlined'
              sx={{
                p: 3,
                borderRadius: 2,
                mt: 2,
              }}
            >
              <Stack spacing={3}>
                <Alert
                  severity={
                    (importResult.errors || []).length > 0
                      ? 'warning'
                      : 'success'
                  }
                  icon={
                    importResult.errors?.length > 0 ? (
                      <ErrorOutline />
                    ) : (
                      <CheckCircleOutline />
                    )
                  }
                  sx={{
                    borderRadius: 2,
                    '& .MuiAlert-icon': {
                      alignItems: 'center',
                    },
                    bgcolor: isDark ? 'background.paper' : 'background.default',
                  }}
                >
                  <Typography
                    variant='body2'
                    color={isDark ? theme.palette.text.primary : 'primary'}
                    gutterBottom
                  >
                    {t.adjustmentsTab.upload.importSummary}
                  </Typography>
                  <Box
                    sx={{ display: 'flex', gap: 4, mt: 1, flexWrap: 'wrap' }}
                  >
                    <Box>
                      <Typography
                        variant='caption'
                        color='text.secondary'
                        display='block'
                      >
                        {t.adjustmentsTab.upload.imported}
                      </Typography>
                      <Typography
                        variant='h6'
                        color='success.main'
                        fontWeight={700}
                      >
                        {importResult.imported ?? 0}
                      </Typography>
                    </Box>
                    <Box>
                      <Typography
                        variant='caption'
                        color='text.secondary'
                        display='block'
                      >
                        {t.adjustmentsTab.upload.skipped}
                      </Typography>
                      <Typography
                        variant='h6'
                        color='warning.main'
                        fontWeight={700}
                      >
                        {importResult.skipped ?? 0}
                      </Typography>
                    </Box>
                    <Box>
                      <Typography
                        variant='caption'
                        color='text.secondary'
                        display='block'
                      >
                        {t.adjustmentsTab.upload.errors}
                      </Typography>
                      <Typography
                        variant='h6'
                        color='error.main'
                        fontWeight={700}
                      >
                        {importResult.errors?.length ?? 0}
                      </Typography>
                    </Box>
                  </Box>
                  {importResult.message && (
                    <Typography
                      variant='body2'
                      color='text.secondary'
                      sx={{ mt: 1 }}
                    >
                      {importResult.message}
                    </Typography>
                  )}
                </Alert>

                {importResult.errors && importResult.errors.length > 0 && (
                  <Box>
                    <Typography
                      variant='subtitle2'
                      gutterBottom
                      fontWeight={600}
                      color='text.secondary'
                      sx={{ display: 'flex', alignItems: 'center', gap: 1 }}
                    >
                      <ErrorOutline fontSize='small' color='warning' />
                      {t.adjustmentsTab.upload.skippedRows.replace(
                        '{count}',
                        String(importResult.errors.length)
                      )}
                    </Typography>

                    <Box
                      sx={{
                        bgcolor: isDark
                          ? alpha(theme.palette.warning.main, 0.06)
                          : alpha(theme.palette.warning.main, 0.03),
                        borderRadius: 1,
                        border: 1,
                        borderColor: isDark
                          ? alpha(theme.palette.warning.main, 0.15)
                          : alpha(theme.palette.warning.main, 0.1),
                        overflow: 'hidden',
                        maxHeight: 320,
                        overflowY: 'auto',
                        '&::-webkit-scrollbar': {
                          width: 6,
                        },
                        '&::-webkit-scrollbar-track': {
                          background: isDark
                            ? alpha(theme.palette.common.white, 0.05)
                            : alpha(theme.palette.common.black, 0.05),
                        },
                        '&::-webkit-scrollbar-thumb': {
                          background: isDark
                            ? alpha(theme.palette.common.white, 0.15)
                            : alpha(theme.palette.common.black, 0.15),
                          borderRadius: 3,
                        },
                      }}
                    >
                      <Box
                        sx={{
                          display: 'grid',
                          gridTemplateColumns: '80px 1fr',
                          bgcolor: isDark
                            ? alpha(theme.palette.warning.main, 0.12)
                            : alpha(theme.palette.warning.main, 0.06),
                          borderBottom: 1,
                          borderColor: isDark
                            ? alpha(theme.palette.divider, 0.3)
                            : theme.palette.divider,
                          p: 1.5,
                          gap: 1,
                          position: 'sticky',
                          top: 0,
                          zIndex: 1,
                          backdropFilter: isDark ? 'blur(4px)' : 'none',
                        }}
                      >
                        <Typography
                          variant='caption'
                          fontWeight={700}
                          color={isDark ? 'text.primary' : 'text.secondary'}
                          sx={{ letterSpacing: 0.5 }}
                        >
                          {t.adjustmentsTab.upload.rowNo}
                        </Typography>
                        <Typography
                          variant='caption'
                          fontWeight={700}
                          color={isDark ? 'text.primary' : 'text.secondary'}
                          sx={{ letterSpacing: 0.5 }}
                        >
                          {t.adjustmentsTab.upload.errorDescription}
                        </Typography>
                      </Box>

                      {importResult.errors.map((item: any, index: number) => (
                        <Box
                          key={`${item.row}-${index}`}
                          sx={{
                            display: 'grid',
                            gridTemplateColumns: '80px 1fr',
                            gap: 1,
                            p: 1.5,
                          }}
                        >
                          <Box
                            sx={{ display: 'flex', alignItems: 'flex-start' }}
                          >
                            <Typography variant='body2' color='warning.main'>
                              {item.row}.
                            </Typography>
                          </Box>
                          <Box>
                            <Typography
                              variant='body2'
                              color={isDark ? 'text.primary' : 'text.primary'}
                            >
                              {item.error || item.message}
                            </Typography>
                          </Box>
                        </Box>
                      ))}
                    </Box>
                  </Box>
                )}

                {(!importResult.errors || importResult.errors.length === 0) &&
                  importResult.imported > 0 && (
                    <Alert
                      severity='success'
                      sx={{
                        borderRadius: 2,
                        bgcolor: isDark
                          ? alpha(theme.palette.success.main, 0.1)
                          : undefined,
                      }}
                    >
                      <Typography variant='body2'>
                        ✅{' '}
                        {t.adjustmentsTab.upload.allImported.replace(
                          '{count}',
                          String(importResult.imported)
                        )}
                      </Typography>
                    </Alert>
                  )}
              </Stack>
            </Paper>
          )}
        </Stack>
        </MuiDialogContent>
        <MuiDialogActions>
          <Button onClick={handleCloseUploadDialog}>{t.common.close}</Button>
        </MuiDialogActions>
      </Dialog>
      {/* Edit Dialog */}
      <Dialog
        open={!!editingAllowance || !!editingDeduction}
        onClose={() => {
          setEditingAllowance(null);
          setEditingDeduction(null);
        }}
        maxWidth='sm'
        fullWidth
        fullScreen={belowLargeScreen}
        scroll={belowLargeScreen ? 'body' : 'paper'}
      >
        <MuiDialogTitle>
          {editingAllowance
            ? t.adjustmentsTab.edit.editAllowance
            : t.adjustmentsTab.edit.editDeduction}
        </MuiDialogTitle>
        <MuiDialogContent>
          <Box sx={{ pt: 2 }}>
            <TextField
              label={t.common.amount}
              fullWidth
              value={editAmount}
              onChange={(e) => setEditAmount(sanitizedNumber(e.target.value) || 0)}
              sx={{ mb: 2 }}
              required
              InputProps={{ inputComponent: CommaSeparatedField as any }}
            />
            <TextField
              label={t.common.remarks}
              fullWidth
              multiline
              rows={3}
              value={editRemarks}
              onChange={(e) => setEditRemarks(e.target.value)}
              placeholder={t.adjustmentsTab.edit.remarksPlaceholder}
            />
          </Box>
        </MuiDialogContent>
        <MuiDialogActions>
          <Button
            onClick={() => {
              setEditingAllowance(null);
              setEditingDeduction(null);
            }}
          >
            {t.common.cancel}
          </Button>
          <Button
            onClick={handleEditSave}
            variant='contained'
            disabled={
              editAmount <= 0 ||
              editAllowanceMutation.isPending ||
              editDeductionMutation.isPending
            }
          >
            {t.common.save}
          </Button>
        </MuiDialogActions>
      </Dialog>
      {/* Delete Confirmation Dialog */}
      <Dialog
        open={deleteDialogOpen}
        onClose={() => setDeleteDialogOpen(false)}
      >
        <MuiDialogTitle>{t.adjustmentsTab.delete.title}</MuiDialogTitle>
        <MuiDialogContent>
          <Typography>
            {deletingType
              ? t.adjustmentsTab.delete.message[deletingType]
              : ''}
          </Typography>
        </MuiDialogContent>
        <MuiDialogActions>
          <Button onClick={() => setDeleteDialogOpen(false)}>{t.common.cancel}</Button>
          <Button
            onClick={handleDeleteConfirm}
            color='error'
            variant='contained'
            disabled={
              deleteAllowanceMutation.isPending ||
              deleteDeductionMutation.isPending ||
              deleteOvertimeMutation.isPending ||
              deleteAbsenceMutation.isPending ||
              deleteLeaveEncashmentMutation.isPending
            }
          >
            {t.common.delete}
          </Button>
        </MuiDialogActions>
      </Dialog>

      {/* Edit Overtime Dialog — adding is done via the multi-row
          LogOvertimeBatchDialog below; this is edit-only. */}
      <Dialog
        open={overtimeDialogOpen}
        onClose={closeOvertimeDialog}
        maxWidth='sm'
        fullWidth
        fullScreen={belowLargeScreen}
        scroll={belowLargeScreen ? 'body' : 'paper'}
      >
        <MuiDialogTitle>{t.adjustmentsTab.edit.overtimeTitle}</MuiDialogTitle>
        <MuiDialogContent>
          <Stack spacing={2} sx={{ pt: 2 }}>
            <Autocomplete
              size='small'
              options={overtimeTypes}
              isOptionEqualToValue={(option, value) => option.id === value.id}
              getOptionLabel={(option) =>
                `${option.name} (${Number(option.multiplier).toFixed(2)}x)`
              }
              value={overtimeType}
              onChange={(_event, newValue) => setOvertimeType(newValue)}
              renderInput={(params) => (
                <TextField {...params} label={t.adjustmentsTab.edit.overtimeType} />
              )}
            />
            <DatePicker
              label={t.common.date}
              value={overtimeDate ? dayjs(overtimeDate) : null}
              onChange={(newValue) =>
                setOvertimeDate(newValue ? newValue.toISOString() : '')
              }
              minDate={periodStart}
              maxDate={periodEnd}
              slotProps={{
                textField: {
                  size: 'small',
                  fullWidth: true,
                  helperText: t.adjustmentsTab.edit.mustFallWithin
                    .replace('{month}', String(monthName))
                    .replace('{year}', String(year)),
                },
              }}
            />
            <TextField
              label={t.adjustmentsTab.columns.hours}
              size='small'
              fullWidth
              type='number'
              value={overtimeHours}
              onChange={(e) =>
                setOvertimeHours(
                  e.target.value === '' ? '' : Number(e.target.value)
                )
              }
              inputProps={{ min: 0.25, step: 0.25 }}
            />
            <TextField
              label={t.common.remarks}
              size='small'
              fullWidth
              multiline
              minRows={2}
              value={overtimeRemarks}
              onChange={(e) => setOvertimeRemarks(e.target.value)}
              placeholder={t.adjustmentsTab.edit.entryRemarksPlaceholder}
            />
          </Stack>
        </MuiDialogContent>
        <MuiDialogActions>
          <Button onClick={closeOvertimeDialog}>{t.common.cancel}</Button>
          <Button
            onClick={handleOvertimeSave}
            variant='contained'
            disabled={
              !overtimeType ||
              !overtimeDate ||
              overtimeHours === '' ||
              editOvertimeMutation.isPending
            }
          >
            {t.common.save}
          </Button>
        </MuiDialogActions>
      </Dialog>

      {/* Edit Absence Dialog — adding is done via the multi-row
          LogAbsenceBatchDialog below; this is edit-only. */}
      <Dialog
        open={absenceDialogOpen}
        onClose={closeAbsenceDialog}
        maxWidth='sm'
        fullWidth
        fullScreen={belowLargeScreen}
        scroll={belowLargeScreen ? 'body' : 'paper'}
      >
        <MuiDialogTitle>{t.adjustmentsTab.edit.absenceTitle}</MuiDialogTitle>
        <MuiDialogContent>
          <Stack spacing={2} sx={{ pt: 2 }}>
            <DatePicker
              label={t.common.date}
              value={absenceDate ? dayjs(absenceDate) : null}
              onChange={(newValue) =>
                setAbsenceDate(newValue ? newValue.toISOString() : '')
              }
              minDate={periodStart}
              maxDate={periodEnd}
              slotProps={{
                textField: {
                  size: 'small',
                  fullWidth: true,
                  helperText: t.adjustmentsTab.edit.mustFallWithin
                    .replace('{month}', String(monthName))
                    .replace('{year}', String(year)),
                },
              }}
            />
            <TextField
              label={t.adjustmentsTab.columns.hours}
              size='small'
              fullWidth
              type='number'
              value={absenceHours}
              onChange={(e) =>
                setAbsenceHours(
                  e.target.value === '' ? '' : Number(e.target.value)
                )
              }
              inputProps={{ min: 0.25, step: 0.25 }}
            />
            <TextField
              label={t.adjustmentsTab.edit.ratePerHour}
              size='small'
              fullWidth
              value={absenceHourlyRate}
              onChange={(e) => {
                const sanitized = sanitizedNumber(e.target.value);
                setAbsenceHourlyRateTouched(true);
                setAbsenceHourlyRate(Number.isNaN(sanitized) ? '' : sanitized);
              }}
              InputProps={{ inputComponent: CommaSeparatedField as any }}
              helperText={
                absenceHourlyRateTouched
                  ? t.adjustmentsTab.edit.rateOverridden
                  : derivedAbsenceHourlyRate !== null
                    ? t.adjustmentsTab.edit.rateDerived
                    : t.adjustmentsTab.edit.rateCouldNotDerive
              }
            />
            <Alert severity='info' sx={{ borderRadius: 2 }}>
              {absenceComputedAmount !== null
                ? t.adjustmentsTab.edit.deductionPreview
                    .replace('{amount}', absenceComputedAmount.toLocaleString())
                    .replace('{hours}', String(Number(absenceHours)))
                    .replace('{rate}', Number(absenceHourlyRate).toLocaleString())
                : t.adjustmentsTab.edit.deductionHint}
            </Alert>
            <TextField
              label={t.common.remarks}
              size='small'
              fullWidth
              multiline
              minRows={2}
              value={absenceRemarks}
              onChange={(e) => setAbsenceRemarks(e.target.value)}
              placeholder={t.adjustmentsTab.edit.entryRemarksPlaceholder}
            />
          </Stack>
        </MuiDialogContent>
        <MuiDialogActions>
          <Button onClick={closeAbsenceDialog}>{t.common.cancel}</Button>
          <Button
            onClick={handleAbsenceSave}
            variant='contained'
            disabled={
              !absenceDate ||
              absenceHours === '' ||
              absenceHourlyRate === '' ||
              editAbsenceMutation.isPending
            }
          >
            {t.common.save}
          </Button>
        </MuiDialogActions>
      </Dialog>

      {/* Add Allowances / Deductions — multi-row batch add. */}
      <AddAdjustmentsBatchDialog
        open={!!addAdjustmentBatchKind}
        onClose={() => setAddAdjustmentBatchKind(null)}
        payrollPeriodId={payrollPeriodId}
        kind={addAdjustmentBatchKind || 'allowance'}
        onSaved={refetchAdjustments}
      />

      {/* Log Overtime Entries — multi-row batch add. */}
      <LogOvertimeBatchDialog
        open={overtimeBatchDialogOpen}
        onClose={() => setOvertimeBatchDialogOpen(false)}
        payrollPeriodId={payrollPeriodId}
        periodStart={periodStart}
        periodEnd={periodEnd}
        defaultDate={defaultOvertimeDate()}
        monthName={monthName}
        year={year}
        onSaved={refetchAdjustments}
      />

      {/* Log Absence Entries — multi-row batch add. */}
      <LogAbsenceBatchDialog
        open={absenceBatchDialogOpen}
        onClose={() => setAbsenceBatchDialogOpen(false)}
        payrollPeriodId={payrollPeriodId}
        periodStart={periodStart}
        periodEnd={periodEnd}
        defaultDate={defaultOvertimeDate()}
        monthName={monthName}
        year={year}
        onSaved={refetchAdjustments}
      />

      <LogAbsenceRangeDialog
        open={absenceRangeDialogOpen}
        onClose={() => setAbsenceRangeDialogOpen(false)}
        payrollPeriodId={payrollPeriodId}
        periodStart={periodStart}
        periodEnd={periodEnd}
        monthName={monthName}
        year={year}
        onSaved={refetchAdjustments}
      />

      {/* Buy Leave (Leave Encashment) Dialog */}
      <Dialog
        open={leaveEncashmentDialogOpen}
        onClose={closeLeaveEncashmentDialog}
        maxWidth='sm'
        fullWidth
        fullScreen={belowLargeScreen}
        scroll={belowLargeScreen ? 'body' : 'paper'}
      >
        <MuiDialogTitle>{t.adjustmentsTab.leaveDialog.title}</MuiDialogTitle>
        <MuiDialogContent>
          <Stack spacing={2} sx={{ pt: 2 }}>
            <EmployeesProvider>
              <EmployeeSelector
                value={leaveEncashmentEmployee || undefined}
                onChange={(newValue) => {
                  setLeaveEncashmentEmployee(
                    newValue && !Array.isArray(newValue) ? newValue : null
                  );
                  setLeaveEncashmentType(null);
                  setLeaveEncashmentAmountTouched(false);
                }}
              />
            </EmployeesProvider>
            <Autocomplete
              size='small'
              options={leaveTypeOptions}
              isOptionEqualToValue={(option, value) => option.id === value.id}
              getOptionLabel={(option) => option.name}
              value={leaveEncashmentType}
              onChange={(_event, newValue) => setLeaveEncashmentType(newValue)}
              renderInput={(params) => (
                <TextField {...params} label={t.adjustmentsTab.columns.leaveType} />
              )}
            />
            {leaveEncashmentEmployee && leaveEncashmentType && (
              <Alert
                severity={
                  leaveEncashmentAllocation ? 'info' : 'warning'
                }
                sx={{ borderRadius: 2 }}
              >
                {leaveEncashmentAllocation
                  ? t.adjustmentsTab.leaveDialog.remainingBalance
                      .replace('{year}', String(year))
                      .replace('{days}', String(leaveEncashmentAllocation.remaining_days))
                  : t.adjustmentsTab.leaveDialog.noAllocation.replace(
                      '{year}',
                      String(year)
                    )}
              </Alert>
            )}
            <TextField
              label={t.adjustmentsTab.columns.daysBought}
              size='small'
              fullWidth
              type='number'
              value={leaveEncashmentDaysBought}
              onChange={(e) =>
                setLeaveEncashmentDaysBought(
                  e.target.value === '' ? '' : Number(e.target.value)
                )
              }
              inputProps={{ min: 0.5, step: 0.5 }}
              error={
                !!leaveEncashmentAllocation &&
                leaveEncashmentDaysBought !== '' &&
                Number(leaveEncashmentDaysBought) >
                  leaveEncashmentAllocation.remaining_days
              }
              helperText={
                leaveEncashmentAllocation &&
                leaveEncashmentDaysBought !== '' &&
                Number(leaveEncashmentDaysBought) >
                  leaveEncashmentAllocation.remaining_days
                  ? t.adjustmentsTab.leaveDialog.exceedsBalance.replace(
                      '{days}',
                      String(leaveEncashmentAllocation.remaining_days)
                    )
                  : ' '
              }
            />
            <TextField
              label={t.common.amount}
              size='small'
              fullWidth
              value={leaveEncashmentAmount}
              onChange={(e) => {
                const sanitized = sanitizedNumber(e.target.value);
                setLeaveEncashmentAmountTouched(true);
                setLeaveEncashmentAmount(
                  Number.isNaN(sanitized) ? '' : sanitized
                );
              }}
              InputProps={{ inputComponent: CommaSeparatedField as any }}
              helperText={
                leaveEncashmentAmountTouched
                  ? t.adjustmentsTab.leaveDialog.amountManual
                  : leaveEncashmentDailyRate !== null
                    ? t.adjustmentsTab.leaveDialog.amountAuto.replace(
                        '{rate}',
                        leaveEncashmentDailyRate.toLocaleString()
                      )
                    : leaveEncashmentEmployee
                      ? t.adjustmentsTab.leaveDialog.amountCouldNotDerive
                      : t.adjustmentsTab.leaveDialog.amountDefault
              }
            />
            <TextField
              label={t.common.remarks}
              size='small'
              fullWidth
              multiline
              minRows={2}
              value={leaveEncashmentRemarks}
              onChange={(e) => setLeaveEncashmentRemarks(e.target.value)}
              placeholder={t.adjustmentsTab.edit.entryRemarksPlaceholder}
            />
          </Stack>
        </MuiDialogContent>
        <MuiDialogActions>
          <Button onClick={closeLeaveEncashmentDialog}>{t.common.cancel}</Button>
          <Button
            onClick={handleLeaveEncashmentSave}
            variant='contained'
            disabled={
              !leaveEncashmentEmployee ||
              !leaveEncashmentType ||
              leaveEncashmentDaysBought === '' ||
              leaveEncashmentAmount === '' ||
              (!!leaveEncashmentAllocation &&
                Number(leaveEncashmentDaysBought) >
                  leaveEncashmentAllocation.remaining_days) ||
              addLeaveEncashmentMutation.isPending
            }
          >
            {t.common.save}
          </Button>
        </MuiDialogActions>
      </Dialog>
    </Box>
  );
};

export default PayrollPeriodAdjustmentsTab;
