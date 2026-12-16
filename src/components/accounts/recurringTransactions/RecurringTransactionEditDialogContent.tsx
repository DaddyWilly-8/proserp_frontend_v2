import { useDictionary } from '@/app/[lang]/contexts/DictionaryContext';
import { getErrorMessage } from '@/utilities/helpers/errorHandler';
import { LoadingButton } from '@mui/lab';
import { Alert, Button, DialogActions, DialogContent, DialogTitle, Divider, Skeleton } from '@mui/material';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useSnackbar } from 'notistack';
import React, { useEffect, useState } from 'react';
import LedgerSelectProvider from '../ledgers/forms/LedgerSelectProvider';
import RecurringLinesEditor from './RecurringLinesEditor';
import RecurringScheduleFields from './RecurringScheduleFields';
import recurringTransactionServices from './recurringTransactions-services';
import {
  isScheduleFormComplete,
  ScheduleForm,
  scheduleFormFromSchedule,
  ScheduleLines,
  scheduleLinesAreValid,
  scheduleLinesFromPayload,
  scheduleLinesToBody,
  ScheduleTransactionType,
  toSchedulePayload,
} from './recurring-utils';

interface RecurringTransactionEditDialogContentProps {
  scheduleId: number;
  onClose: () => void;
}

// Edits when and how often, and what each posting contains (narration, ledgers,
// amounts, descriptions). Currency and cost centers stay as they were copied.
// Changes reach future postings only; the ones already made are not touched.
const RecurringTransactionEditDialogContent: React.FC<RecurringTransactionEditDialogContentProps> = ({ scheduleId, onClose }) => {
  const dictionary = useDictionary();
  const t = dictionary.recurringTransactions.form;
  const { enqueueSnackbar } = useSnackbar();
  const queryClient = useQueryClient();
  const [form, setForm] = useState<ScheduleForm | null>(null);
  const [lines, setLines] = useState<ScheduleLines | null>(null);

  const { data: schedule } = useQuery({
    queryKey: ['recurringTransaction', scheduleId],
    queryFn: () => recurringTransactionServices.show(scheduleId),
  });

  useEffect(() => {
    if (schedule) {
      setForm(scheduleFormFromSchedule(schedule));
      setLines(scheduleLinesFromPayload(schedule.payload));
    }
  }, [schedule]);

  const save = useMutation({
    mutationFn: () => {
      const payload = schedule.payload;

      // The update endpoint takes the same shape as creation. The lines come
      // from the editor, or are sent back as stored when they cannot change.
      const edited = linesEditable && lines ? scheduleLinesToBody(type, lines) : {
        narration: payload.narration,
        header_ledger_id: payload.header_ledger_id,
        items: payload.items,
      };

      return recurringTransactionServices.update({
        id: scheduleId,
        body: {
          ...toSchedulePayload(form as ScheduleForm),
          ...edited,
          currency_id: payload.currency_id,
          exchange_rate: payload.exchange_rate,
          cost_centers: payload.cost_center_ids.map((id: number) => ({ id })),
        },
      });
    },
    onSuccess: (data: any) => {
      enqueueSnackbar(data.message ?? t.messages.updated, { variant: 'success' });
      queryClient.invalidateQueries({ queryKey: ['recurringTransactions'] });
      queryClient.invalidateQueries({ queryKey: ['recurringTransaction', scheduleId] });
      onClose();
    },
    onError: (error: any) => enqueueSnackbar(getErrorMessage(error), { variant: 'error' }),
  });

  const structureLocked = (schedule?.occurrences_count ?? 0) > 0;
  const type = schedule?.transaction_type as ScheduleTransactionType;
  // A total spread over periods is calculated from its lines, so once it has
  // posted they are history; the server refuses the change too.
  const linesEditable = !!schedule && !(structureLocked && schedule.amount_mode === 'total');

  const linesValid = !linesEditable || !lines || scheduleLinesAreValid(type, lines);

  return (
    <LedgerSelectProvider>
      <DialogTitle>{t.editTitle}</DialogTitle>
      <DialogContent>
        {!form || !lines ? (
          <Skeleton variant="rectangular" height={240} />
        ) : (
          <>
            {structureLocked && <Alert severity="info" sx={{ mb: 1 }}>{t.helper.locked}</Alert>}
            <RecurringScheduleFields form={form} setForm={setForm as React.Dispatch<React.SetStateAction<ScheduleForm>>} structureLocked={structureLocked} timezone={schedule?.timezone} />
            <Divider sx={{ my: 2 }} />
            {linesEditable ? (
              <>
                {structureLocked && <Alert severity="info" sx={{ mb: 1.5 }}>{t.lines.appliesLater}</Alert>}
                <RecurringLinesEditor type={type} value={lines} onChange={setLines} />
              </>
            ) : (
              <Alert severity="info">{t.lines.lockedTotal}</Alert>
            )}
          </>
        )}
      </DialogContent>
      <DialogActions>
        <Button size="small" onClick={onClose}>
          {t.buttons.cancel}
        </Button>
        <LoadingButton
          size="small"
          variant="contained"
          loading={save.isPending}
          disabled={!form || !lines || !isScheduleFormComplete(form) || !linesValid}
          onClick={() => save.mutate()}
        >
          {t.buttons.save}
        </LoadingButton>
      </DialogActions>
    </LedgerSelectProvider>
  );
};

export default RecurringTransactionEditDialogContent;
