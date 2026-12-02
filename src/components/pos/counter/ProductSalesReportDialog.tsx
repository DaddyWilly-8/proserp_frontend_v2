'use client';
import { useJumboAuth } from '@/app/providers/JumboAuthProvider';
import { useCurrencySelect } from '@/components/masters/Currencies/CurrencySelectProvider';
import PDFContent from '@/components/pdf/PDFContent';
import { FileExportGrid } from '@/components/sharedComponents/FileExportGrid';
import { Organization } from '@/types/auth-types';
import { useJumboTheme } from '@jumbo/components/JumboTheme/hooks';
import { AssessmentOutlined, CheckBox, CheckBoxOutlineBlank } from '@mui/icons-material';
import {
  Autocomplete,
  Box,
  Button,
  Checkbox,
  Chip,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Grid,
  IconButton,
  LinearProgress,
  Paper,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  TextField,
  Tooltip,
  Typography,
  useMediaQuery,
} from '@mui/material';
import { DateTimePicker } from '@mui/x-date-pickers';
import { useMutation, useQuery } from '@tanstack/react-query';
import dayjs, { Dayjs } from 'dayjs';
import { useSnackbar } from 'notistack';
import React, { useMemo, useState } from 'react';
import StakeholderSelector from '../../masters/stakeholders/StakeholderSelector';
import { Stakeholder } from '../../masters/stakeholders/StakeholderType';
import ProductSelect from '../../productAndServices/products/ProductSelect';
import posServices from '../pos-services';
import ProductSalesReportPDF from './ProductSalesReportPDF';
import { useDictionary } from '@/app/[lang]/contexts/DictionaryContext';
import { zeroIfNegligible } from '@/lib/utils/amounts';

interface ProductSalesReportRow {
  groups?: Record<string, string | number> | null;
  product_id: number;
  product_name: string;
  unit_symbol?: string | null;
  quantity_ordered: number;
  quantity_dispatched: number;
  amount_ordered: number;
  amount_dispatched: number;
  payment_received: number;
}

interface ReportTotals {
  quantity_ordered: number;
  quantity_dispatched: number;
  amount_ordered: number;
  amount_dispatched: number;
  payment_received: number;
}

interface CounterOption {
  id: number;
  name: string;
  outletName: string;
}

interface CollectionDistributionRow {
  id: number;
  name: string;
  amount: number;
}

const EMPTY_TOTALS: ReportTotals = {
  quantity_ordered: 0,
  quantity_dispatched: 0,
  amount_ordered: 0,
  amount_dispatched: 0,
  payment_received: 0,
};

// Values that round to zero (e.g. -0.0000001 from ordered minus dispatched) must not show a minus sign.
const roundTo2 = (value: number) => Math.round(value * 100) / 100 || 0;

const formatQuantity = (value: number, unitSymbol?: string | null) =>
  `${roundTo2(value).toLocaleString('en-US', { maximumFractionDigits: 2 })}${
    unitSymbol ? ` ${unitSymbol}` : ''
  }`;

const formatAmount = (value: number) =>
  zeroIfNegligible(value).toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });

interface ProductSalesReportDialogProps {
  /** Controlled mode: when provided, the toolbar trigger icon is hidden. */
  open?: boolean;
  onClose?: () => void;
}

// Dimensions a product's rows can be split by; the key is what the API expects.
const GROUP_BY_OPTIONS = [
  { key: 'price', label: 'Price' },
  { key: 'counter', label: 'Counter' },
  { key: 'client', label: 'Client' },
  { key: 'sales_person', label: 'Sales Person' },
  { key: 'category', label: 'Category' },
  { key: 'brand', label: 'Brand' },
];

// Price gets its own column; any other grouping reads "Product · value · value" in the order chosen.
const rowLabel = (row: ProductSalesReportRow) => {
  const others = Object.entries(row.groups || {}).filter(
    ([key]) => key !== 'price'
  );
  return others.length
    ? `${row.product_name} · ${others.map(([, value]) => String(value)).join(' · ')}`
    : row.product_name;
};
const rowPrice = (row: ProductSalesReportRow) =>
  row.groups && row.groups.price != null ? Number(row.groups.price) : null;
const rowKey = (row: ProductSalesReportRow) =>
  `${row.product_id}-${row.groups ? JSON.stringify(row.groups) : ''}`;

const ProductSalesReportDialog: React.FC<ProductSalesReportDialogProps> = ({
  open: controlledOpen,
  onClose,
}) => {
  const dictionary = useDictionary();
  const isControlled = controlledOpen !== undefined;
  const [internalOpen, setInternalOpen] = useState(false);
  const open = isControlled ? controlledOpen : internalOpen;
  const setOpen = (value: boolean) => {
    if (isControlled) {
      if (!value) onClose?.();
    } else {
      setInternalOpen(value);
    }
  };
  const [from, setFrom] = useState<Dayjs | null>(dayjs().startOf('day'));
  const [to, setTo] = useState<Dayjs | null>(dayjs().endOf('day'));
  const [selectedCounters, setSelectedCounters] = useState<CounterOption[]>(
    []
  );
  const [selectedStakeholders, setSelectedStakeholders] = useState<
    Stakeholder[]
  >([]);
  const [selectedProducts, setSelectedProducts] = useState<any[]>([]);
  const [groupBy, setGroupBy] = useState<string[]>([]);
  const [rows, setRows] = useState<ProductSalesReportRow[] | null>(null);
  const [totals, setTotals] = useState<ReportTotals | null>(null);
  const [collectionDistribution, setCollectionDistribution] = useState<
    CollectionDistributionRow[] | null
  >(null);
  const [isExportingExcel, setIsExportingExcel] = useState(false);
  const [showPdfPreview, setShowPdfPreview] = useState(false);
  const { enqueueSnackbar } = useSnackbar();
  const { authUser, authOrganization } = useJumboAuth();
  const { theme } = useJumboTheme();
  const belowSmScreen = useMediaQuery(theme.breakpoints.down('sm'));
  const organization = (authOrganization as any)?.organization as Organization;
  const { currencies } = useCurrencySelect();
  const baseCurrencyCode =
    currencies?.find((currency) => !!currency.is_base)?.code || '';

  const { data: rawOutlets = [] } = useQuery({
    queryKey: ['userSalesOutlets', authUser?.user?.id],
    queryFn: ({ queryKey }) =>
      posServices.getUserOutlets({ userId: queryKey[1] }),
    enabled: !!authUser?.user?.id && open,
  });

  const counterOptions: CounterOption[] = useMemo(
    () =>
      (rawOutlets as any[]).flatMap((outlet) =>
        (outlet.counters || []).map((counter: any) => ({
          id: counter.id,
          name: counter.name,
          outletName: outlet.name,
        }))
      ),
    [rawOutlets]
  );

  const generateReport = useMutation({
    mutationFn: posServices.productSalesReport,
    onSuccess: (data) => {
      setRows(data?.data || []);
      setTotals(data?.totals || EMPTY_TOTALS);
      setCollectionDistribution(data?.collection_distribution || []);
    },
    onError: (error: any) => {
      error?.response?.data?.message &&
        enqueueSnackbar(error.response.data.message, { variant: 'error' });
    },
  });

  const handleOpen = () => {
    setOpen(true);
    setRows(null);
    setTotals(null);
    setCollectionDistribution(null);
    setShowPdfPreview(false);
    setSelectedStakeholders([]);
    setSelectedProducts([]);
  };

  const handleGenerate = () => {
    if (!from || !to) return;
    generateReport.mutate({
      group_by: groupBy.length ? groupBy : undefined,
      from: from.toISOString(),
      to: to.toISOString(),
      counter_ids: selectedCounters.length
        ? selectedCounters.map((counter) => counter.id)
        : undefined,
      stakeholder_ids: selectedStakeholders.length
        ? selectedStakeholders.map((stakeholder) => stakeholder.id)
        : undefined,
      product_ids: selectedProducts.length
        ? selectedProducts.map((product) => product.id)
        : undefined,
    });
  };

  const showPriceColumn = !!rows?.some((row) => rowPrice(row) !== null);
  const displayTotals = totals || EMPTY_TOTALS;

  const handleExportExcel = async (): Promise<void> => {
    if (!rows || !totals) return;
    setIsExportingExcel(true);
    try {
      const blob = await posServices.exportProductSalesReportExcel({
        organization,
        rows,
        totals,
        collectionDistribution: collectionDistribution || [],
        from: from?.toISOString(),
        to: to?.toISOString(),
        baseCurrencyCode,
        printedBy: authUser?.user?.name,
      });
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'product-sales-report.xlsx';
      a.click();
      window.URL.revokeObjectURL(url);
    } catch (error: any) {
      enqueueSnackbar(dictionary.forms.counter.productSalesReport.messages.exportFailed, {
        variant: 'error',
      });
    } finally {
      setIsExportingExcel(false);
    }
  };

  return (
    <>
      {!isControlled && (
        <Tooltip title={dictionary.tooltips.productSalesReport}>
          <IconButton size='small' onClick={handleOpen}>
            <AssessmentOutlined />
          </IconButton>
        </Tooltip>
      )}
      <Dialog
        open={open}
        onClose={() => setOpen(false)}
        fullWidth
        fullScreen={belowSmScreen}
        maxWidth='xl'
        scroll='paper'
      >
        <DialogTitle>
          {dictionary.forms.counter.productSalesReport.labels.title}
          {baseCurrencyCode && (
            <Typography variant='caption' display='block' color='text.secondary'>
              {dictionary.forms.counter.productSalesReport.labels.amountsInBaseCurrency.replace('{code}', baseCurrencyCode)}
            </Typography>
          )}
        </DialogTitle>
        <DialogContent dividers>
          <Grid container spacing={1} sx={{ mb: 2 }}>
            <Grid size={{ xs: 12, md: 4 }}>
              <DateTimePicker
                label={dictionary.forms.counter.productSalesReport.labels.from}
                value={from}
                slotProps={{ textField: { size: 'small', fullWidth: true } }}
                onChange={(value) => setFrom(value)}
              />
            </Grid>
            <Grid size={{ xs: 12, md: 4 }}>
              <DateTimePicker
                label={dictionary.forms.counter.productSalesReport.labels.to}
                value={to}
                slotProps={{ textField: { size: 'small', fullWidth: true } }}
                onChange={(value) => setTo(value)}
              />
            </Grid>
            <Grid size={{ xs: 12, md: 4 }}>
              <Autocomplete
                size='small'
                multiple
                disableCloseOnSelect
                options={counterOptions}
                value={selectedCounters}
                isOptionEqualToValue={(option, value) =>
                  option.id === value.id
                }
                getOptionLabel={(option) =>
                  `${option.outletName} / ${option.name}`
                }
                renderInput={(params) => (
                  <TextField {...params} label={dictionary.forms.counter.productSalesReport.labels.countersAll} />
                )}
                renderTags={(tagValue, getTagProps) =>
                  tagValue.map((option, index) => (
                    <Chip
                      {...getTagProps({ index })}
                      key={option.id}
                      label={option.name}
                    />
                  ))
                }
                renderOption={(props, option, { selected }) => {
                  const { key, ...otherProps } = props;
                  return (
                    <li key={option.id} {...otherProps}>
                      <Checkbox
                        icon={<CheckBoxOutlineBlank fontSize='small' />}
                        checkedIcon={<CheckBox fontSize='small' />}
                        style={{ marginRight: 8 }}
                        checked={selected}
                      />
                      {option.outletName} / {option.name}
                    </li>
                  );
                }}
                onChange={(event, newValue) => setSelectedCounters(newValue)}
              />
            </Grid>
            <Grid size={{ xs: 12, md: 6 }}>
              <StakeholderSelector
                label={dictionary.forms.counter.productSalesReport.labels.clientsAll}
                multiple
                onChange={(newValue) =>
                  setSelectedStakeholders(
                    (Array.isArray(newValue) ? newValue : []) as Stakeholder[]
                  )
                }
              />
            </Grid>
            <Grid size={{ xs: 12, md: 6 }}>
              <ProductSelect
                label={dictionary.forms.counter.productSalesReport.labels.productsAll}
                multiple
                onChange={(newValue: any[]) =>
                  setSelectedProducts(newValue || [])
                }
              />
            </Grid>
            <Grid size={{ xs: 12 }}>
              <Autocomplete
                size='small'
                multiple
                disableCloseOnSelect
                options={GROUP_BY_OPTIONS}
                value={GROUP_BY_OPTIONS.filter((o) => groupBy.includes(o.key))}
                isOptionEqualToValue={(option, value) => option.key === value.key}
                getOptionLabel={(option) => option.label}
                onChange={(event, newValue) => setGroupBy(newValue.map((o) => o.key))}
                renderInput={(params) => (
                  <TextField {...params} label={dictionary.forms.counter.productSalesReport.labels.groupBy} />
                )}
              />
            </Grid>
            <Grid size={{ xs: 12 }}>
              <Stack
                direction='row'
                spacing={1}
                alignItems='center'
                justifyContent={{ xs: 'space-between', sm: 'flex-end' }}
                width={{ xs: '100%', sm: 'auto' }}
                sx={{ ml: 'auto' }}
              >
                {rows && rows.length > 0 && (
                  <FileExportGrid
                    exportExcel
                    handlExcelExport={handleExportExcel}
                    exportingExcel={isExportingExcel}
                    exportPdf
                    handlePdf={() => setShowPdfPreview((prev) => !prev)}
                  />
                )}
                <Button
                  fullWidth={belowSmScreen}
                  variant='contained'
                  size='small'
                  disabled={!from || !to || generateReport.isPending}
                  onClick={handleGenerate}
                >
                  {dictionary.forms.counter.productSalesReport.labels.generate}
                </Button>
              </Stack>
            </Grid>
          </Grid>

          {generateReport.isPending && <LinearProgress />}

          {rows &&
            (rows.length === 0 ? (
              <Typography
                variant='body2'
                color='text.secondary'
                textAlign='center'
                sx={{ py: 3 }}
              >
                {dictionary.forms.counter.productSalesReport.messages.noSales}
              </Typography>
            ) : showPdfPreview ? (
              <PDFContent
                fileName='Product Sales Report'
                document={
                  <ProductSalesReportPDF
                    organization={organization}
                    rows={rows}
                    totals={displayTotals}
                    collectionDistribution={collectionDistribution || []}
                    from={from?.toISOString() || ''}
                    to={to?.toISOString() || ''}
                    baseCurrencyCode={baseCurrencyCode}
                    printedBy={authUser?.user?.name}
                  />
                }
              />
            ) : (
              <>
                {/* Card layout for small screens */}
                <Box sx={{ display: { xs: 'block', sm: 'none' } }}>
                  {rows.map((row) => (
                    <Paper
                      key={rowKey(row)}
                      variant='outlined'
                      sx={{ p: 1.5, mb: 1 }}
                    >
                      <Typography variant='subtitle2' gutterBottom>
                        {rowLabel(row)}
                        {rowPrice(row) !== null && ` @ ${formatAmount(rowPrice(row) as number)}`}
                      </Typography>
                      <Grid container rowSpacing={0.5}>
                        <Grid size={6}>
                          <Typography variant='caption' color='text.secondary'>
                            {dictionary.forms.counter.productSalesReport.labels.qtyOrdered}
                          </Typography>
                        </Grid>
                        <Grid size={6} textAlign='right'>
                          <Typography variant='body2'>
                            {formatQuantity(
                              row.quantity_ordered,
                              row.unit_symbol
                            )}
                          </Typography>
                        </Grid>
                        <Grid size={6}>
                          <Typography variant='caption' color='text.secondary'>
                            {dictionary.forms.counter.productSalesReport.labels.qtyDispatched}
                          </Typography>
                        </Grid>
                        <Grid size={6} textAlign='right'>
                          <Typography variant='body2'>
                            {formatQuantity(
                              row.quantity_dispatched,
                              row.unit_symbol
                            )}
                          </Typography>
                        </Grid>
                        <Grid size={6}>
                          <Typography variant='caption' color='text.secondary'>
                            {dictionary.forms.counter.productSalesReport.labels.qtyUndispatched}
                          </Typography>
                        </Grid>
                        <Grid size={6} textAlign='right'>
                          <Typography variant='body2'>
                            {formatQuantity(
                              row.quantity_ordered - row.quantity_dispatched,
                              row.unit_symbol
                            )}
                          </Typography>
                        </Grid>
                        <Grid size={6}>
                          <Typography variant='caption' color='text.secondary'>
                            {dictionary.forms.counter.productSalesReport.labels.amountOrdered}
                          </Typography>
                        </Grid>
                        <Grid size={6} textAlign='right'>
                          <Typography variant='body2'>
                            {formatAmount(row.amount_ordered)}
                          </Typography>
                        </Grid>
                        <Grid size={6}>
                          <Typography variant='caption' color='text.secondary'>
                            {dictionary.forms.counter.productSalesReport.labels.amountDispatched}
                          </Typography>
                        </Grid>
                        <Grid size={6} textAlign='right'>
                          <Typography variant='body2'>
                            {formatAmount(row.amount_dispatched)}
                          </Typography>
                        </Grid>
                        <Grid size={6}>
                          <Typography variant='caption' color='text.secondary'>
                            {dictionary.forms.counter.productSalesReport.labels.amountUndispatched}
                          </Typography>
                        </Grid>
                        <Grid size={6} textAlign='right'>
                          <Typography variant='body2'>
                            {formatAmount(
                              row.amount_ordered - row.amount_dispatched
                            )}
                          </Typography>
                        </Grid>
                        <Grid size={6}>
                          <Typography variant='caption' color='text.secondary'>
                            {dictionary.forms.counter.productSalesReport.labels.paymentReceived}
                          </Typography>
                        </Grid>
                        <Grid size={6} textAlign='right'>
                          <Typography variant='body2'>
                            {formatAmount(row.payment_received)}
                          </Typography>
                        </Grid>
                      </Grid>
                    </Paper>
                  ))}
                  <Paper
                    variant='outlined'
                    sx={{ p: 1.5, bgcolor: 'action.hover' }}
                  >
                    <Typography variant='subtitle2' gutterBottom>
                      {dictionary.forms.counter.productSalesReport.labels.total}
                    </Typography>
                    <Grid container rowSpacing={0.5}>
                      <Grid size={6}>
                        <Typography variant='caption' color='text.secondary'>
                          {dictionary.forms.counter.productSalesReport.labels.qtyOrdered}
                        </Typography>
                      </Grid>
                      <Grid size={6} textAlign='right'>
                        <Typography variant='body2'>
                          <strong>
                            {roundTo2(displayTotals.quantity_ordered).toLocaleString('en-US', {
                              maximumFractionDigits: 2,
                            })}
                          </strong>
                        </Typography>
                      </Grid>
                      <Grid size={6}>
                        <Typography variant='caption' color='text.secondary'>
                          {dictionary.forms.counter.productSalesReport.labels.qtyDispatched}
                        </Typography>
                      </Grid>
                      <Grid size={6} textAlign='right'>
                        <Typography variant='body2'>
                          <strong>
                            {roundTo2(displayTotals.quantity_dispatched).toLocaleString(
                              'en-US',
                              { maximumFractionDigits: 2 }
                            )}
                          </strong>
                        </Typography>
                      </Grid>
                      <Grid size={6}>
                        <Typography variant='caption' color='text.secondary'>
                          {dictionary.forms.counter.productSalesReport.labels.qtyUndispatched}
                        </Typography>
                      </Grid>
                      <Grid size={6} textAlign='right'>
                        <Typography variant='body2'>
                          <strong>
                            {roundTo2(
                              displayTotals.quantity_ordered -
                              displayTotals.quantity_dispatched
                            ).toLocaleString('en-US', {
                              maximumFractionDigits: 2,
                            })}
                          </strong>
                        </Typography>
                      </Grid>
                      <Grid size={6}>
                        <Typography variant='caption' color='text.secondary'>
                          {dictionary.forms.counter.productSalesReport.labels.amountOrdered}
                        </Typography>
                      </Grid>
                      <Grid size={6} textAlign='right'>
                        <Typography variant='body2'>
                          <strong>{formatAmount(displayTotals.amount_ordered)}</strong>
                        </Typography>
                      </Grid>
                      <Grid size={6}>
                        <Typography variant='caption' color='text.secondary'>
                          {dictionary.forms.counter.productSalesReport.labels.amountDispatched}
                        </Typography>
                      </Grid>
                      <Grid size={6} textAlign='right'>
                        <Typography variant='body2'>
                          <strong>
                            {formatAmount(displayTotals.amount_dispatched)}
                          </strong>
                        </Typography>
                      </Grid>
                      <Grid size={6}>
                        <Typography variant='caption' color='text.secondary'>
                          {dictionary.forms.counter.productSalesReport.labels.amountUndispatched}
                        </Typography>
                      </Grid>
                      <Grid size={6} textAlign='right'>
                        <Typography variant='body2'>
                          <strong>
                            {formatAmount(
                              displayTotals.amount_ordered -
                                displayTotals.amount_dispatched
                            )}
                          </strong>
                        </Typography>
                      </Grid>
                      <Grid size={6}>
                        <Typography variant='caption' color='text.secondary'>
                          {dictionary.forms.counter.productSalesReport.labels.paymentReceived}
                        </Typography>
                      </Grid>
                      <Grid size={6} textAlign='right'>
                        <Typography variant='body2'>
                          <strong>
                            {formatAmount(displayTotals.payment_received)}
                          </strong>
                        </Typography>
                      </Grid>
                    </Grid>
                  </Paper>
                </Box>

                {/* Table layout for sm and up */}
                <Box sx={{ display: { xs: 'none', sm: 'block' } }}>
                  <TableContainer component={Paper} variant='outlined'>
                    <Table size='small'>
                      <TableHead>
                        <TableRow>
                          <TableCell>{dictionary.forms.counter.productSalesReport.labels.product}</TableCell>
                          {showPriceColumn && (
                            <TableCell align='right'>{dictionary.forms.counter.productSalesReport.labels.price}</TableCell>
                          )}
                          <TableCell align='right'>{dictionary.forms.counter.productSalesReport.labels.qtyOrdered}</TableCell>
                          <TableCell align='right'>{dictionary.forms.counter.productSalesReport.labels.qtyDispatched}</TableCell>
                          <TableCell align='right'>{dictionary.forms.counter.productSalesReport.labels.qtyUndispatched}</TableCell>
                          <TableCell align='right'>{dictionary.forms.counter.productSalesReport.labels.amountOrdered}</TableCell>
                          <TableCell align='right'>{dictionary.forms.counter.productSalesReport.labels.amountDispatched}</TableCell>
                          <TableCell align='right'>{dictionary.forms.counter.productSalesReport.labels.amountUndispatched}</TableCell>
                          <TableCell align='right'>{dictionary.forms.counter.productSalesReport.labels.paymentReceived}</TableCell>
                        </TableRow>
                      </TableHead>
                      <TableBody>
                        {rows.map((row) => (
                          <TableRow key={rowKey(row)}>
                            <TableCell>{rowLabel(row)}</TableCell>
                            {showPriceColumn && (
                              <TableCell align='right'>
                                {rowPrice(row) !== null ? formatAmount(rowPrice(row) as number) : ''}
                              </TableCell>
                            )}
                            <TableCell align='right'>
                              {formatQuantity(
                                row.quantity_ordered,
                                row.unit_symbol
                              )}
                            </TableCell>
                            <TableCell align='right'>
                              {formatQuantity(
                                row.quantity_dispatched,
                                row.unit_symbol
                              )}
                            </TableCell>
                            <TableCell align='right'>
                              {formatQuantity(
                                row.quantity_ordered - row.quantity_dispatched,
                                row.unit_symbol
                              )}
                            </TableCell>
                            <TableCell align='right'>
                              {formatAmount(row.amount_ordered)}
                            </TableCell>
                            <TableCell align='right'>
                              {formatAmount(row.amount_dispatched)}
                            </TableCell>
                            <TableCell align='right'>
                              {formatAmount(
                                row.amount_ordered - row.amount_dispatched
                              )}
                            </TableCell>
                            <TableCell align='right'>
                              {formatAmount(row.payment_received)}
                            </TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                      <TableBody>
                        <TableRow>
                          <TableCell>
                            <strong>{dictionary.forms.counter.productSalesReport.labels.total}</strong>
                          </TableCell>
                          {showPriceColumn && <TableCell />}
                          <TableCell align='right'>
                            <strong>
                              {roundTo2(displayTotals.quantity_ordered).toLocaleString(
                                'en-US',
                                { maximumFractionDigits: 2 }
                              )}
                            </strong>
                          </TableCell>
                          <TableCell align='right'>
                            <strong>
                              {roundTo2(displayTotals.quantity_dispatched).toLocaleString(
                                'en-US',
                                { maximumFractionDigits: 2 }
                              )}
                            </strong>
                          </TableCell>
                          <TableCell align='right'>
                            <strong>
                              {roundTo2(
                                displayTotals.quantity_ordered -
                                displayTotals.quantity_dispatched
                              ).toLocaleString('en-US', {
                                maximumFractionDigits: 2,
                              })}
                            </strong>
                          </TableCell>
                          <TableCell align='right'>
                            <strong>
                              {formatAmount(displayTotals.amount_ordered)}
                            </strong>
                          </TableCell>
                          <TableCell align='right'>
                            <strong>
                              {formatAmount(displayTotals.amount_dispatched)}
                            </strong>
                          </TableCell>
                          <TableCell align='right'>
                            <strong>
                              {formatAmount(
                                displayTotals.amount_ordered -
                                  displayTotals.amount_dispatched
                              )}
                            </strong>
                          </TableCell>
                          <TableCell align='right'>
                            <strong>
                              {formatAmount(displayTotals.payment_received)}
                            </strong>
                          </TableCell>
                        </TableRow>
                      </TableBody>
                    </Table>
                  </TableContainer>
                </Box>

                {!!collectionDistribution?.length && (
                  <TableContainer
                    component={Paper}
                    variant='outlined'
                    sx={{ mt: 2, maxWidth: { sm: 360 } }}
                  >
                    <Table size='small'>
                      <TableHead>
                        <TableRow>
                          <TableCell colSpan={2}>
                            <Typography variant='subtitle2'>
                              {dictionary.forms.counter.productSalesReport.labels.collectionDistribution}
                            </Typography>
                          </TableCell>
                        </TableRow>
                      </TableHead>
                      <TableBody>
                        {collectionDistribution.map((cd) => (
                          <TableRow key={cd.id}>
                            <TableCell>{cd.name}</TableCell>
                            <TableCell align='right'>
                              {formatAmount(cd.amount)}
                            </TableCell>
                          </TableRow>
                        ))}
                        <TableRow>
                          <TableCell>
                            <strong>{dictionary.forms.counter.productSalesReport.labels.total}</strong>
                          </TableCell>
                          <TableCell align='right'>
                            <strong>
                              {formatAmount(
                                collectionDistribution.reduce(
                                  (sum, cd) => sum + (cd.amount || 0),
                                  0
                                )
                              )}
                            </strong>
                          </TableCell>
                        </TableRow>
                      </TableBody>
                    </Table>
                  </TableContainer>
                )}
              </>
            ))}
        </DialogContent>
        <DialogActions>
          <Button size='small' onClick={() => setOpen(false)}>
            {dictionary.forms.counter.productSalesReport.labels.close}
          </Button>
        </DialogActions>
      </Dialog>
    </>
  );
};

export default ProductSalesReportDialog;
