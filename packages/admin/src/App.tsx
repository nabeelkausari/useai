import { BrowserRouter, Routes, Route } from 'react-router-dom';
import { AdminLayout } from '@/components/layout/admin-layout';
import { DashboardPage } from '@/pages/dashboard';
import { UsersPage } from '@/pages/users';
import { UserDetailPage } from '@/pages/users/[id]';
import { SessionsPage } from '@/pages/sessions';
import { MilestonesPage } from '@/pages/milestones';
import { FlaggedMilestonesPage } from '@/pages/milestones/flagged';
import { SyncsPage } from '@/pages/syncs';
import { LeaderboardPage } from '@/pages/leaderboard';
import { AnalyticsPage } from '@/pages/analytics';
import { ToolsAnalyticsPage } from '@/pages/analytics/tools';
import { LanguagesAnalyticsPage } from '@/pages/analytics/languages';
import { GrowthAnalyticsPage } from '@/pages/analytics/growth';
import { AlertsPage } from '@/pages/alerts';
import { SystemPage } from '@/pages/system';

export function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route element={<AdminLayout />}>
          <Route index element={<DashboardPage />} />
          <Route path="users" element={<UsersPage />} />
          <Route path="users/:id" element={<UserDetailPage />} />
          <Route path="sessions" element={<SessionsPage />} />
          <Route path="milestones" element={<MilestonesPage />} />
          <Route path="milestones/flagged" element={<FlaggedMilestonesPage />} />
          <Route path="syncs" element={<SyncsPage />} />
          <Route path="leaderboard" element={<LeaderboardPage />} />
          <Route path="analytics" element={<AnalyticsPage />} />
          <Route path="analytics/tools" element={<ToolsAnalyticsPage />} />
          <Route path="analytics/languages" element={<LanguagesAnalyticsPage />} />
          <Route path="analytics/growth" element={<GrowthAnalyticsPage />} />
          <Route path="alerts" element={<AlertsPage />} />
          <Route path="system" element={<SystemPage />} />
        </Route>
      </Routes>
    </BrowserRouter>
  );
}
