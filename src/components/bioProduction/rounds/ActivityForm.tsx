'use client'

import React, { useMemo, useState } from 'react';
import { LoadingButton } from '@mui/lab';
import {
  Alert,
  Box,
  Button,
  Checkbox,
  Chip,
  DialogActions,
  DialogContent,
  DialogTitle,
  FormControlLabel,
  Grid,
  LinearProgress,
  Stack,
  Switch,
  TextField,
  Typography,
} from '@mui/material';
import { alpha } from '@mui/material/styles';
import { DateTimePicker } from '@mui/x-date-pickers';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import dayjs, { Dayjs } from 'dayjs';
import { useSnackbar } from 'notistack';
import { useDictionary } from '@/app/[lang]/contexts/DictionaryContext';
import { getErrorMessage } from '@/utilities/helpers/errorHandler';
import BioSelect from '../BioSelect';
import InfoHint from '../InfoHint';
import { useBioFarm } from '../FarmFirstPage';
import { roundServices } from '../bio-production-services';
import { BioFormProps } from '../types';
import { RoundBatchRow, RoundDueActivity, RoundRecord } from './roundTypes';

/** The activity as a person names it: batches on different stages share one name, so they can be recorded in one go. */
const keyOf = (name: string) => name.trim().toLowerCase();

const natural = (a: string, b: string) => a.localeCompare(b, undefined, { numeric: true, sensitivity: 'base' });

/**
 * Recurring stage work (a net change, say) done in several cages at once: pick the activity and the date, tick the
 * cages it was done in, save. Each cage shows how it stands (late, due soon, never logged) so the late ones can be
 * ticked in one go. What a stage calls for is set on the species template.
 */
const ActivityFormBody = ({ setOpenDialog, record = null }: { setOpenDialog: (open: boolean) => void; record?: RoundRecord | null }) => {
  const dictionary = useDictionary();
  const text = dictionary.bioProduction.rounds;
  const t = text.activity;
  const common = dictionary.bioProduction.common;
  const { enqueueSnackbar } = useSnackbar();
  const queryClient = useQueryClient();
  const { farm } = useBioFarm();

  const [date, setDate] = useState<Dayjs>(record ? dayjs(record.record_date) : dayjs());
  const [chosen, setChosen] = useState<string>(record?.lines?.[0]?.activity ? keyOf(String(record.lines[0].activity)) : '');
  const [selected, setSelected] = useState<Set<number>>(() => new Set((record?.lines ?? []).map((line) => line.batch_id)));
  const [remarks, setRemarks] = useState<string>(String((record?.lines?.[0] as { remarks?: string } | undefined)?.remarks ?? ''));
  const [search, setSearch] = useState('');
  const [onlyLate, setOnlyLate] = useState(false);
  const [rowErrors, setRowErrors] = useState<Record<number, string[]>>({});

  const { data: batches, isLoading } = useQuery<RoundBatchRow[]>({
    queryKey: ['bioRoundBatches', farm.id, 'activity'],
    queryFn: () => roundServices.getBatches(farm.id, { kind: 'activity' }),
  });

  // Every activity name the open batches' stages call for.
  const names = useMemo(() => {
    const found = new Map<string, string>();
    (batches ?? []).forEach((row) => (row.activities ?? []).forEach((activity) => found.set(keyOf(activity.activity), activity.activity)));
    (record?.lines ?? []).forEach((line) => line.activity && found.set(keyOf(String(line.activity)), String(line.activity)));

    return Array.from(found.entries()).map(([value, label]) => ({ value, label })).sort((a, b) => natural(a.label, b.label));
  }, [batches, record]);

  // One row for each batch whose stage calls for the chosen activity.
  const rows = useMemo(() => {
    const own = (batches ?? []).map((row) => ({ row, due: (row.activities ?? []).find((activity) => keyOf(activity.activity) === chosen) })).filter((entry): entry is { row: RoundBatchRow; due: RoundDueActivity } => !!entry.due);

    return own.sort((a, b) => natural(a.row.unit.name, b.row.unit.name));
  }, [batches, chosen]);

  const visible = rows.filter(({ row, due }) => (!onlyLate || !!due.severity) && (!search.trim() || `${row.unit.name} ${row.batchNo}`.toLowerCase().includes(search.trim().toLowerCase())));
  const lateCount = rows.filter(({ due }) => !!due.severity).length;
  const chosenRows = rows.filter(({ row }) => selected.has(row.batch_id));

  const toggle = (batchId: number) =>
    setSelected((current) => {
      const next = new Set(current);
      if (next.has(batchId)) next.delete(batchId); else next.add(batchId);

      return next;
    });
  const setMany = (ids: number[], on: boolean) =>
    setSelected((current) => {
      const next = new Set(current);
      ids.forEach((id) => (on ? next.add(id) : next.delete(id)));

      return next;
    });

  const standing = (due: RoundDueActivity) => {
    if (due.severity) return <Chip size='small' color={due.severity === 'critical' ? 'error' : 'warning'} label={t.late.replace('{days}', String(due.over_days))} />;
    if (due.never) return <Chip size='small' variant='outlined' label={t.dueOn.replace('{date}', dayjs(due.due_date).format('D MMM'))} />;

    return <Chip size='small' variant='outlined' color='success' label={t.dueOn.replace('{date}', dayjs(due.due_date).format('D MMM'))} />;
  };

  const save = useMutation({
    mutationFn: () => {
      const payload = {
        farm_id: farm.id,
        event_date: date.format('YYYY-MM-DD HH:mm:ss'),
        entries: chosenRows.map(({ row, due }) => ({ batch_id: row.batch_id, activity_id: due.activity_id, remarks: remarks.trim() || undefined })),
      };

      return record ? roundServices.updateActivity(record.id, payload) : roundServices.saveActivity(payload);
    },
    onSuccess: (data) => {
      enqueueSnackbar(data.message, { variant: 'success' });
      setOpenDialog(false);
      ['bioDailyRecords-activity', 'bioDailyRecord', 'bioRoundBatches', 'bioBatchSummary', 'bioDashboard'].forEach((name) => queryClient.invalidateQueries({ queryKey: [name] }));
    },
    onError: (error: any) => {
      const refused: { batch_id: number; message: string }[] | undefined = error?.response?.data?.row_errors;
      if (refused) {
        setRowErrors(refused.reduce((all, row) => ({ ...all, [row.batch_id]: [...(all[row.batch_id] ?? []), row.message] }), {} as Record<number, string[]>));
        enqueueSnackbar(text.messages.nothingSaved, { variant: 'error' });

        return;
      }
      enqueueSnackbar(getErrorMessage(error), { variant: 'error' });
    },
  });

  return (
    <>
      <DialogTitle textAlign='center'>{record ? text.edit.activity.replace('{recordNo}', record.recordNo) : text.new.activity}</DialogTitle>
      <DialogContent sx={{ pt: '10px !important' }}>
        <Grid container spacing={1.5}>
          <Grid size={{ xs: 12, md: 4 }}>
            <DateTimePicker
              label={text.labels.dateTime}
              ampm={false}
              disableFuture
              value={date}
              onChange={(next) => next?.isValid() && setDate(next)}
              slotProps={{ textField: { size: 'small', fullWidth: true, required: true } }}
            />
          </Grid>
          <Grid size={{ xs: 12, md: 5 }}>
            <Stack direction='row' alignItems='center' spacing={0.5}>
              <Box flex={1}>
                <BioSelect
                  required
                  label={t.activity}
                  options={names}
                  value={chosen}
                  onChange={(value) => { setChosen(String(value)); setSelected(new Set()); setRowErrors({}); }}
                  loading={isLoading}
                  disabled={!!record}
                />
              </Box>
              <InfoHint text={t.help} />
            </Stack>
          </Grid>
          <Grid size={{ xs: 12, md: 3 }}>
            <TextField size='small' fullWidth label={t.remarks} value={remarks} onChange={(event) => setRemarks(event.target.value)} slotProps={{ htmlInput: { maxLength: 255 } }} />
          </Grid>
        </Grid>

        {isLoading && <LinearProgress sx={{ mt: 2 }} />}
        {!isLoading && names.length === 0 && <Alert severity='info' sx={{ mt: 2 }}>{t.noneSet}</Alert>}

        {chosen && (
          <>
            <Stack direction={{ xs: 'column', md: 'row' }} spacing={1} alignItems={{ md: 'center' }} mt={2} flexWrap='wrap' useFlexGap>
              <TextField size='small' label={t.search} value={search} onChange={(event) => setSearch(event.target.value)} sx={{ minWidth: 200 }} />
              <FormControlLabel control={<Switch size='small' checked={onlyLate} onChange={(event) => setOnlyLate(event.target.checked)} />} label={t.onlyLate.replace('{count}', String(lateCount))} />
              <Box flex={1} />
              <Button size='small' disabled={lateCount === 0} onClick={() => setMany(rows.filter(({ due }) => !!due.severity).map(({ row }) => row.batch_id), true)}>{t.selectLate}</Button>
              <Button size='small' disabled={visible.length === 0} onClick={() => setMany(visible.map(({ row }) => row.batch_id), true)}>{t.selectShown}</Button>
              <Button size='small' color='secondary' disabled={selected.size === 0} onClick={() => setSelected(new Set())}>{t.clear}</Button>
            </Stack>

            <Box mt={1} sx={{ border: 1, borderColor: 'divider', borderRadius: 1, maxHeight: { xs: 360, md: 420 }, overflow: 'auto' }}>
              {visible.length === 0 && <Typography color='text.secondary' p={2}>{t.noCages}</Typography>}
              {visible.map(({ row, due }) => (
                <Box
                  key={row.batch_id}
                  onClick={() => toggle(row.batch_id)}
                  sx={{ display: 'flex', alignItems: 'center', gap: 1, px: 1, py: 0.25, cursor: 'pointer', borderBottom: 1, borderColor: 'divider', bgcolor: (theme) => (rowErrors[row.batch_id] ? alpha(theme.palette.error.main, 0.1) : 'transparent'), '&:hover': { bgcolor: 'action.hover' } }}
                >
                  <Checkbox size='small' checked={selected.has(row.batch_id)} onChange={() => toggle(row.batch_id)} onClick={(event) => event.stopPropagation()} />
                  <Box flex={1} minWidth={0}>
                    <Typography noWrap fontWeight={500}>{row.unit.name}</Typography>
                    <Typography variant='caption' color='text.secondary' display='block'>{row.batchNo} · {row.stage?.name}</Typography>
                    <Typography variant='caption' color='text.secondary' display='block'>
                      {due.never ? t.neverLogged : t.lastDone.replace('{date}', dayjs(due.last_done).format('D MMM YYYY'))}
                      {rowErrors[row.batch_id]?.map((message) => <Typography key={message} component='span' variant='caption' color='error'> · {message}</Typography>)}
                    </Typography>
                  </Box>
                  {standing(due)}
                </Box>
              ))}
            </Box>
            <Typography variant='h5' mb={0} mt={1.5} textAlign='right'>{t.total.replace('{count}', String(chosenRows.length))}</Typography>
          </>
        )}
        {Object.keys(rowErrors).length > 0 && <Alert severity='error' sx={{ mt: 2 }}>{text.messages.nothingSaved}</Alert>}
      </DialogContent>
      <DialogActions>
        <Button size='small' onClick={() => setOpenDialog(false)}>{common.cancel}</Button>
        <LoadingButton variant='contained' size='small' loading={save.isPending} disabled={!chosen || chosenRows.length === 0} onClick={() => { setRowErrors({}); save.mutate(); }}>
          {common.submit}
        </LoadingButton>
      </DialogActions>
    </>
  );
};

/** A saved record is loaded with its lines before it is edited. */
const ActivityForm = ({ setOpenDialog, item = null }: BioFormProps<RoundRecord>) => {
  const { data: record } = useQuery<RoundRecord>({
    queryKey: ['bioDailyRecord', item?.id, 'edit'],
    queryFn: () => roundServices.get(item!.id),
    enabled: !!item?.id,
    gcTime: 0,
  });

  if (item?.id && !record) return <LinearProgress />;

  return <ActivityFormBody setOpenDialog={setOpenDialog} record={record ?? null} />;
};

export default ActivityForm;
