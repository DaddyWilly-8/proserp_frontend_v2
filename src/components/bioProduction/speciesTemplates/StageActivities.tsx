'use client'

import React from 'react';
import { AddOutlined, DeleteOutlined } from '@mui/icons-material';
import { Box, Button, Grid, IconButton, Stack, TextField, Tooltip, Typography } from '@mui/material';
import { Control, Controller, FieldErrors, UseFormRegister, useFieldArray } from 'react-hook-form';
import { useDictionary } from '@/app/[lang]/contexts/DictionaryContext';
import BioMultiSelect from '../BioMultiSelect';
import InfoHint from '../InfoHint';

/**
 * The recurring work a stage calls for, such as a net change every 21 days. A batch on the stage is flagged on the
 * dashboard when one is late; the work is logged from Daily Records, Activities.
 */
const StageActivities = ({ control, register, errors, index }: { control: Control<any>; register: UseFormRegister<any>; errors: FieldErrors<any>; index: number }) => {
  const dictionary = useDictionary();
  const text = dictionary.bioProduction.speciesTemplates;
  const unitTypes = dictionary.bioProduction.productionUnits.types as Record<string, string>;
  const { fields, append, remove } = useFieldArray({ control, name: `stages.${index}.activities` });
  const own = (errors as any)?.stages?.[index]?.activities;

  return (
    <Box mt={1}>
      <Stack direction='row' alignItems='center' spacing={0.5}>
        <Typography variant='overline' color='text.secondary' sx={{ letterSpacing: 1 }}>{text.labels.activities}</Typography>
        <InfoHint text={text.help.activities} />
      </Stack>
      {fields.map((field, activityIndex) => (
        <Grid container spacing={1} key={field.id} alignItems='flex-start' mt={0.5}>
          <Grid size={{ xs: 12, md: 3.5 }}>
            <TextField
              size='small'
              fullWidth
              label={text.labels.activityName}
              error={!!own?.[activityIndex]?.name}
              helperText={own?.[activityIndex]?.name?.message}
              {...register(`stages.${index}.activities.${activityIndex}.name`)}
            />
          </Grid>
          <Grid size={{ xs: 6, md: 2 }}>
            <TextField
              size='small'
              fullWidth
              type='number'
              label={text.labels.everyDays}
              slotProps={{ htmlInput: { min: 1, step: 1 } }}
              error={!!own?.[activityIndex]?.frequency_days}
              helperText={own?.[activityIndex]?.frequency_days?.message}
              {...register(`stages.${index}.activities.${activityIndex}.frequency_days`)}
            />
          </Grid>
          <Grid size={{ xs: 6, md: 2 }}>
            <TextField
              size='small'
              fullWidth
              type='number'
              label={text.labels.graceDays}
              slotProps={{ htmlInput: { min: 0, step: 1 } }}
              error={!!own?.[activityIndex]?.grace_days}
              helperText={own?.[activityIndex]?.grace_days?.message}
              {...register(`stages.${index}.activities.${activityIndex}.grace_days`)}
            />
          </Grid>
          <Grid size={{ xs: 10, md: 3.5 }}>
            <Controller
              name={`stages.${index}.activities.${activityIndex}.unit_types`}
              control={control}
              render={({ field: typeField }) => (
                <BioMultiSelect
                  label={text.labels.appliesTo}
                  options={Object.entries(unitTypes).map(([value, label]) => ({ value, label }))}
                  value={typeField.value ?? []}
                  onChange={typeField.onChange}
                  helperText={(typeField.value ?? []).length === 0 ? text.labels.allUnits : undefined}
                />
              )}
            />
          </Grid>
          <Grid size={{ xs: 2, md: 1 }} textAlign='end'>
            <Tooltip title={text.buttons.removeActivity}>
              <IconButton size='small' color='error' onClick={() => remove(activityIndex)}><DeleteOutlined fontSize='small' /></IconButton>
            </Tooltip>
          </Grid>
        </Grid>
      ))}
      <Button size='small' startIcon={<AddOutlined />} onClick={() => append({ name: '', frequency_days: '', grace_days: 0, unit_types: [] })} sx={{ mt: 0.5 }}>
        {text.buttons.addActivity}
      </Button>
    </Box>
  );
};

export default StageActivities;
