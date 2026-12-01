'use client';

import { LoadingButton } from '@mui/lab';
import {
  Alert,
  Button,
  DialogActions,
  DialogContent,
  DialogTitle,
  List,
  ListItem,
  ListItemText,
  Stack,
  Typography,
} from '@mui/material';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useSnackbar } from 'notistack';
import { useState } from 'react';
import humanResourcesServices from '../../../humanResourcesServices';

const getErrorMessage = async (error: any): Promise<string> => {
  const data = error?.response?.data;
  // Template download asks for a blob, so the JSON error arrives as a Blob.
  if (data instanceof Blob) {
    try {
      return JSON.parse(await data.text())?.message || 'Something went wrong';
    } catch {
      return 'Something went wrong';
    }
  }
  return data?.message || error?.message || 'Something went wrong';
};

/**
 * Download the standing-allowance Excel template, fill it for many employees,
 * and upload it back. Rows are validated individually; row-level problems are
 * listed so only those rows need fixing and re-uploading.
 */
const EmployeeAllowanceBulkUploadDialog = ({
  onClose,
}: {
  onClose: () => void;
}) => {
  const { enqueueSnackbar } = useSnackbar();
  const queryClient = useQueryClient();
  const [file, setFile] = useState<File | null>(null);
  const [result, setResult] = useState<any | null>(null);

  const { mutate: download, isPending: isDownloading } = useMutation({
    mutationFn: humanResourcesServices.downloadEmployeeAllowancesTemplate,
    onSuccess: (blob: Blob) => {
      const url = window.URL.createObjectURL(blob);
      const anchor = document.createElement('a');
      anchor.href = url;
      anchor.download = 'employee-allowances-template.xlsx';
      anchor.click();
      window.URL.revokeObjectURL(url);
    },
    onError: async (error: any) =>
      enqueueSnackbar(await getErrorMessage(error), { variant: 'error' }),
  });

  const { mutate: upload, isPending: isUploading } = useMutation({
    mutationFn: humanResourcesServices.importEmployeeAllowancesExcel,
    onSuccess: (response: any) => {
      setResult(response);
      queryClient.invalidateQueries({ queryKey: ['employeeAllowances'] });
    },
    onError: async (error: any) =>
      enqueueSnackbar(await getErrorMessage(error), { variant: 'error' }),
  });

  const handleUpload = () => {
    if (!file) return;
    const formData = new FormData();
    formData.append('allowances_excel', file);
    upload(formData as any);
  };

  return (
    <>
      <DialogTitle>Bulk Upload Allowances</DialogTitle>
      <DialogContent>
        <Stack spacing={2} sx={{ pt: 1 }}>
          <Typography variant='body2' color='text.secondary'>
            Download the template, add one row per employee per allowance type
            with its amount and effective dates, then upload it here.
          </Typography>
          <div>
            <LoadingButton
              variant='outlined'
              size='small'
              loading={isDownloading}
              onClick={() => download()}
            >
              Download Template
            </LoadingButton>
          </div>
          <div>
            <Button variant='outlined' size='small' component='label'>
              {file ? file.name : 'Select Excel file'}
              <input
                hidden
                type='file'
                accept='.xlsx,.xls'
                onChange={(e) => {
                  setFile(e.target.files?.[0] ?? null);
                  setResult(null);
                }}
              />
            </Button>
          </div>
          {result && (
            <>
              <Alert severity={result.errors?.length ? 'warning' : 'success'}>
                {result.message}
              </Alert>
              {result.errors?.length > 0 && (
                <List dense sx={{ maxHeight: 240, overflow: 'auto' }}>
                  {result.errors.map((item: any, index: number) => (
                    <ListItem key={index} disableGutters>
                      <ListItemText
                        primary={`Row ${item.row}: ${item.error}`}
                      />
                    </ListItem>
                  ))}
                </List>
              )}
            </>
          )}
        </Stack>
      </DialogContent>
      <DialogActions>
        <Button size='small' onClick={onClose}>
          Close
        </Button>
        <LoadingButton
          size='small'
          variant='contained'
          disabled={!file}
          loading={isUploading}
          onClick={handleUpload}
        >
          Upload
        </LoadingButton>
      </DialogActions>
    </>
  );
};

export default EmployeeAllowanceBulkUploadDialog;
