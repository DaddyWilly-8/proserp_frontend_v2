'use client';

import { useEffect, useState } from 'react';
import { Box, CardHeader, alpha } from '@mui/material';
import dayjs from 'dayjs';

export interface AnnouncementBannerProps {
  /** Stable key, kept for consumers that still pass it (unused internally
   * now that the banner can't be dismissed - date range alone decides
   * whether it shows). */
  id: string;
  /** Small glyph/emoji shown in a soft circle to the left of the title. */
  icon?: React.ReactNode;
  /** Bold headline shown next to the icon. */
  title?: React.ReactNode;
  /** Body copy, shown below the title in muted text. */
  message: React.ReactNode;
  /** ISO date (YYYY-MM-DD); banner shows from the start of this day. */
  startDate: string;
  /** ISO date (YYYY-MM-DD); banner shows through the end of this day. */
  endDate: string;
}

export function AnnouncementBanner({
  icon,
  title,
  message,
  startDate,
  endDate,
}: AnnouncementBannerProps) {
  const [visible, setVisible] = useState(false); // default hidden until checked client-side

  useEffect(() => {
    const inRange =
      dayjs().isAfter(dayjs(startDate).startOf('day')) &&
      dayjs().isBefore(dayjs(endDate).endOf('day'));
    setVisible(inRange);
  }, [startDate, endDate]);

  if (!visible) return null;

  return (
    <Box
      sx={(theme) => ({
        my: 2,
        borderRadius: 2,
        border: `1px solid ${alpha(theme.palette.primary.main, 0.35)}`,
      })}
    >
      <CardHeader
        avatar={
          icon && (
            <Box
              sx={(theme) => ({
                width: 40,
                height: 40,
                flexShrink: 0,
                borderRadius: '50%',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                fontSize: 20,
                lineHeight: 1,
                backgroundColor: alpha(theme.palette.primary.main, 0.2),
              })}
            >
              {icon}
            </Box>
          )
        }
        title={title}
        titleTypographyProps={{ variant: 'h5' }}
        subheader={message}
        subheaderTypographyProps={{ sx: { fontWeight: 500 } }}
      />
    </Box>
  );
}
