import { readableDate } from '@/app/helpers/input-sanitization-helpers';
import useProsERPStyles from '@/app/helpers/style-helpers';
import { useJumboAuth } from '@/app/providers/JumboAuthProvider';
import { FileExportGrid } from '@/components/sharedComponents/FileExportGrid';
import { yupResolver } from '@hookform/resolvers/yup';
import { useJumboTheme } from '@jumbo/components/JumboTheme/hooks';
import { Div, Span } from '@jumbo/shared';
import { HighlightOff } from '@mui/icons-material';
import { LoadingButton } from '@mui/lab';
import {
  Alert,
  Autocomplete,
  DialogContent,
  DialogTitle,
  Grid,
  IconButton,
  Skeleton,
  Stack,
  TextField,
  Tooltip,
  Typography,
  useMediaQuery,
} from '@mui/material';
import { DateTimePicker } from '@mui/x-date-pickers';
import { useQuery } from '@tanstack/react-query';
import dayjs from 'dayjs';
import { useMemo, useState } from 'react';
import { useForm } from 'react-hook-form';
import * as yup from 'yup';
import PDFContent from '../../../pdf/PDFContent';
import fuelStationServices from '../../fuelStationServices';
import TankAdjustmentsReportOnScreen from './TankAdjustmentsReportOnScreen';
import TankAdjustmentsReportPDF from './TankAdjustmentsReportPDF';
import ProductsSelectProvider from '@/components/productAndServices/products/ProductsSelectProvider';
import { useDictionary } from '@/app/[lang]/contexts/DictionaryContext';

const buildValidationSchema = (t) => yup.object({
  from: yup.string().required(t.startDateRequired),
  to: yup.string().required(t.endDateRequired),
});

function TankAdjustmentsReport({ closeDialog }) {
  const dictionary = useDictionary();
  const t = dictionary.reports.fuelStationReports.tankAdjustments;
  const validationSchema = useMemo(() => buildValidationSchema(t), [t]);
  const { authUser, authOrganization } = useJumboAuth();
  const organization = authOrganization.organization;
  const css = useProsERPStyles();
  const { theme } = useJumboTheme();
  const belowLargeScreen = useMediaQuery(theme.breakpoints.down('lg'));

  const { data: stations } = useQuery({
    queryKey: ['userStations', { userId: authUser?.user?.id }],
    queryFn: fuelStationServices.getUserStations,
  });

  const [selectedStations, setSelectedStations] = useState([]);
  const stationNames = selectedStations.map((station) => station.name).join(', ');
  const [reportData, setReportData] = useState(null);
  const [filters, setFilters] = useState(null);
  const [isFetching, setIsFetching] = useState(false);
  const [isExporting, setIsExporting] = useState(false);
  const [showOnScreen, setShowOnScreen] = useState(true);

  document.title = t.title;
  const downloadFileName = filters
    ? `Tank Adjustments Report ${readableDate(filters.from)}-${readableDate(filters.to)}`
    : 'Tank Adjustments Report';

  const {
    setValue,
    handleSubmit,
    formState: { errors },
  } = useForm({
    resolver: yupResolver(validationSchema),
    defaultValues: {
      from: dayjs().startOf('day').toISOString(),
      to: dayjs().endOf('day').toISOString(),
    },
  });

  const retrieveReport = async (formFilters) => {
    setIsFetching(true);
    try {
      // No station picked means all the user's stations
      const params = {
        ...formFilters,
        'fuel_station_ids[]': selectedStations.map((station) => station.id),
      };
      const rows = await fuelStationServices.tankAdjustmentsReport(params);
      setReportData(rows);
      setFilters({ ...formFilters, stationNames });
    } finally {
      setIsFetching(false);
    }
  };

  const handleExcelExport = async () => {
    if (!filters) return;
    setIsExporting(true);
    try {
      const blob = await fuelStationServices.exportTankAdjustmentsReportToExcel({
        reportData,
        stationNames: filters.stationNames,
        filters,
        organization,
      });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${downloadFileName}.xlsx`;
      a.click();
      URL.revokeObjectURL(url);
    } catch (e) {
      console.error('error exporting file: ', e);
    } finally {
      setIsExporting(false);
    }
  };

  return (
    <ProductsSelectProvider>
      <DialogTitle textAlign='center'>
        <Stack
          direction='row'
          justifyContent='center'
          alignItems='center'
          position='relative'
        >
          <Typography variant='h3' textAlign='center'>{t.title}</Typography>
          {belowLargeScreen && (
            <Tooltip title={dictionary.tooltips.close}>
              <IconButton
                size='small'
                sx={{ position: 'absolute', right: 20, top: 0 }}
                onClick={() => closeDialog?.(false)}
              >
                <HighlightOff color='primary' />
              </IconButton>
            </Tooltip>
          )}
        </Stack>

        <Span className={css.hiddenOnPrint}>
          <form autoComplete='off' onSubmit={handleSubmit(retrieveReport)}>
            <Grid
              container
              columnSpacing={1}
              rowSpacing={1}
              alignItems='center'
              justifyContent='center'
            >
              <Grid size={{ xs: 12, md: 4 }}>
                <Autocomplete
                  multiple
                  size='small'
                  disableCloseOnSelect
                  isOptionEqualToValue={(option, value) => option.id === value.id}
                  options={stations ?? []}
                  value={selectedStations}
                  getOptionLabel={(option) => option.name}
                  renderInput={(params) => (
                    <TextField {...params} label={t.stations} />
                  )}
                  onChange={(event, newValue) => setSelectedStations(newValue)}
                />
              </Grid>
              <Grid size={{ xs: 12, md: 4 }}>
                <Div sx={{ mt: 1, mb: 1 }}>
                  <DateTimePicker
                    label={t.fromDate}
                    defaultValue={dayjs().startOf('day')}
                    minDate={dayjs(organization.recording_start_date)}
                    ampm={false}
                    slotProps={{ textField: { size: 'small', fullWidth: true } }}
                    onChange={(newValue) =>
                      setValue('from', newValue ? newValue.toISOString() : null, {
                        shouldValidate: true,
                        shouldDirty: true,
                      })
                    }
                  />
                </Div>
              </Grid>
              <Grid size={{ xs: 12, md: 4 }}>
                <Div sx={{ mt: 1, mb: 1 }}>
                  <DateTimePicker
                    label={t.toDate}
                    defaultValue={dayjs().endOf('day')}
                    minDate={dayjs(organization.recording_start_date)}
                    ampm={false}
                    slotProps={{ textField: { size: 'small', fullWidth: true } }}
                    onChange={(newValue) =>
                      setValue('to', newValue ? newValue.toISOString() : null, {
                        shouldValidate: true,
                        shouldDirty: true,
                      })
                    }
                  />
                </Div>
              </Grid>
              <Grid
                size={12}
                sx={{
                  display: 'flex',
                  justifyContent: 'flex-end',
                  alignItems: 'center',
                  flexWrap: 'wrap',
                  gap: 1,
                }}
              >
                {reportData?.length > 0 && (
                  <FileExportGrid
                    exportExcel
                    handlExcelExport={handleExcelExport}
                    exportingExcel={isExporting}
                    exportPdf
                    handlePdf={() => setShowOnScreen((prev) => !prev)}
                  />
                )}
                <LoadingButton
                  loading={isFetching}
                  type='submit'
                  size='small'
                  variant='contained'
                >{t.filter}</LoadingButton>
              </Grid>
            </Grid>
          </form>
        </Span>
      </DialogTitle>
      <DialogContent>
        {isFetching ? (
          <div style={{ width: '100%', padding: '16px' }}>
            <Skeleton variant='rectangular' width='100%' height={48} />
            <Skeleton variant='rectangular' width='100%' height={32} />
          </div>
        ) : reportData?.length > 0 ? (
          showOnScreen ? (
            <TankAdjustmentsReportOnScreen reportData={reportData} organization={organization} />
          ) : (
            <PDFContent
              document={
                <TankAdjustmentsReportPDF
                  reportData={reportData}
                  stationNames={filters.stationNames}
                  filters={filters}
                  organization={organization}
                  dictionary={dictionary}
                />
              }
              fileName={downloadFileName}
            />
          )
        ) : (
          <Alert variant='outlined' severity='info'>
            {filters
              ? t.noAdjustments
              : t.selectFilters}
          </Alert>
        )}
      </DialogContent>
    </ProductsSelectProvider>
  );
}

export default TankAdjustmentsReport;
