import { prisma } from "@/prisma";
import { notFound } from "@/lib/errors";
import { sectionDisplayName } from "@/features/clubs/rules";
import { getStatsWindow, summarizePlayerStats, summarizeTeamStats } from "../compute";
import { summarizePlayingTime } from "../playing-time";
import { seasonStartDateFilter } from "../season";
import { countMotmAwards, getSectionMotmAwards } from "@/features/motm/server/queries";

/** The section's results of the current season (a legacy score without event counts by its entry date). */
export async function getTeamStatsSummary(teamId: string, now = new Date()) {
  const season = seasonStartDateFilter(now);
  const matches = await prisma.teamStat.findMany({
    where: { teamId, OR: [{ event: { startDate: season } }, { eventId: null, createdAt: season }] },
    select: { result: true, goalsFor: true, goalsAgainst: true, isHome: true },
  });
  return summarizeTeamStats(matches);
}

/** The player's current season, every section included. */
export async function getPlayerStatsSummary(userId: string, now = new Date()) {
  const [matches, motmAwards] = await Promise.all([
    prisma.playerStat.findMany({
      where: { userId, event: { startDate: seasonStartDateFilter(now) } },
      select: { goals: true, assists: true, rating: true, minutesPlayed: true, isStarter: true },
    }),
    countMotmAwards(userId, now, { season: true }),
  ]);
  return { ...summarizePlayerStats(matches), motmAwards };
}

/**
 * Season playing time of the section's players (every player of the section, even without minutes)
 * and their man-of-the-match awards, most minutes first.
 */
export async function getTeamPlayingTime(teamId: string, now = new Date()) {
  const [players, rows, awards] = await Promise.all([
    prisma.teamMember.findMany({
      where: { teamId, role: "PLAYER" },
      select: { userId: true, position: true, user: { select: { name: true, image: true } } },
    }),
    prisma.playerStat.findMany({
      where: { event: { teamId, startDate: seasonStartDateFilter(now) } },
      select: { userId: true, minutesPlayed: true, isStarter: true },
    }),
    getSectionMotmAwards(teamId, now, { season: true }),
  ]);
  const totals = new Map(summarizePlayingTime(rows).map((row) => [row.userId, row]));
  return players
    .map((player) => ({
      userId: player.userId,
      name: player.user.name,
      image: player.user.image,
      position: player.position,
      ...(totals.get(player.userId) ?? { matches: 0, minutes: 0, starts: 0, avgMinutes: 0 }),
      motmAwards: awards.get(player.userId) ?? 0,
    }))
    .sort((a, b) => b.minutes - a.minutes || a.name.localeCompare(b.name, "fr"));
}

/**
 * Team + player stats of one event of `teamId`. The coach also gets the players
 * who can still receive stats (confirmed call-up, no stats yet) and every present player
 * (confirmed call-up) for the playing-time sheet.
 */
export async function getEventStats(eventId: string, teamId: string, isCoach: boolean) {
  const event = await prisma.event.findFirst({
    where: { id: eventId, teamId },
    select: {
      id: true,
      title: true,
      type: true,
      startDate: true,
      opponent: true,
      isHome: true,
      team: { select: { name: true, club: { select: { name: true, logoUrl: true } } } },
      teamStat: true,
      playerStats: {
        orderBy: { createdAt: "asc" },
        include: { user: { select: { id: true, name: true, image: true } } },
      },
    },
  });
  if (!event) throw notFound("Événement introuvable");

  const presentPlayers = isCoach
    ? await prisma.teamMember.findMany({
        where: { teamId, role: "PLAYER", user: { callUps: { some: { eventId, status: "CONFIRMED" } } } },
        select: { userId: true, position: true, user: { select: { name: true, image: true } } },
        orderBy: { user: { name: "asc" } },
      })
    : [];
  const withStats = new Set(event.playerStats.map((stat) => stat.userId));
  const eligiblePlayers = presentPlayers.filter((player) => !withStats.has(player.userId));

  const { teamStat, playerStats, team, ...rest } = event;
  const teamInfo = team
    ? { name: sectionDisplayName(team.club.name, team.name), logoUrl: team.club.logoUrl }
    : { name: "", logoUrl: null };
  return {
    event: { ...rest, team: teamInfo },
    teamStat,
    playerStats,
    eligiblePlayers,
    presentPlayers,
    window: getStatsWindow(event.startDate),
  };
}
