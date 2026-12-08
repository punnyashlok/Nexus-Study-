/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { AcademicProvider, useAcademic } from '@/src/context/AcademicContext';
import { OnboardingWizard } from '@/src/components/OnboardingWizard';
import { AppShell } from '@/src/components/AppShell';
import { KnowledgeUniverseView } from '@/src/components/universe/KnowledgeUniverseView';
import { SyllabusManagerView } from '@/src/components/syllabus/SyllabusManagerView';
import { StudyPlannerView } from '@/src/components/planner/StudyPlannerView';
import { RevisionCentreView } from '@/src/components/revision/RevisionCentreView';
import { FocusSessionView } from '@/src/components/focus/FocusSessionView';
import { AnalyticsView } from '@/src/components/analytics/AnalyticsView';
import { LearningLibraryView } from '@/src/components/library/LearningLibraryView';
import { AchievementsView } from '@/src/components/achievements/AchievementsView';
import { SettingsView } from '@/src/components/settings/SettingsView';

const NexusWorkspaceRouter: React.FC = () => {
  const { loading, error, profile, activeSection, reloadAll } = useAcademic();

  if (loading) {
    return (
      <div className="h-screen w-screen bg-[#09090B] text-zinc-300 flex items-center justify-center">
        <div className="text-center space-y-2">
          <div className="text-sm font-display font-semibold text-white">NEXUS STUDY</div>
          <div className="text-xs font-mono text-zinc-500">
            Initializing local IndexedDB knowledge graph...
          </div>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="h-screen w-screen bg-[#09090B] text-zinc-200 flex items-center justify-center p-6">
        <div className="max-w-md border border-rose-500/30 bg-[#111114] rounded-lg p-6 space-y-3">
          <h2 className="text-sm font-semibold text-white">Workspace Storage Error</h2>
          <p className="text-xs text-rose-300">{error}</p>
          <button
            type="button"
            onClick={() => reloadAll()}
            className="px-4 py-2 rounded-md bg-zinc-100 hover:bg-white text-xs font-semibold text-zinc-950"
          >
            Retry Loading
          </button>
        </div>
      </div>
    );
  }

  if (!profile || !profile.onboardingCompleted) {
    return <OnboardingWizard />;
  }

  return (
    <AppShell>
      {activeSection === 'universe' && <KnowledgeUniverseView />}
      {activeSection === 'syllabus' && <SyllabusManagerView />}
      {activeSection === 'planner' && <StudyPlannerView />}
      {activeSection === 'revision' && <RevisionCentreView />}
      {activeSection === 'focus' && <FocusSessionView />}
      {activeSection === 'analytics' && <AnalyticsView />}
      {activeSection === 'library' && <LearningLibraryView />}
      {activeSection === 'achievements' && <AchievementsView />}
      {activeSection === 'settings' && <SettingsView />}
    </AppShell>
  );
};

export default function App() {
  return (
    <AcademicProvider>
      <NexusWorkspaceRouter />
    </AcademicProvider>
  );
}
