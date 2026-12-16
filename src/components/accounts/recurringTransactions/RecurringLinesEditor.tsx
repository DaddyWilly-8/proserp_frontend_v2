import { useDictionary } from '@/app/[lang]/contexts/DictionaryContext';
import { Add, DeleteOutline } from '@mui/icons-material';
import { Button, Grid, IconButton, Paper, Stack, TextField, Tooltip, Typography } from '@mui/material';
import React from 'react';
import LedgerSelect from '../ledgers/forms/LedgerSelect';
import {
  emptyScheduleLine,
  hasHeaderLedger,
  lineErrors,
  LedgerStub,
  pickedSides,
  ScheduleLine,
  ScheduleLines,
  ScheduleTransactionType,
} from './recurring-utils';

// Same ledger choices each transaction type's own form offers; a journal
// voucher takes any ledger.
const HEADER_GROUPS: Record<ScheduleTransactionType, string[]> = {
  journal_voucher: [],
  payment: ['Current Assets', 'Current Liabilities', 'Cash and Cash Equivalents', 'Banks', 'Accounts Payable', 'Accounts Receivable'],
  receipt: ['Current Assets', 'Current Liabilities'],
  fund_transfer: ['Cash and cash equivalents'],
};
const DEBIT_GROUPS: Record<ScheduleTransactionType, string[]> = {
  journal_voucher: [],
  payment: ['Assets', 'Expenses', 'Liabilities', 'Capital'],
  receipt: [],
  fund_transfer: ['Cash and cash equivalents', 'Current Assets'],
};
const CREDIT_GROUPS: Record<ScheduleTransactionType, string[]> = {
  journal_voucher: [],
  payment: [],
  receipt: ['Accounts Receivable', 'Accounts Payable', 'Capital', 'Current Assets', 'Liabilities'],
  fund_transfer: [],
};

const money = (amount: number) => amount.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

interface RecurringLinesEditorProps {
  type: ScheduleTransactionType;
  value: ScheduleLines;
  onChange: (value: ScheduleLines) => void;
}

const asStub = (selected: any): LedgerStub => {
  const ledger = Array.isArray(selected) ? selected[0] : selected;
  return ledger ? { id: ledger.id, name: ledger.name } : null;
};

// Edits what each posting contains: the narration, the bank/source ledger at
// the top, and every line's ledger, amount and description. Stacks on phones;
// the ledgers and the amount sit side by side from tablet width up.
const RecurringLinesEditor: React.FC<RecurringLinesEditorProps> = ({ type, value, onChange }) => {
  const t = useDictionary().recurringTransactions.form.lines;
  const sides = pickedSides(type);
  const total = value.lines.reduce((sum, line) => sum + (Number(line.amount) || 0), 0);

  const headerLabel = type === 'receipt' ? t.receivedInto : type === 'fund_transfer' ? t.transferredFrom : t.paidFrom;
  const debitLabel = type === 'payment' ? t.payTo : type === 'fund_transfer' ? t.transferTo : t.debit;
  const creditLabel = type === 'receipt' ? t.receiveFrom : t.credit;

  const updateLine = (key: string, changes: Partial<ScheduleLine>) =>
    onChange({ ...value, lines: value.lines.map((line) => (line.key === key ? { ...line, ...changes } : line)) });

  const required = (flag: string | null) => (flag ? t.required : undefined);

  return (
    <Stack spacing={1.5}>
      <TextField
        fullWidth
        size="small"
        multiline
        minRows={1}
        label={t.narration}
        value={value.narration}
        error={!value.narration.trim()}
        helperText={!value.narration.trim() ? t.required : undefined}
        onChange={(e) => onChange({ ...value, narration: e.target.value })}
        slotProps={{ htmlInput: { maxLength: 500 } }}
      />

      {hasHeaderLedger(type) && (
        <LedgerSelect
          label={headerLabel}
          defaultValue={value.header as any}
          allowedGroups={HEADER_GROUPS[type]}
          frontError={!value.header ? { message: t.required } : null}
          onChange={(selected: any) => onChange({ ...value, header: asStub(selected) })}
        />
      )}

      <Typography variant="subtitle2" sx={{ pt: 0.5 }}>
        {t.title}
      </Typography>

      {value.lines.map((line, index) => {
        const errors = lineErrors(type, value, line);
        const sameMessage = errors.same ? t.sameLedger : undefined;

        return (
          <Paper key={line.key} variant="outlined" sx={{ p: { xs: 1, sm: 1.5 } }}>
            <Stack direction="row" alignItems="center" justifyContent="space-between" sx={{ mb: 1 }}>
              <Typography variant="body2" color="text.secondary">
                {t.line.replace('{n}', String(index + 1))}
              </Typography>
              <Tooltip title={t.removeLine}>
                <span>
                  <IconButton
                    size="small"
                    aria-label={t.removeLine}
                    disabled={value.lines.length === 1}
                    onClick={() => onChange({ ...value, lines: value.lines.filter((item) => item.key !== line.key) })}
                  >
                    <DeleteOutline fontSize="small" />
                  </IconButton>
                </span>
              </Tooltip>
            </Stack>

            <Grid container columnSpacing={1.5} rowSpacing={1.5}>
              {sides.debit && (
                <Grid size={{ xs: 12, sm: sides.credit ? 6 : 8 }}>
                  <LedgerSelect
                    label={debitLabel}
                    defaultValue={line.debit as any}
                    allowedGroups={DEBIT_GROUPS[type]}
                    frontError={errors.debit || errors.same ? { message: sameMessage ?? t.required } : null}
                    onChange={(selected: any) => updateLine(line.key, { debit: asStub(selected) })}
                  />
                </Grid>
              )}
              {sides.credit && (
                <Grid size={{ xs: 12, sm: sides.debit ? 6 : 8 }}>
                  <LedgerSelect
                    label={creditLabel}
                    defaultValue={line.credit as any}
                    allowedGroups={CREDIT_GROUPS[type]}
                    frontError={errors.credit || errors.same ? { message: sameMessage ?? t.required } : null}
                    onChange={(selected: any) => updateLine(line.key, { credit: asStub(selected) })}
                  />
                </Grid>
              )}
              <Grid size={{ xs: 12, sm: sides.debit && sides.credit ? 4 : 4 }}>
                <TextField
                  fullWidth
                  size="small"
                  type="number"
                  label={t.amount}
                  value={line.amount}
                  error={!!errors.amount}
                  helperText={errors.amount ? t.amountRequired : undefined}
                  onChange={(e) => updateLine(line.key, { amount: e.target.value })}
                  slotProps={{ htmlInput: { min: 0, step: 'any', inputMode: 'decimal' } }}
                />
              </Grid>
              <Grid size={{ xs: 12, sm: sides.debit && sides.credit ? 8 : 12 }}>
                <TextField
                  fullWidth
                  size="small"
                  label={t.description}
                  value={line.description}
                  error={!!errors.description}
                  helperText={required(errors.description)}
                  onChange={(e) => updateLine(line.key, { description: e.target.value })}
                />
              </Grid>
            </Grid>
          </Paper>
        );
      })}

      <Stack direction="row" alignItems="center" justifyContent="space-between" flexWrap="wrap" rowGap={1}>
        <Button size="small" startIcon={<Add />} onClick={() => onChange({ ...value, lines: [...value.lines, emptyScheduleLine()] })}>
          {t.addLine}
        </Button>
        <Typography variant="body2" sx={{ fontVariantNumeric: 'tabular-nums' }}>
          {t.total}: <strong>{money(total)}</strong>
        </Typography>
      </Stack>
    </Stack>
  );
};

export default RecurringLinesEditor;
