// Realtime pushes keep these numbers live; the interval is only a safety net
// so a missed event can never leave a home-screen stat frozen. React Query
// pauses it while the tab is in the background.
export const STATS_REFETCH_MS = 60_000;
