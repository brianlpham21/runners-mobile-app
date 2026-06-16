import { Program, Interval } from '../../types';

// ─── Interval builders ────────────────────────────────────────────────────────

const warmUp = (): Interval => ({ type: 'walk', duration: 300, label: 'Warm-Up Walk' });
const coolDown = (): Interval => ({ type: 'walk', duration: 300, label: 'Cool-Down Walk' });
const run = (sec: number): Interval => ({ type: 'run', duration: sec });
const walk = (sec: number): Interval => ({ type: 'walk', duration: sec });

function repeat(n: number, ...segments: Interval[]): Interval[] {
  const result: Interval[] = [];
  for (let i = 0; i < n; i++) result.push(...segments.map(s => ({ ...s })));
  return result;
}

// ─── C25K program ─────────────────────────────────────────────────────────────

export const c25k: Program = {
  id: 'c25k',
  name: 'Couch to 5K',
  shortDescription: 'Go from the couch to a 5K in 9 weeks',
  description:
    'The world\'s most popular beginner running plan. Alternating run/walk intervals ' +
    'that gradually build your endurance until you can run 5K continuously. ' +
    '3 workouts per week, 9 weeks total — no experience required.',
  durationWeeks: 9,
  workoutsPerWeek: 3,
  difficulty: 'beginner',
  tags: ['beginner', '5K', 'intervals', 'run/walk'],
  weeks: [
    // ── Week 1: Run 60s / Walk 90s × 8 ────────────────────────────────────
    {
      week: 1,
      description: 'Getting started — short intervals build the habit',
      days: [1, 2, 3].map(day => ({
        day,
        title: `Week 1, Day ${day}`,
        description: 'Alternate 60s runs and 90s walks 8 times.',
        intervals: [warmUp(), ...repeat(8, run(60), walk(90)), coolDown()],
      })),
    },

    // ── Week 2: Run 90s / Walk 120s × 6 ───────────────────────────────────
    {
      week: 2,
      description: 'Slightly longer runs, settling into rhythm',
      days: [1, 2, 3].map(day => ({
        day,
        title: `Week 2, Day ${day}`,
        description: 'Alternate 90s runs and 2 min walks 6 times.',
        intervals: [warmUp(), ...repeat(6, run(90), walk(120)), coolDown()],
      })),
    },

    // ── Week 3: 2× (90s run, 90s walk, 3m run, 3m walk) ───────────────────
    {
      week: 3,
      description: 'Introducing 3-minute runs',
      days: [1, 2, 3].map(day => ({
        day,
        title: `Week 3, Day ${day}`,
        description: '2 sets of: 90s run, 90s walk, 3 min run, 3 min walk.',
        intervals: [
          warmUp(),
          ...repeat(2, run(90), walk(90), run(180), walk(180)),
          coolDown(),
        ],
      })),
    },

    // ── Week 4: 3m/90s/5m/2.5m/3m/90s/5m ─────────────────────────────────
    {
      week: 4,
      description: 'Longer runs pushing past 5 minutes',
      days: [1, 2, 3].map(day => ({
        day,
        title: `Week 4, Day ${day}`,
        description: '3m run, 90s walk, 5m run, 2.5m walk, 3m run, 90s walk, 5m run.',
        intervals: [
          warmUp(),
          run(180), walk(90), run(300), walk(150),
          run(180), walk(90), run(300),
          coolDown(),
        ],
      })),
    },

    // ── Week 5: Three different days ──────────────────────────────────────
    {
      week: 5,
      description: 'Building toward your first 20-minute continuous run',
      days: [
        {
          day: 1,
          title: 'Week 5, Day 1',
          description: 'Three 5-minute runs with 3-minute walks.',
          intervals: [
            warmUp(),
            run(300), walk(180), run(300), walk(180), run(300),
            coolDown(),
          ],
        },
        {
          day: 2,
          title: 'Week 5, Day 2',
          description: 'Two 8-minute runs with a 5-minute walk.',
          intervals: [
            warmUp(),
            run(480), walk(300), run(480),
            coolDown(),
          ],
        },
        {
          day: 3,
          title: 'Week 5, Day 3 — The Big One!',
          description: 'Your first continuous 20-minute run. You\'ve got this!',
          intervals: [warmUp(), run(1200), coolDown()],
        },
      ],
    },

    // ── Week 6: Three different days ──────────────────────────────────────
    {
      week: 6,
      description: 'Consolidating your endurance gains',
      days: [
        {
          day: 1,
          title: 'Week 6, Day 1',
          description: '5m + 8m + 5m runs with 3-minute walk breaks.',
          intervals: [
            warmUp(),
            run(300), walk(180), run(480), walk(180), run(300),
            coolDown(),
          ],
        },
        {
          day: 2,
          title: 'Week 6, Day 2',
          description: 'Two 10-minute runs with a 3-minute walk.',
          intervals: [
            warmUp(),
            run(600), walk(180), run(600),
            coolDown(),
          ],
        },
        {
          day: 3,
          title: 'Week 6, Day 3',
          description: '25 minutes continuous. Stronger every week.',
          intervals: [warmUp(), run(1500), coolDown()],
        },
      ],
    },

    // ── Week 7: 25 min continuous × 3 ────────────────────────────────────
    {
      week: 7,
      description: '25 minutes every run — you\'re a runner now',
      days: [1, 2, 3].map(day => ({
        day,
        title: `Week 7, Day ${day}`,
        description: '25 minutes of continuous running.',
        intervals: [warmUp(), run(1500), coolDown()],
      })),
    },

    // ── Week 8: 28 min continuous × 3 ────────────────────────────────────
    {
      week: 8,
      description: '28 minutes — the finish line is in sight',
      days: [1, 2, 3].map(day => ({
        day,
        title: `Week 8, Day ${day}`,
        description: '28 minutes of continuous running.',
        intervals: [warmUp(), run(1680), coolDown()],
      })),
    },

    // ── Week 9: 30 min continuous × 3 ────────────────────────────────────
    {
      week: 9,
      description: 'The final week — 30 minutes and a 5K awaits',
      days: [1, 2, 3].map(day => ({
        day,
        title: `Week 9, Day ${day}`,
        description:
          day === 3
            ? 'You did it! 30 minutes continuous. You\'re 5K-ready!'
            : '30 minutes continuous running.',
        intervals: [warmUp(), run(1800), coolDown()],
      })),
    },
  ],
};
