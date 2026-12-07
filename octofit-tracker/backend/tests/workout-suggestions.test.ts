import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import request from 'supertest';
import { MongoMemoryServer } from 'mongodb-memory-server';
import mongoose from 'mongoose';
import { createApp } from '../src/app.js';
import { Activity, Team, User, Workout } from '../src/models/index.js';

let mongo: MongoMemoryServer;
const app = createApp();

beforeAll(async () => {
  mongo = await MongoMemoryServer.create();
  await mongoose.connect(mongo.getUri());
}, 60_000);

afterAll(async () => {
  await mongoose.disconnect();
  await mongo.stop();
});

beforeEach(async () => {
  await Promise.all([Activity.deleteMany({}), Team.deleteMany({}), User.deleteMany({}), Workout.deleteMany({})]);
});

describe('workout suggestions', () => {
  it('uses the most recent activity rather than another user or an older activity', async () => {
    const team = await Team.create({ name: 'Octocats', mascot: 'Mona' });
    const user = await User.create({ name: 'Mona', email: 'mona@example.com', fitnessGoal: 'strength' });
    const other = await User.create({ name: 'Hubot', email: 'hubot@example.com', fitnessGoal: 'strength' });
    await Activity.create([
      { user: user._id, team: team._id, type: 'strength', minutes: 10, points: 10, occurredAt: new Date('2026-01-01') },
      { user: user._id, team: team._id, type: 'run', minutes: 20, points: 20, occurredAt: new Date('2026-01-02') },
      { user: other._id, team: team._id, type: 'strength', minutes: 30, points: 30, occurredAt: new Date('2026-01-03') },
    ]);
    await Workout.create([
      { title: 'Strength Circuit', focus: 'strength', minutes: 30, difficulty: 'moderate' },
      { title: 'Intervals', focus: 'endurance', minutes: 30, difficulty: 'moderate' },
    ]);

    const response = await request(app).get('/api/workouts/suggestions/mona%40example.com');
    expect(response.status).toBe(200);
    expect(response.body.suggestions).toHaveLength(1);
    expect(response.body.suggestions[0]).toMatchObject({
      title: 'Intervals',
      focus: 'endurance',
      reason: expect.stringMatching(/run/i),
    });
  });

  it('falls back to the goal when no matching activity workout exists and returns an empty list if no goal matches', async () => {
    const team = await Team.create({ name: 'Robocats', mascot: 'Hubot' });
    const user = await User.create({ name: 'Hubot', email: 'hubot@example.com', fitnessGoal: 'strength' });
    await Activity.create({ user: user._id, team: team._id, type: 'cycle', minutes: 20, points: 20, occurredAt: new Date() });
    await Workout.create({ title: 'Strength Circuit', focus: 'strength', minutes: 30, difficulty: 'moderate' });

    const response = await request(app).get('/api/workouts/suggestions/hubot%40example.com');
    expect(response.status).toBe(200);
    expect(response.body.suggestions[0]).toMatchObject({ focus: 'strength', reason: expect.stringMatching(/strength/i) });

    await Workout.deleteMany({});
    const empty = await request(app).get('/api/workouts/suggestions/hubot%40example.com');
    expect(empty.status).toBe(200);
    expect(empty.body.suggestions).toEqual([]);
  });

  it('uses the fitness goal when there is no activity', async () => {
    await User.create({ name: 'Mona', email: 'mona@example.com', fitnessGoal: 'endurance' });
    await Workout.create({ title: 'Intervals', focus: 'endurance', minutes: 30, difficulty: 'moderate' });
    const response = await request(app).get('/api/workouts/suggestions/mona%40example.com');
    expect(response.status).toBe(200);
    expect(response.body.suggestions[0]).toMatchObject({ focus: 'endurance', reason: expect.stringMatching(/endurance/i) });
  });
});
