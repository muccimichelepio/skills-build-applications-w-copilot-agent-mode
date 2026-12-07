import '@testing-library/jest-dom/vitest';
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import Teams from '../src/components/Teams.js';
import Leaderboard from '../src/components/Leaderboard.js';
import Workouts from '../src/components/Workouts.js';

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

it('displays team, ranking, and workout details from the API', async () => {
  vi.stubGlobal('fetch', vi.fn(async (input: RequestInfo | URL) => {
    const url = String(input);
    if (url.endsWith('/api/teams')) {
      return Response.json({ teams: [{ _id: 'team1', name: 'Octocats', mascot: 'Mona', members: ['user1', 'user2'] }] });
    }
    if (url.endsWith('/api/leaderboard')) {
      return Response.json({ leaderboard: [{ teamName: 'Octocats', rank: 1, totalPoints: 90 }] });
    }
    if (url.endsWith('/api/workouts/suggestions/mona%40example.com')) {
      return Response.json({ suggestions: [{ _id: 'workout1', title: 'Intervals', focus: 'endurance', minutes: 30, difficulty: 'moderate', reason: 'Supports your recent run.' }] });
    }
    return new Response('Not found', { status: 404 });
  }));

  const teams = render(<Teams />);
  expect(await screen.findByText(/Octocats \(Mona\): 2 members/)).toBeInTheDocument();
  teams.unmount();

  const leaderboard = render(<Leaderboard />);
  expect(await screen.findByText(/#1 Octocats: 90 points/)).toBeInTheDocument();
  leaderboard.unmount();

  render(<Workouts />);
  expect(await screen.findByText('Intervals')).toBeInTheDocument();
  expect(screen.getByText('Supports your recent run.')).toBeInTheDocument();
  expect(screen.getByText(/endurance/)).toBeInTheDocument();
  expect(screen.getByText(/30 minutes/)).toBeInTheDocument();
  expect(screen.getByText(/moderate/)).toBeInTheDocument();
});
