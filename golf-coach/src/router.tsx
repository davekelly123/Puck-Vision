import { createBrowserRouter } from 'react-router-dom';
import { AppLayout } from './components/layout/AppLayout';
import { HomePage } from './features/home/HomePage';
import { CaddieHome } from './features/caddie/CaddieHome';
import { StartRound } from './features/caddie/StartRound';
import { ActiveRound } from './features/caddie/ActiveRound';
import { TrainerHome } from './features/trainer/TrainerHome';
import { StatsOverview } from './features/stats/StatsOverview';
import { RoundsList } from './features/stats/RoundsList';
import { RoundDetail } from './features/stats/RoundDetail';
import { CoursesList } from './features/courses/CoursesList';
import { CourseDetail } from './features/courses/CourseDetail';
import { CourseNew } from './features/courses/CourseNew';
import { SettingsPage } from './features/settings/SettingsPage';

export const router = createBrowserRouter([
  {
    path: '/',
    element: <AppLayout />,
    children: [
      { index: true, element: <HomePage /> },
      { path: 'caddie', element: <CaddieHome /> },
      { path: 'caddie/new', element: <StartRound /> },
      { path: 'caddie/round/:roundId', element: <ActiveRound /> },
      { path: 'trainer', element: <TrainerHome /> },
      { path: 'stats', element: <StatsOverview /> },
      { path: 'stats/rounds', element: <RoundsList /> },
      { path: 'stats/rounds/:roundId', element: <RoundDetail /> },
      { path: 'courses', element: <CoursesList /> },
      { path: 'courses/new', element: <CourseNew /> },
      { path: 'courses/:courseId', element: <CourseDetail /> },
      { path: 'settings', element: <SettingsPage /> },
    ],
  },
]);
