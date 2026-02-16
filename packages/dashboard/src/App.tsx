import { useEffect, useMemo } from 'react';
import { useDashboardStore, SCALE_MS } from './store';
import { computeStats, filterSessionsByWindow, filterMilestonesByWindow, getDailyActivity } from './lib/stats';
import { TOOL_DISPLAY_NAMES } from './lib/constants';
import { StatsRow } from './components/StatsRow';
import { BarChart } from './components/BarChart';
import { ActivityChart } from './components/ActivityChart';
import { MilestoneList } from './components/MilestoneList';
import { SyncSection } from './components/SyncSection';
import { TimeTravelPanel } from './components/TimeTravel/TimeTravelPanel';

export function App() {
  const {
    sessions,
    milestones,
    config,
    loading,
    timeTravelTime,
    timeScale,
    filters,
    loadAll,
    setTimeTravelTime,
    setTimeScale,
    setFilter,
  } = useDashboardStore();

  // Load data on mount
  useEffect(() => {
    loadAll();
  }, [loadAll]);

  // Auto-refresh every 30s when live
  useEffect(() => {
    if (timeTravelTime !== null) return;
    const interval = setInterval(loadAll, 30000);
    return () => clearInterval(interval);
  }, [timeTravelTime, loadAll]);

  const isLive = timeTravelTime === null;

  // Compute visible window for time machine
  const effectiveTime = timeTravelTime ?? Date.now();
  const windowHalf = SCALE_MS[timeScale] / 2;
  const windowStart = effectiveTime - windowHalf;
  const windowEnd = effectiveTime + windowHalf;

  // Filter data by time window when in history mode
  const filteredSessions = useMemo(
    () => (isLive ? sessions : filterSessionsByWindow(sessions, windowStart, windowEnd)),
    [sessions, isLive, windowStart, windowEnd],
  );

  const filteredMilestones = useMemo(
    () => (isLive ? milestones : filterMilestonesByWindow(milestones, windowStart, windowEnd)),
    [milestones, isLive, windowStart, windowEnd],
  );

  // Compute stats from filtered data
  const stats = useMemo(() => computeStats(filteredSessions), [filteredSessions]);

  // Daily activity (always from full data, last 30 days)
  const dailyActivity = useMemo(() => getDailyActivity(sessions, 30), [sessions]);

  // Highlight date for activity chart
  const highlightDate = useMemo(() => {
    if (isLive) return undefined;
    return new Date(effectiveTime).toISOString().slice(0, 10);
  }, [isLive, effectiveTime]);

  // Prettify client names in bar chart data
  const prettyClientData = useMemo(() => {
    const result: Record<string, number> = {};
    for (const [key, val] of Object.entries(stats.byClient)) {
      const name = TOOL_DISPLAY_NAMES[key] ?? key;
      result[name] = (result[name] ?? 0) + val;
    }
    return result;
  }, [stats.byClient]);

  const handleDayClick = (date: string) => {
    const midday = new Date(`${date}T12:00:00`).getTime();
    setTimeTravelTime(midday);
    // Switch to 24h scale for day view
    setTimeScale('24h');
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-text-muted text-sm">Loading...</div>
      </div>
    );
  }

  return (
    <div className="max-w-[960px] mx-auto px-4 py-6">
      {/* Header */}
      <div className="mb-6">
        <h1 className="font-mono text-2xl font-bold text-accent tracking-tight">
          UseAI
        </h1>
        <div className="text-text-muted text-sm mt-0.5">Local Dashboard</div>
      </div>

      {/* Time Machine */}
      <TimeTravelPanel
        value={timeTravelTime}
        onChange={setTimeTravelTime}
        scale={timeScale}
        onScaleChange={setTimeScale}
        sessions={sessions}
        milestones={milestones}
      />

      {/* Stats */}
      <StatsRow
        totalHours={stats.totalHours}
        totalSessions={stats.totalSessions}
        currentStreak={stats.currentStreak}
        filesTouched={stats.filesTouched}
      />

      {/* Bar Charts */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-2">
        {Object.keys(prettyClientData).length > 0 && (
          <BarChart title="Tools / Clients" data={prettyClientData} />
        )}
        {Object.keys(stats.byLanguage).length > 0 && (
          <BarChart title="Languages" data={stats.byLanguage} color="#5a9fd4" />
        )}
        {Object.keys(stats.byTaskType).length > 0 && (
          <BarChart title="Task Types" data={stats.byTaskType} color="#a78bfa" />
        )}
        {Object.keys(stats.byProject).length > 0 && (
          <BarChart title="Projects" data={stats.byProject} color="#4ade80" />
        )}
      </div>

      {/* Activity Chart */}
      <ActivityChart
        data={dailyActivity}
        onDayClick={handleDayClick}
        highlightDate={highlightDate}
      />

      {/* Milestones */}
      <MilestoneList
        sessions={filteredSessions}
        milestones={filteredMilestones}
        filters={filters}
        onFilterChange={setFilter}
      />

      {/* Sync */}
      <SyncSection config={config} onRefresh={loadAll} />
    </div>
  );
}
