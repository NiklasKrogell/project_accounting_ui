import type { ReactNode } from 'react';
import { Box, Card, CardContent, Typography } from '@mui/material';

interface Props {
  // The card's heading (h2 under the page's h1). Left out, the card has none.
  title?: ReactNode;
  // Controls shown on the right of the heading, such as a toggle.
  action?: ReactNode;
  // Accessible name of the card's region, for a card without a visible title
  // or to tell cards apart in tests.
  ariaLabel?: string;
  children?: ReactNode;
}

// One part of the dashboard grid. The card fills the grid cell it sits in and
// its content fills the card, so the parts of a column line up whatever they
// hold.
export function DashboardCard({ title, action, ariaLabel, children }: Props) {
  return (
    <Card
      component="section"
      aria-label={ariaLabel}
      sx={{ height: '100%', display: 'flex', flexDirection: 'column', minWidth: 0 }}
    >
      <CardContent
        sx={{
          flexGrow: 1,
          display: 'flex',
          flexDirection: 'column',
          gap: 2,
          minHeight: 0,
          '&:last-child': { pb: 2 },
        }}
      >
        {(title || action) && (
          <Box
            sx={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 2,
              flexWrap: 'wrap',
            }}
          >
            {title && (
              <Typography variant="h6" component="h2">
                {title}
              </Typography>
            )}
            {action}
          </Box>
        )}
        <Box sx={{ flexGrow: 1, minHeight: 0, display: 'flex', flexDirection: 'column' }}>
          {children}
        </Box>
      </CardContent>
    </Card>
  );
}
