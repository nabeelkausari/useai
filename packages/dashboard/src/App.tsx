import { useEffect, useMemo } from 'react';
import { useDashboardStore, SCALE_MS } from './store';
import { computeStats, filterSessionsByWindow, filterMilestonesByWindow, getTimeContextLabel } from './lib/stats';
import { Header } from './components/Header';
import { StatsBar } from './components/StatsBar';
import { SummaryChips } from './components/SummaryChips';
import { TaskTypeBreakdown } from './components/TaskTypeBreakdown';
import { FilterChips } from './components/FilterChips';
import { SessionList } from './components/SessionList';
import { ActivityStrip } from './components/ActivityStrip';
import { SyncFooter } from './components/SyncFooter';
import { TimeTravelPanel } from './components/TimeTravel/TimeTravelPanel';
import { DailyRecap } from './components/DailyRecap';
import { EvaluationSummary } from './components/EvaluationSummary';
import { SkillRadar } from './components/SkillRadar';
import { RecentMilestones } from './components/RecentMilestones';

export function App() {
  const {
    sessions,
    milestones,
    config,
    health,
    loading,
    timeTravelTime,
    timeScale,
    filters,
    loadAll,
    loadHealth,
    setTimeTravelTime,
    setTimeScale,
    setFilter,
  } = useDashboardStore();

  // Load data on mount
  useEffect(() => {
    loadAll();
    loadHealth();
  }, [loadAll, loadHealth]);

  // Auto-refresh every 30s when live; health polling every 30s always
  useEffect(() => {
    const healthInterval = setInterval(loadHealth, 30000);
    if (timeTravelTime !== null) return () => clearInterval(healthInterval);
    const dataInterval = setInterval(loadAll, 30000);
    return () => {
      clearInterval(healthInterval);
      clearInterval(dataInterval);
    };
  }, [timeTravelTime, loadAll, loadHealth]);

  const isLive = timeTravelTime === null;

  // Compute visible window for time machine
  const effectiveTime = timeTravelTime ?? Date.now();
  const windowHalf = SCALE_MS[timeScale] / 2;
  const windowStart = effectiveTime - windowHalf;
  const windowEnd = effectiveTime + windowHalf;

  // CRITICAL FIX: Always apply time window filtering, even in live mode
  const filteredSessions = useMemo(
    () => filterSessionsByWindow(sessions, windowStart, windowEnd),
    [sessions, windowStart, windowEnd],
  );

  const filteredMilestones = useMemo(
    () => filterMilestonesByWindow(milestones, windowStart, windowEnd),
    [milestones, windowStart, windowEnd],
  );

  // Compute stats from filtered data
  const stats = useMemo(() => computeStats(filteredSessions, filteredMilestones), [filteredSessions, filteredMilestones]);

  // Time context label for header
  const timeContextLabel = useMemo(
    () => getTimeContextLabel(windowStart, windowEnd, isLive),
    [windowStart, windowEnd, isLive],
  );

  // Highlight date for activity strip
  const highlightDate = useMemo(() => {
    if (isLive) return undefined;
    return new Date(effectiveTime).toISOString().slice(0, 10);
  }, [isLive, effectiveTime]);

  const handleDayClick = (date: string) => {
    const midday = new Date(`${date}T12:00:00`).getTime();
    setTimeTravelTime(midday);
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
    <div className="min-h-screen bg-bg-base selection:bg-accent/30 selection:text-text-primary">
      <div className="max-w-[1000px] mx-auto px-6 py-10">
        <Header health={health} timeContextLabel={timeContextLabel} />

        <div className="space-y-1">
          <TimeTravelPanel
            value={timeTravelTime}
            onChange={setTimeTravelTime}
            scale={timeScale}
            onScaleChange={setTimeScale}
            sessions={sessions}
            milestones={milestones}
          />

          <DailyRecap
            sessions={filteredSessions}
            milestones={filteredMilestones}
            isLive={isLive}
            windowStart={windowStart}
            windowEnd={windowEnd}
          />

          <StatsBar
            totalHours={stats.totalHours}
            totalSessions={stats.totalSessions}
            currentStreak={stats.currentStreak}
            filesTouched={stats.filesTouched}
            featuresShipped={stats.featuresShipped}
            bugsFixed={stats.bugsFixed}
            complexSolved={stats.complexSolved}
          />

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mt-4">
            <EvaluationSummary sessions={filteredSessions} />
            <SkillRadar
              sessions={filteredSessions}
              milestones={filteredMilestones}
              streak={stats.currentStreak}
            />
          </div>

          <RecentMilestones milestones={filteredMilestones} />

          <div className="grid grid-cols-1 lg:grid-cols-1 gap-8">
            <div>
              <SummaryChips stats={stats} />

              <TaskTypeBreakdown byTaskType={stats.byTaskType} />

              <FilterChips
                sessions={filteredSessions}
                filters={filters}
                onFilterChange={setFilter}
              />

              <div className="space-y-4">
                <div className="flex items-center justify-between px-1">
                  <h2 className="text-sm font-bold text-text-muted uppercase tracking-widest">
                    Activity Feed
                  </h2>
                  <span className="text-[10px] text-text-muted font-mono bg-bg-surface-2 px-2 py-0.5 rounded">
                    {filteredSessions.length} Sessions
                  </span>
                </div>
                
                <SessionList
                  sessions={filteredSessions}
                  milestones={filteredMilestones}
                  filters={filters}
                />
              </div>
            </div>
          </div>

          <div className="mt-12">
            <ActivityStrip
              sessions={sessions}
              timeScale={timeScale}
              effectiveTime={effectiveTime}
              isLive={isLive}
              onDayClick={handleDayClick}
              highlightDate={highlightDate}
            />
          </div>

          <SyncFooter config={config} onRefresh={loadAll} />
        </div>
      </div>
    </div>
  );
}
