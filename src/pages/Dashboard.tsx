import { Box } from '@mui/material';
import { DashboardCard } from '../components/Dashboard/DashboardCard';
import { CashFlowForecastCard } from '../components/Dashboard/CashFlowForecastCard';

// The four parts of the side columns, empty until their content is decided.
const SIDE_PARTS = [
  { area: 'l1', label: 'left-top' },
  { area: 'l2', label: 'left-bottom' },
  { area: 'r1', label: 'right-top' },
  { area: 'r2', label: 'right-bottom' },
] as const;

// The landing page (/): three columns, the cash flow forecast in the wider
// middle one and two parts in each side column. It fills the area under the
// tabs (WINDOW_FILLING_PATHS) without scrolling the window. On a medium
// screen the forecast takes the first row and the side parts go two by two
// under it; only a narrow one, a single column, scrolls (inside the page).
export default function Dashboard() {
  return (
    <Box
      sx={{
        flexGrow: 1,
        minWidth: 0,
        minHeight: 0,
        overflow: 'auto',
        p: 2,
        display: 'grid',
        gap: 2,
        gridTemplateColumns: {
          xs: 'minmax(0, 1fr)',
          md: 'repeat(2, minmax(0, 1fr))',
          lg: 'minmax(0, 1fr) minmax(0, 2fr) minmax(0, 1fr)',
        },
        gridTemplateRows: {
          xs: 'minmax(420px, auto) repeat(4, minmax(160px, auto))',
          md: 'minmax(0, 2fr) minmax(0, 1fr) minmax(0, 1fr)',
          lg: 'minmax(0, 1fr) minmax(0, 1fr)',
        },
        gridTemplateAreas: {
          xs: '"chart" "l1" "l2" "r1" "r2"',
          md: '"chart chart" "l1 r1" "l2 r2"',
          lg: '"l1 chart r1" "l2 chart r2"',
        },
      }}
    >
      <Box sx={{ gridArea: 'chart', minHeight: 0 }}>
        <CashFlowForecastCard />
      </Box>
      {SIDE_PARTS.map((part) => (
        <Box key={part.area} sx={{ gridArea: part.area, minHeight: 0 }}>
          <DashboardCard ariaLabel={part.label} />
        </Box>
      ))}
    </Box>
  );
}
