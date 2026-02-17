import { useEffect, useMemo, useState } from 'react';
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
import { TabBar } from './components/TabBar';
import { Filter } from 'lucide-react';
import type { SessionSeal, Milestone } from './lib/api';
import type { Filters } from './store';

function SessionsTab({
  filteredSessions,
  filteredMilestones,
  filters,
  onFilterChange,
}: {
  filteredSessions: SessionSeal[];
  filteredMilestones: Milestone[];
  filters: Filters;
  onFilterChange: (key: keyof Filters, value: string) => void;
}) {
  const [showFilters, setShowFilters] = useState(false);
  const hasActiveFilter = filters.client !== 'all' || filters.language !== 'all' || filters.project !== 'all';

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between px-1">
        <h2 className="text-sm font-bold text-text-muted uppercase tracking-widest">
          Activity Feed
        </h2>
        <div className="flex items-center gap-2">
          <span className="text-[10px] text-text-muted font-mono bg-bg-surface-2 px-2 py-0.5 rounded">
            {filteredSessions.length} Sessions
          </span>
          <button
            onClick={() => setShowFilters((v) => !v)}
            className={`p-1.5 rounded-md border transition-all duration-200 ${
              showFilters || hasActiveFilter
                ? 'bg-accent/10 border-accent/30 text-accent'
                : 'bg-bg-surface-1 border-border/50 text-text-muted hover:text-text-primary hover:border-text-muted/50'
            }`}
          >
            <Filter className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {showFilters && (
        <FilterChips
          sessions={filteredSessions}
          filters={filters}
          onFilterChange={onFilterChange}
        />
      )}

      <SessionList
        sessions={filteredSessions}
        milestones={filteredMilestones}
        filters={filters}
      />
    </div>
  );
}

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
    activeTab,
    loadAll,
    loadHealth,
    setTimeTravelTime,
    setTimeScale,
    setFilter,
    setActiveTab,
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
      <div className="max-w-[1000px] mx-auto px-6 py-6">
        <Header health={health} timeContextLabel={timeContextLabel} />

        <div className="space-y-1">
          {/* Persistent top section */}
          <TimeTravelPanel
            value={timeTravelTime}
            onChange={setTimeTravelTime}
            scale={timeScale}
            onScaleChange={setTimeScale}
            sessions={sessions}
            milestones={milestones}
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

          {/* Tab navigation */}
          <TabBar activeTab={activeTab} onTabChange={setActiveTab} />

          {/* Tab content */}
          {activeTab === 'sessions' && (
            <SessionsTab
              filteredSessions={filteredSessions}
              filteredMilestones={filteredMilestones}
              filters={filters}
              onFilterChange={setFilter}
            />
          )}

          {activeTab === 'insights' && (
            <div className="space-y-4 pt-2">
              <DailyRecap
                sessions={filteredSessions}
                milestones={filteredMilestones}
                isLive={isLive}
                windowStart={windowStart}
                windowEnd={windowEnd}
              />

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <EvaluationSummary sessions={filteredSessions} />
                <SkillRadar
                  sessions={filteredSessions}
                  milestones={filteredMilestones}
                  streak={stats.currentStreak}
                />
              </div>

              <TaskTypeBreakdown byTaskType={stats.byTaskType} />

              <ActivityStrip
                sessions={sessions}
                timeScale={timeScale}
                effectiveTime={effectiveTime}
                isLive={isLive}
                onDayClick={handleDayClick}
                highlightDate={highlightDate}
              />

              <RecentMilestones milestones={filteredMilestones} />

              <SummaryChips stats={stats} />
            </div>
          )}

          <SyncFooter config={config} onRefresh={loadAll} />
        </div>
      </div>
    </div>
  );
}
