import { Types } from 'mongoose';
import { Activity, Team, User, Workout } from '../models/index.js';

function isRecord(input: unknown): input is Record<string, unknown> {
  return typeof input === 'object' && input !== null && !Array.isArray(input);
}

function serviceError(status: number, message: string) {
  return Object.assign(new Error(message), { status });
}

export async function listActivities() {
  return Activity.find().lean();
}

export async function createActivity(input: unknown) {
  if (!isRecord(input)) {
    throw serviceError(400, 'Activity details are required');
  }

  const { userId, teamId, type, minutes } = input;
  if (
    typeof userId !== 'string' ||
    !Types.ObjectId.isValid(userId) ||
    typeof teamId !== 'string' ||
    !Types.ObjectId.isValid(teamId) ||
    typeof type !== 'string' ||
    type.trim().length === 0 ||
    typeof minutes !== 'number' ||
    !Number.isFinite(minutes) ||
    minutes <= 0
  ) {
    throw serviceError(400, 'Valid user, team, activity type, and positive minutes are required');
  }

  const [user, team] = await Promise.all([
    User.exists({ _id: userId }),
    Team.exists({ _id: teamId }),
  ]);
  if (!user || !team) {
    throw serviceError(404, 'User or team not found');
  }

  return Activity.create({
    user: userId,
    team: teamId,
    type,
    minutes,
    points: minutes,
    occurredAt: new Date(),
  });
}

export async function listTeams() {
  return Team.find().lean();
}

export async function createTeam(input: unknown) {
  if (!isRecord(input)) {
    throw serviceError(400, 'Team details are required');
  }

  const { name, mascot } = input;
  const members = input.members === undefined ? [] : input.members;
  if (
    typeof name !== 'string' ||
    name.trim().length === 0 ||
    typeof mascot !== 'string' ||
    mascot.trim().length === 0 ||
    !Array.isArray(members)
  ) {
    throw serviceError(400, 'A team name, mascot, and valid members list are required');
  }

  const memberIds: string[] = [];
  for (const memberId of members) {
    if (typeof memberId !== 'string' || !Types.ObjectId.isValid(memberId)) {
      throw serviceError(400, 'Team member IDs must be valid ObjectIds');
    }
    memberIds.push(memberId);
  }

  return Team.create({ name, mascot, members: memberIds });
}

export async function getLeaderboard() {
  const [teams, pointTotals] = await Promise.all([
    Team.find().select('name').lean(),
    Activity.aggregate<{ _id: Types.ObjectId; totalPoints: number }>([
      { $group: { _id: '$team', totalPoints: { $sum: '$points' } } },
    ]),
  ]);
  const pointsByTeam = new Map(
    pointTotals.map(({ _id, totalPoints }) => [_id.toString(), totalPoints]),
  );

  return teams
    .map((team) => ({
      teamName: team.name,
      totalPoints: pointsByTeam.get(team._id.toString()) ?? 0,
    }))
    .sort((left, right) => right.totalPoints - left.totalPoints || left.teamName.localeCompare(right.teamName))
    .map((entry, index) => ({ ...entry, rank: index + 1 }));
}

export async function suggestWorkouts(userEmail: string) {
  const user = await User.findOne({ email: userEmail }).lean();
  if (!user) {
    throw serviceError(404, 'User not found');
  }

  const recentActivity = await Activity.findOne({ user: user._id })
    .sort({ occurredAt: -1, _id: -1 })
    .lean();
  const activityType = recentActivity?.type.trim().toLowerCase();
  const activityFocus = activityType === 'run' || activityType === 'cycle' || activityType === 'walk'
    ? 'endurance'
    : activityType === 'strength' ? 'strength' : undefined;

  if (activityFocus && recentActivity) {
    const workouts = await Workout.find({ focus: activityFocus }).lean();
    if (workouts.length > 0) {
      return workouts.map((workout) => ({
        ...workout,
        reason: `Supports ${activityFocus} based on your recent ${recentActivity.type} activity.`,
      }));
    }
  }

  const workouts = await Workout.find({ focus: user.fitnessGoal }).lean();
  return workouts.map((workout) => ({
    ...workout,
    reason: `Supports your ${user.fitnessGoal} fitness goal.`,
  }));
}

export { User };
