'use client';

import { useJumboAuth } from '@/app/providers/JumboAuthProvider';
import LedgerSelect from '@/components/accounts/ledgers/forms/LedgerSelect';
import { useLedgerSelect } from '@/components/accounts/ledgers/forms/LedgerSelectProvider';
import costCenterservices from '@/components/masters/costCenters/cost-center-services';
import CostCenterSelector from '@/components/masters/costCenters/CostCenterSelector';
import { CostCenter } from '@/components/masters/costCenters/CostCenterType';
import organizationServices from '@/components/organizations/organizationServices';
import UsersSelector from '@/components/sharedComponents/UsersSelector';
import { MODULES } from '@/utilities/constants/modules';
import { PERMISSIONS } from '@/utilities/constants/permissions';
import { getErrorMessage } from '@/utilities/helpers/errorHandler';
import { yupResolver } from '@hookform/resolvers/yup';
import { Div } from '@jumbo/shared';
import { LoadingButton } from '@mui/lab';
import {
  Autocomplete,
  Button,
  DialogActions,
  DialogContent,
  DialogTitle,
  FormControlLabel,
  Grid,
  LinearProgress,
  MenuItem,
  Switch,
  TextField,
} from '@mui/material';
import { DatePicker } from '@mui/x-date-pickers';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import dayjs from 'dayjs';
import { useSnackbar } from 'notistack';
import { useEffect, useMemo, useState } from 'react';
import { Controller, useForm, useFormState } from 'react-hook-form';
import * as yup from 'yup';
import { useDepartments } from '../departments/DepartmentsProvider';
import { Department } from '../departments/DepartmentsType';
import { useDesignations } from '../designations/DesignationsProvider';
import { Designation } from '../designations/DesignationsType';
import humanResourcesServices from '../humanResourcesServices';
import EmployeeSelector from './EmployeeSelector';
import { Employee } from './EmployeesType';
import { useDictionary } from '@/app/[lang]/contexts/DictionaryContext';

interface User {
  id: number;
  name: string;
  [key: string]: any;
}

interface EmployeeFormProps {
  setOpenDialog: (open: boolean) => void;
  employee?: Employee | null;
}

interface FormData extends Omit<Employee, 'id'> {
  id?: number;
  basic_salary?: number | null;
  contract_start_date?: string | null;
  contract_type?: string | null;
  reason?: string | null;
}

interface ApiResponse {
  message: string;
  validation_errors?: {
    name?: string;
    symbol?: string;
  };
}

interface OptionType {
  label: string;
  value: string;
}

// Option values; labels come from the dictionary (see getOptions below)
const getOptions = (t: any) => {
  const GENDER_OPTIONS: OptionType[] = [
    { label: t.options.gender.male, value: 'male' },
    { label: t.options.gender.female, value: 'female' },
  ];
  const EMPLOYMENT_OPTIONS: OptionType[] = [
    { label: t.employmentTypes.full_time, value: 'full_time' },
    { label: t.employmentTypes.part_time, value: 'part_time' },
    { label: t.employmentTypes.casual, value: 'casual' },
    { label: t.employmentTypes.contractual, value: 'contractual' },
    { label: t.employmentTypes.special_task, value: 'special_task' },
    { label: t.employmentTypes.permanent, value: 'permanent' },
    { label: t.employmentTypes.specific_term, value: 'specific_term' },
  ];
  const RESIDENCE_STATUS_OPTIONS: OptionType[] = [
    { label: t.residenceStatuses.resident, value: 'resident' },
    { label: t.residenceStatuses.non_resident, value: 'non_resident' },
  ];
  const CONTRACT_TYPE_OPTIONS: OptionType[] = [
    { label: t.contractTypes.permanent, value: 'permanent' },
    { label: t.contractTypes.fixed_term, value: 'fixed_term' },
    { label: t.contractTypes.probation, value: 'probation' },
    { label: t.contractTypes.specified, value: 'specified' },
  ];
  return {
    GENDER_OPTIONS,
    EMPLOYMENT_OPTIONS,
    RESIDENCE_STATUS_OPTIONS,
    CONTRACT_TYPE_OPTIONS,
  };
};

const EmployeeForm = ({
  setOpenDialog,
  employee = null,
}: EmployeeFormProps) => {
  const dictionary = useDictionary();
  const t = dictionary.humanResources.employees;
  const {
    GENDER_OPTIONS,
    EMPLOYMENT_OPTIONS,
    RESIDENCE_STATUS_OPTIONS,
    CONTRACT_TYPE_OPTIONS,
  } = useMemo(() => getOptions(t), [t]);
  const queryClient = useQueryClient();
  const { enqueueSnackbar } = useSnackbar();
  const {
    checkOrganizationPermission,
    authOrganization,
    hasOrganizationRole,
    organizationHasSubscribed,
  } = useJumboAuth();
  const organization = authOrganization?.organization;
  const { designations, isFetching: fetchingDesignations } = useDesignations();
  const designationsData = (designations || []) as Designation[];
  const { ungroupedLedgerOptions } = useLedgerSelect();
  const { departments, isFetching } = useDepartments();

  const [departmentsData, setDepartmentsData] = useState<Department[]>([]);
  const [selectedDpt, setSelectedDpt] = useState<Department | null>(null);
  const [employeeDoB, setEmployeeDoB] = useState<string>('');
  const [joinDate, setJoinDate] = useState<string>('');
  const [contractStartDate, setContractStartDate] = useState<string>('');
  const [employeeGender, setEmployeeGender] = useState<OptionType>(
    GENDER_OPTIONS[0]
  );
  const [selectedEmploymentType, setSelectedEmploymentType] =
    useState<OptionType | null>(null);
  const [defaultCostCenter, setDefaultCostCenter] = useState<CostCenter | null>(
    null
  );
  const [customeName, setCustomeName] = useState(false);
  const [defaultUser, setDefaultUser] = useState<User | null>(null);

  const { data: fetchedCostCenters, isLoading } = useQuery<CostCenter[]>({
    queryKey: ['allCostCenters'],
    queryFn: costCenterservices.getCostCenters,
    enabled: !!employee,
  });

  // New employee only — suggests the next number per the org's configured
  // format (Organization Settings), pre-filling the field below but never
  // overriding anything HR has already typed. Purely a starting point: the
  // field stays a free-text override either way.
  const { data: nextNumberData } = useQuery({
    queryKey: ['nextEmployeeNumber'],
    queryFn: humanResourcesServices.getNextEmployeeNumber,
    enabled: !employee,
    staleTime: 0,
  });

  const { data: rawUsers = [], isFetching: usersLoading } = useQuery<User[]>({
    queryKey: ['users', organization?.id],
    queryFn: () =>
      organizationServices.getOrganizationUsers({
        organizationId: organization?.id,
      }),
    enabled: !!employee?.id,
  });

  useEffect(() => {
    if (rawUsers && rawUsers.length > 0) {
      const linkedUser = rawUsers.find((user) => user.id === employee?.user_id);
      linkedUser ? setDefaultUser(linkedUser) : setDefaultUser(null);
    }
  }, [rawUsers]);

  useEffect(() => {
    if (fetchedCostCenters) {
      const costCenter = fetchedCostCenters.find(
        (center) => center.id === employee?.cost_center_id
      );
      if (costCenter) setDefaultCostCenter(costCenter);
    }
  }, [fetchedCostCenters, employee?.cost_center_id]);

  // Date helper
  const formatDateToAPI = (date: string | null | undefined): string | null => {
    if (!date) return null;
    return dayjs(date).format('YYYY-MM-DD[T]HH:mm:ss.SSSSSS[Z]');
  };

  // Normalize dates from employee data
  const getNormalizedDate = (date: string | undefined) =>
    date ? dayjs(date).format('YYYY-MM-DD') : '';

  const normalizedDateOfBirth = getNormalizedDate(employee?.date_of_birth);
  const normalizedJoinDate = getNormalizedDate(employee?.join_date);
  const normalizedContractStartDate = getNormalizedDate(
    (employee as any)?.active_contract?.start_date ||
      employee?.contract_start_date
  );

  useEffect(() => {
    if (departments?.data?.length) {
      setDepartmentsData(departments.data);
      if (employee?.department_id) {
        setSelectedDpt(
          departments.data.find(
            (d: Department) => d.id === employee.department_id
          ) ?? null
        );
      }
    }
  }, [departments, employee?.department_id]);

  useEffect(() => {
    setValue('gender', employeeGender.value);
  }, [employeeGender]);

  // Mutations
  const {
    mutate: addEmployee,
    isPending,
    error,
  } = useMutation<ApiResponse, any, FormData>({
    mutationFn: async (data) => {
      const formattedData = {
        ...data,
        date_of_birth: formatDateToAPI(data.date_of_birth),
        join_date: formatDateToAPI(data.join_date),
        contract_start_date: formatDateToAPI(data.contract_start_date),
        reason: data.reason || null,
      };
      return humanResourcesServices.addEmployee(formattedData);
    },
    onSuccess: () => {
      setOpenDialog(false);
      enqueueSnackbar(t.form.messages.added, { variant: 'success' });
      queryClient.invalidateQueries({ queryKey: ['employees'] });
    },
    onError: (err: any) => {
      enqueueSnackbar(getErrorMessage(err), {
        variant: 'error',
      });
    },
  });

  const {
    mutate: updateEmployee,
    isPending: updateIsLoading,
    error: updateError,
  } = useMutation<ApiResponse, any, FormData>({
    mutationFn: async (data) => {
      const formattedData = {
        ...data,
        id: employee?.id,
        date_of_birth: formatDateToAPI(data.date_of_birth),
        join_date: formatDateToAPI(data.join_date),
        contract_start_date: formatDateToAPI(data.contract_start_date),
        reason: data.reason || null,
      };
      return humanResourcesServices.updateEmployee(formattedData);
    },
    onSuccess: () => {
      setOpenDialog(false);
      enqueueSnackbar(t.form.messages.updated, { variant: 'success' });
      queryClient.invalidateQueries({ queryKey: ['employees'] });
    },
    onError: (err: any) => {
      enqueueSnackbar(getErrorMessage(err), {
        variant: 'error',
      });
    },
  });

  // Validation Schema
  const validationSchema = yup.object({
    employee_number: yup.string().nullable(),
    first_name: yup.string().required(t.form.errors.firstNameRequired).max(100),
    middle_name: yup.string().nullable().max(100),
    last_name: yup.string().required(t.form.errors.lastNameRequired).max(100),
    gender: yup.string().required(t.form.errors.genderRequired),
    email: yup.string().email(t.form.errors.invalidEmail).nullable(),
    phone_number: yup.string().nullable(),
    address: yup.string().nullable(),
    date_of_birth: yup.string().nullable(),
    national_id: yup.string().nullable().max(50),
    passport_number: yup.string().nullable().max(50),
    tin: yup.string().nullable().max(50),
    residence_status: yup.string().nullable(),
    department_id: yup.number().nullable(),
    cost_center_id: yup.number().nullable().optional(),
    manager_id: yup.number().nullable().optional(),
    payable_ledger_id: yup.number().nullable().optional(),
    create_payable: yup.boolean().optional(),
    payable_ledger_name: yup.string().nullable().optional(),
    employment_type: yup.string().required(t.form.errors.fieldRequired),
    join_date: yup.string().nullable(),
    designation_id: yup.number().nullable().typeError(t.form.errors.fieldRequired),
    basic_salary: yup
      .number()
      .nullable()
      .transform((_, val) =>
        val === '' || val === undefined || val === null ? null : Number(val)
      )
      .min(0, t.form.errors.salaryMin)
      .typeError(t.form.errors.salaryNumber),
    contract_start_date: yup.string().nullable(),
    contract_type: yup.string().nullable(),
    reason: yup.string().nullable().optional(),
    user_id: yup.number().nullable(),
  });

  // Form
  const {
    register,
    handleSubmit,
    reset,
    setValue,
    getValues,
    control,
    watch,
    formState: { errors },
  } = useForm<FormData>({
    resolver: yupResolver(validationSchema) as any,
    defaultValues: {
      employee_number: '',
      first_name: '',
      middle_name: '',
      last_name: '',
      gender: GENDER_OPTIONS[0].value,
      email: '',
      phone_number: '',
      address: '',
      date_of_birth: '',
      national_id: '',
      passport_number: '',
      tin: '',
      residence_status: RESIDENCE_STATUS_OPTIONS[0].value,
      department_id: undefined,
      cost_center_id: null,
      manager_id: null,
      payable_ledger_id: null,
      create_payable: false,
      payable_ledger_name: '',
      employment_type: '',
      join_date: '',
      designation_id: undefined,
      basic_salary: null,
      contract_start_date: null,
      contract_type: CONTRACT_TYPE_OPTIONS[0].value,
      reason: '',
      user_id: null,
    },
  });

  const { isDirty, dirtyFields } = useFormState({ control });
  const showReasonField =
    !!employee &&
    (dirtyFields.cost_center_id ||
      dirtyFields.department_id ||
      dirtyFields.manager_id);

  // Pre-fill the suggested next employee number — only while the field is
  // still untouched, so it never clobbers something HR already typed while
  // the request was in flight.
  useEffect(() => {
    if (!employee && nextNumberData?.employee_number && !getValues('employee_number')) {
      setValue('employee_number', nextNumberData.employee_number);
    }
  }, [employee, nextNumberData, setValue, getValues]);

  // Populate form when editing
  useEffect(() => {
    if (!employee) return;

    const resolvedGender =
      GENDER_OPTIONS.find((o) => o.value === employee.gender) ??
      GENDER_OPTIONS[0];
    const resolvedEmployment =
      EMPLOYMENT_OPTIONS.find((o) => o.value === employee.employment_type) ??
      null;
    const designation = (employee as any)?.active_contract?.designation;
    const contractBasicSalary = (employee as any)?.active_contract
      ?.basic_salary;
    const contractStart = (employee as any)?.active_contract?.start_date;
    const contractType = (employee as any)?.active_contract?.contract_type;

    setEmployeeGender(resolvedGender);
    setSelectedEmploymentType(resolvedEmployment);
    setEmployeeDoB(normalizedDateOfBirth);
    setJoinDate(normalizedJoinDate);
    setContractStartDate(normalizedContractStartDate || contractStart || '');

    reset({
      employee_number: employee.employee_number || '',
      first_name: employee.first_name || '',
      middle_name: employee.middle_name || '',
      last_name: employee.last_name || '',
      gender: resolvedGender.value,
      email: employee.email || '',
      phone_number: employee.phone_number || '',
      address: employee.address || '',
      date_of_birth: normalizedDateOfBirth,
      national_id: employee.national_id || '',
      passport_number: employee.passport_number || '',
      tin: employee.tin || '',
      residence_status: employee.residence_status || RESIDENCE_STATUS_OPTIONS[0].value,
      department_id: employee.department_id || undefined,
      cost_center_id: employee.cost_center_id ?? null,
      manager_id: employee.manager_id ?? null,
      payable_ledger_id: employee.payable_ledger_id ?? null,
      create_payable: false,
      payable_ledger_name: '',
      employment_type: resolvedEmployment?.value || '',
      join_date: normalizedJoinDate,
      designation_id: designation?.id || undefined,
      basic_salary: contractBasicSalary ?? employee.basic_salary ?? null,
      contract_start_date: normalizedContractStartDate || contractStart || null,
      contract_type: contractType || CONTRACT_TYPE_OPTIONS[0].value,
      reason: '',
      user_id: employee.user_id ?? null,
    });
  }, [employee, reset]);

  // Memoize the lookup so it only recalculates when designation list or selected ID changes
  const watchDesignationId = watch('designation_id');

  const selectedDesignation = useMemo(() => {
    if (!watchDesignationId || !designationsData.length) return null;
    return designationsData.find((d) => d.id === watchDesignationId) || null;
  }, [watchDesignationId, designationsData]);

  // Same reasoning as selectedDesignation above — reactive rather than a
  // one-time default, so it still resolves once ungroupedLedgerOptions
  // finishes loading even if that happens after this dialog has mounted.
  const watchPayableLedgerId = watch('payable_ledger_id');
  const selectedLedger = useMemo(() => {
    if (!watchPayableLedgerId || !ungroupedLedgerOptions.length) return null;
    return ungroupedLedgerOptions.find((l) => l.id === watchPayableLedgerId) || null;
  }, [watchPayableLedgerId, ungroupedLedgerOptions]);

  const onSubmit = (data: FormData) => {
    employee?.id ? updateEmployee(data) : addEmployee(data);
  };

  const formatCurrency = (value: number | null | undefined) =>
    value ? value.toLocaleString() : '';

  return (
    <>
      <DialogTitle>
        <Grid size={12} textAlign='center'>
          {employee?.id
            ? t.form.titleEdit
                .replace('{firstName}', employee.first_name)
                .replace('{lastName}', employee.last_name)
            : t.form.titleAdd}
        </Grid>
      </DialogTitle>
      <DialogContent>
        <form onSubmit={handleSubmit(onSubmit)}>
          <Grid container spacing={1}>
            {/* Personal Information */}
            <Grid size={12}>
              <Div sx={{ mt: 2, mb: 1, fontWeight: 600 }}>
                {t.form.sections.personal}
              </Div>
            </Grid>

            <Grid size={{ xs: 12, md: 4 }}>
              <TextField
                label={t.form.labels.firstName}
                size='small'
                fullWidth
                error={!!errors.first_name}
                helperText={errors.first_name?.message}
                {...register('first_name')}
              />
            </Grid>
            <Grid size={{ xs: 12, md: 4 }}>
              <TextField
                label={t.form.labels.middleName}
                size='small'
                fullWidth
                error={!!errors.middle_name}
                helperText={errors.middle_name?.message}
                {...register('middle_name')}
              />
            </Grid>
            <Grid size={{ xs: 12, md: 4 }}>
              <TextField
                label={t.form.labels.lastName}
                size='small'
                fullWidth
                error={!!errors.last_name}
                helperText={errors.last_name?.message}
                {...register('last_name')}
              />
            </Grid>

            <Grid size={{ xs: 12, md: 4 }}>
              <TextField
                label={t.form.labels.employeeNumber}
                size='small'
                fullWidth
                error={!!errors.employee_number}
                helperText={
                  errors.employee_number?.message ||
                  (!employee && nextNumberData?.employee_number
                    ? t.form.helpers.suggestedNumber
                    : undefined)
                }
                // employee_number is registered uncontrolled — setValue()
                // (the next-number suggestion, and reset() in edit mode)
                // updates the input's actual value without MUI ever seeing a
                // `value` prop change, so its floating label never shrinks on
                // its own and sits on top of the pre-filled text. watch()
                // gives MUI something reactive to shrink the label on.
                InputLabelProps={{ shrink: !!watch('employee_number') }}
                {...register('employee_number')}
              />
            </Grid>
            <Grid size={{ xs: 12, md: 4 }}>
              <Controller
                name='gender'
                control={control}
                render={({ field, fieldState }) => (
                  <Autocomplete
                    size='small'
                    options={GENDER_OPTIONS}
                    getOptionLabel={(o) => o.label}
                    value={employeeGender}
                    onChange={(_, newVal) => {
                      setEmployeeGender(newVal || GENDER_OPTIONS[0]);
                      field.onChange(newVal?.value || '');
                    }}
                    renderInput={(params) => (
                      <TextField
                        {...params}
                        label={t.form.labels.gender}
                        error={!!fieldState.error}
                      />
                    )}
                  />
                )}
              />
            </Grid>
            <Grid size={{ xs: 12, md: 4 }}>
              <Controller
                name='date_of_birth'
                control={control}
                render={({ field, fieldState }) => (
                  <DatePicker
                    label={t.form.labels.dateOfBirth}
                    value={employeeDoB ? dayjs(employeeDoB) : null}
                    onChange={(val) => {
                      const formatted = val?.format('YYYY-MM-DD') || '';
                      setEmployeeDoB(formatted);
                      field.onChange(formatted);
                    }}
                    slotProps={{
                      textField: {
                        size: 'small',
                        fullWidth: true,
                        error: !!fieldState.error,
                      },
                    }}
                  />
                )}
              />
            </Grid>

            {/* Contact Information */}
            <Grid size={12}>
              <Div sx={{ mt: 2, mb: 1, fontWeight: 600 }}>
                {t.form.sections.contact}
              </Div>
            </Grid>

            <Grid size={{ xs: 12, md: 4 }}>
              <TextField
                label={t.form.labels.email}
                size='small'
                fullWidth
                type='email'
                error={!!errors.email}
                helperText={errors.email?.message}
                {...register('email')}
              />
            </Grid>
            <Grid size={{ xs: 12, md: 4 }}>
              <TextField
                label={t.form.labels.phoneNumber}
                size='small'
                fullWidth
                error={!!errors.phone_number}
                helperText={errors.phone_number?.message}
                {...register('phone_number')}
              />
            </Grid>
            <Grid size={{ xs: 12, md: 4 }}>
              <TextField
                label={t.form.labels.address}
                size='small'
                fullWidth
                error={!!errors.address}
                helperText={errors.address?.message}
                {...register('address')}
              />
            </Grid>

            {/* Identification */}
            <Grid size={12}>
              <Div sx={{ mt: 2, mb: 1, fontWeight: 600 }}>{t.form.sections.identification}</Div>
            </Grid>

            <Grid size={{ xs: 12, md: 6 }}>
              <TextField
                label={t.form.labels.nationalId}
                size='small'
                fullWidth
                error={!!errors.national_id}
                helperText={errors.national_id?.message}
                {...register('national_id')}
              />
            </Grid>
            <Grid size={{ xs: 12, md: 6 }}>
              <TextField
                label={t.form.labels.passportNumber}
                size='small'
                fullWidth
                error={!!errors.passport_number}
                helperText={errors.passport_number?.message}
                {...register('passport_number')}
              />
            </Grid>
            <Grid size={{ xs: 12, md: 6 }}>
              <TextField
                label={t.form.labels.tin}
                size='small'
                fullWidth
                error={!!errors.tin}
                helperText={errors.tin?.message}
                {...register('tin')}
              />
            </Grid>
            <Grid size={{ xs: 12, md: 6 }}>
              <TextField
                select
                label={t.form.labels.residenceStatus}
                size='small'
                fullWidth
                error={!!errors.residence_status}
                helperText={errors.residence_status?.message}
                {...register('residence_status')}
                defaultValue={RESIDENCE_STATUS_OPTIONS[0].value}
              >
                {RESIDENCE_STATUS_OPTIONS.map((option) => (
                  <MenuItem key={option.value} value={option.value}>
                    {option.label}
                  </MenuItem>
                ))}
              </TextField>
            </Grid>

            {/* Employment Details */}
            <Grid size={12}>
              <Div sx={{ mt: 2, mb: 1, fontWeight: 600 }}>
                {t.form.sections.employment}
              </Div>
            </Grid>

            <Grid size={{ xs: 12, md: 4 }}>
              {isFetching ? (
                <LinearProgress />
              ) : (
                <Controller
                  name='department_id'
                  control={control}
                  render={({ field, fieldState }) => (
                    <Autocomplete
                      size='small'
                      options={departmentsData}
                      getOptionLabel={(o) => o.name}
                      value={selectedDpt}
                      onChange={(_, newVal) => {
                        setSelectedDpt(newVal);
                        field.onChange(newVal?.id || null);
                      }}
                      renderInput={(params) => (
                        <TextField
                          {...params}
                          label={t.form.labels.department}
                          error={!!fieldState.error}
                        />
                      )}
                    />
                  )}
                />
              )}
            </Grid>

            <Grid size={{ xs: 12, md: 4 }}>
              <Controller
                name='employment_type'
                control={control}
                render={({ field, fieldState }) => (
                  <Autocomplete
                    size='small'
                    options={EMPLOYMENT_OPTIONS}
                    getOptionLabel={(o) => o.label}
                    value={selectedEmploymentType}
                    onChange={(_, newVal) => {
                      setSelectedEmploymentType(newVal);
                      field.onChange(newVal?.value || '');
                    }}
                    renderInput={(params) => (
                      <TextField
                        {...params}
                        label={t.form.labels.employmentType}
                        error={!!fieldState.error}
                        helperText={errors.employment_type?.message}
                      />
                    )}
                  />
                )}
              />
            </Grid>

            <Grid size={{ xs: 12, md: 4 }}>
              <Controller
                name='join_date'
                control={control}
                render={({ field, fieldState }) => (
                  <DatePicker
                    label={t.form.labels.joinDate}
                    value={joinDate ? dayjs(joinDate) : null}
                    onChange={(val) => {
                      const formatted = val?.format('YYYY-MM-DD') || '';
                      setJoinDate(formatted);
                      field.onChange(formatted);
                    }}
                    slotProps={{
                      textField: {
                        size: 'small',
                        fullWidth: true,
                        error: !!fieldState.error,
                      },
                    }}
                  />
                )}
              />
            </Grid>

            <Grid size={{ xs: 12, md: 8 }}>
              <Controller
                name='cost_center_id'
                control={control}
                render={({ field }) => (
                  <CostCenterSelector
                    multiple={false}
                    label={t.form.labels.costCenter}
                    defaultValue={
                      (employee as any)?.cost_center ||
                      defaultCostCenter ||
                      null
                    }
                    onChange={(val) => {
                      const selected = Array.isArray(val) ? val[0] : val;
                      field.onChange(selected?.id || null);
                    }}
                  />
                )}
              />
            </Grid>

            <Grid size={{ xs: 12, md: 8 }}>
              <Controller
                name='manager_id'
                control={control}
                render={({ field }) => (
                  <EmployeeSelector
                    multiple={false}
                    label={t.form.labels.lineManager}
                    excludeId={employee?.id}
                    defaultValue={(employee as any)?.manager || null}
                    onChange={(val) => {
                      const selected = Array.isArray(val) ? val[0] : val;
                      field.onChange(selected?.id || null);
                    }}
                  />
                )}
              />
            </Grid>

            {showReasonField && (
              <Grid size={12}>
                <Div sx={{ mt: 1, mb: 1 }}>
                  <TextField
                    label={t.form.labels.reasonForChange}
                    size='small'
                    fullWidth
                    multiline
                    minRows={2}
                    placeholder={t.form.placeholders.reasonForChange}
                    error={!!errors.reason}
                    helperText={
                      errors.reason?.message ||
                      t.form.helpers.reasonForChange
                    }
                    {...register('reason')}
                  />
                </Div>
              </Grid>
            )}

            {/* Payroll & Contract Settings */}
            <Grid size={12}>
              <Div sx={{ mt: 2, mb: 1, fontWeight: 600 }}>
                {t.form.sections.payrollContract}
              </Div>
            </Grid>

            <Grid size={{ xs: 12, md: 4 }}>
              {fetchingDesignations ? (
                <LinearProgress />
              ) : (
                <Controller
                  name='designation_id'
                  control={control}
                  rules={{ required: t.form.errors.designationRequired }}
                  render={({ field, fieldState }) => (
                    <Autocomplete
                      size='small'
                      options={designationsData}
                      isOptionEqualToValue={(option, value) =>
                        option.id === value.id
                      }
                      getOptionLabel={(option) => option.title || ' '}
                      value={selectedDesignation}
                      onChange={(event, newValue) => {
                        field.onChange(newValue?.id || null);
                      }}
                      renderInput={(params) => (
                        <TextField
                          {...params}
                          label={t.form.labels.designation}
                          error={!!fieldState.error}
                          helperText={fieldState.error?.message}
                        />
                      )}
                    />
                  )}
                />
              )}
            </Grid>

            <Grid size={{ xs: 12, md: 4 }}>
              <TextField
                label={t.form.labels.basicSalary}
                size='small'
                fullWidth
                value={formatCurrency(watch('basic_salary'))}
                onChange={(e) => {
                  const val = e.target.value.replace(/,/g, '');
                  setValue('basic_salary', val ? Number(val) : null);
                }}
                error={!!errors.basic_salary}
                helperText={errors.basic_salary?.message}
              />
            </Grid>

            <Grid size={{ xs: 12, md: 4 }}>
              <Controller
                name='contract_start_date'
                control={control}
                render={({ field, fieldState }) => (
                  <DatePicker
                    label={t.form.labels.contractStartDate}
                    value={contractStartDate ? dayjs(contractStartDate) : null}
                    onChange={(val) => {
                      const formatted = val?.format('YYYY-MM-DD') || '';
                      setContractStartDate(formatted);
                      field.onChange(formatted || null);
                    }}
                    slotProps={{
                      textField: {
                        size: 'small',
                        fullWidth: true,
                        error: !!fieldState.error,
                        helperText: fieldState.error?.message,
                      },
                    }}
                  />
                )}
              />
            </Grid>

            <Grid size={{ xs: 12, md: 4 }}>
              <TextField
                select
                label={t.form.labels.contractType}
                size='small'
                fullWidth
                {...register('contract_type')}
                defaultValue={CONTRACT_TYPE_OPTIONS[0].value}
                error={!!errors.contract_type}
                helperText={errors.contract_type?.message}
              >
                {CONTRACT_TYPE_OPTIONS.map((option) => (
                  <MenuItem key={option.value} value={option.value}>
                    {option.label}
                  </MenuItem>
                ))}
              </TextField>
            </Grid>

            {/* Accounting Settings — no ledger to pick from without Accounts & Finance */}
            {organizationHasSubscribed(MODULES.ACCOUNTS_AND_FINANCE) &&
              checkOrganizationPermission(
                PERMISSIONS.ACCOUNTS_MASTERS_CREATE
              ) && (
              <>
                <Grid size={12}>
                  <Div sx={{ mt: 2, mb: 1, fontWeight: 600 }}>
                    {t.form.sections.accounting}
                  </Div>
                </Grid>

                <Grid size={{ xs: 12, md: 6 }}>
                  <FormControlLabel
                    control={
                      <Switch
                        checked={customeName}
                        disabled={!!employee}
                        onChange={() => {
                          setCustomeName((prev) => !prev);
                          setValue('payable_ledger_id', null);
                          setValue('payable_ledger_name', '');
                        }}
                      />
                    }
                    label={t.form.labels.customAccountName}
                  />
                </Grid>

                {!customeName ? (
                  <Grid size={{ xs: 12, md: 6 }}>
                    <LedgerSelect
                      frontError={errors.payable_ledger_id}
                      value={selectedLedger}
                      allowedGroups={['Liabilities']}
                      onChange={(val) => {
                        if (!Array.isArray(val)) {
                          setValue('payable_ledger_id', val?.id || 0, {
                            shouldValidate: true,
                            shouldDirty: true,
                          });
                        }
                      }}
                      label={t.form.labels.payableAccount}
                    />
                  </Grid>
                ) : (
                  !employee && (
                    <Grid size={{ xs: 12, md: 6 }}>
                      <TextField
                        label={t.form.labels.payableLedgerName}
                        size='small'
                        fullWidth
                        placeholder={t.form.placeholders.payableLedgerName}
                        error={!!errors.payable_ledger_name}
                        helperText={errors.payable_ledger_name?.message}
                        {...register('payable_ledger_name')}
                      />
                    </Grid>
                  )
                )}
              </>
            )}

            {/* linked user account */}
            {hasOrganizationRole('Administrator') && (
              <>
                <Grid size={12}>
                  <Div sx={{ mt: 2, mb: 1, fontWeight: 600 }}>
                    {t.form.sections.linkedUser}
                  </Div>
                </Grid>
                <Grid size={{ xs: 12 }}>
                  <UsersSelector
                    label={t.form.labels.linkedUser}
                    defaultValue={defaultUser}
                    frontError={errors.user_id}
                    onChange={(v) => {
                      if (v && Array.isArray(v)) {
                        setValue('user_id', v[0].id);
                      }
                      if (v && !Array.isArray(v)) {
                        setValue('user_id', v.id);
                      }
                      if (!v || v === null) {
                        setValue('user_id', null);
                      }
                    }}
                  />
                </Grid>
              </>
            )}
          </Grid>

          <DialogActions>
            <Button size='small' onClick={() => setOpenDialog(false)}>
              {t.form.buttons.cancel}
            </Button>
            <LoadingButton
              type='submit'
              variant='contained'
              size='small'
              loading={isPending || updateIsLoading}
            >
              {employee?.id ? t.form.buttons.update : t.form.buttons.create}
            </LoadingButton>
          </DialogActions>
        </form>
      </DialogContent>
    </>
  );
};

export default EmployeeForm;
