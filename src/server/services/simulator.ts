import { EventEmitter } from "node:events";
import bcrypt from "bcryptjs";
import { prisma } from "../db";
import { computeScoreboard, type ScoreboardSummary } from "./scoreboard";

export const matchEvents = new EventEmitter();

interface DeliveryOutcome {
  runs: number;
  extras: number;
  extraType: "none" | "wide" | "noball" | "bye" | "legbye";
  isLegal: boolean;
  isWicket: boolean;
  wicketType: string | null;
  commentary: string;
}

const INDIA_BATTERS = [
  "R. Sharma",
  "Y. Jaiswal",
  "V. Kohli",
  "S. Yadav",
  "H. Pandya",
  "R. Jadeja",
  "R. Pant",
];

const AUSTRALIA_BATTERS = [
  "T. Head",
  "M. Marsh",
  "S. Smith",
  "G. Maxwell",
  "M. Stoinis",
  "T. David",
  "M. Wade",
];

const INDIA_BOWLERS = ["J. Bumrah", "A. Singh", "K. Yadav", "H. Pandya"];
const AUSTRALIA_BOWLERS = ["M. Starc", "P. Cummins", "J. Hazlewood", "A. Zampa"];

const OUTCOMES: DeliveryOutcome[] = [
  { runs: 0, extras: 0, extraType: "none", isLegal: true, isWicket: false, wicketType: null, commentary: "Dot ball, tight line outside off." },
  { runs: 1, extras: 0, extraType: "none", isLegal: true, isWicket: false, wicketType: null, commentary: "Worked into the gap for a quick single." },
  { runs: 2, extras: 0, extraType: "none", isLegal: true, isWicket: false, wicketType: null, commentary: "Driven through cover, they come back for two." },
  { runs: 4, extras: 0, extraType: "none", isLegal: true, isWicket: false, wicketType: null, commentary: "Cracking boundary! Pierces the infield." },
  { runs: 6, extras: 0, extraType: "none", isLegal: true, isWicket: false, wicketType: null, commentary: "Launched over long-on for a maximum!" },
  { runs: 0, extras: 1, extraType: "wide", isLegal: false, isWicket: false, wicketType: null, commentary: "Wide down the leg side." },
  { runs: 1, extras: 1, extraType: "noball", isLegal: false, isWicket: false, wicketType: null, commentary: "No-ball for overstepping, single taken." },
  { runs: 0, extras: 0, extraType: "none", isLegal: true, isWicket: true, wicketType: "caught", commentary: "In the air and taken! Big wicket!" },
];

const globalSim = globalThis as unknown as {
  krikbuzzSimulatorStarted?: boolean;
  krikbuzzMatchLocks?: Map<string, Promise<unknown>>;
  krikbuzzLastSeq?: Map<string, number>;
  krikbuzzPauseTicks?: Map<string, number>;
};

const matchLocks = globalSim.krikbuzzMatchLocks ?? new Map<string, Promise<unknown>>();
const lastSeqMap = globalSim.krikbuzzLastSeq ?? new Map<string, number>();
const pauseTicksMap = globalSim.krikbuzzPauseTicks ?? new Map<string, number>();

globalSim.krikbuzzMatchLocks = matchLocks;
globalSim.krikbuzzLastSeq = lastSeqMap;
globalSim.krikbuzzPauseTicks = pauseTicksMap;

function withMatchLock<T>(matchId: string, fn: () => Promise<T>): Promise<T> {
  const prev = matchLocks.get(matchId) ?? Promise.resolve();
  const next = prev.then(fn, fn);
  matchLocks.set(matchId, next);
  return next;
}

function pickOutcome(): DeliveryOutcome {
  const r = Math.random();
  if (r < 0.24) return OUTCOMES[0];
  if (r < 0.56) return OUTCOMES[1];
  if (r < 0.72) return OUTCOMES[2];
  if (r < 0.85) return OUTCOMES[3];
  if (r < 0.91) return OUTCOMES[4];
  if (r < 0.94) return OUTCOMES[5];
  if (r < 0.96) return OUTCOMES[6];
  return OUTCOMES[7];
}

async function getNextSeq(matchId: string): Promise<number> {
  const cached = lastSeqMap.get(matchId);
  if (cached !== undefined) {
    const next = cached + 1;
    lastSeqMap.set(matchId, next);
    return next;
  }

  const latest = await prisma.ball.findFirst({
    where: { matchId },
    orderBy: { seq: "desc" },
    select: { seq: true },
  });
  const next = (latest?.seq ?? 0) + 1;
  lastSeqMap.set(matchId, next);
  return next;
}

export async function seedInitialData(): Promise<void> {
  const adminEmail = "admin@krikbuzz.live";
  const fanEmail = "fan@krikbuzz.live";

  const [adminExists, fanExists] = await Promise.all([
    prisma.user.findUnique({ where: { email: adminEmail } }),
    prisma.user.findUnique({ where: { email: fanEmail } }),
  ]);

  if (!adminExists) {
    const passwordHash = await bcrypt.hash("Admin@123", 10);
    await prisma.user.create({
      data: {
        email: adminEmail,
        passwordHash,
        name: "Krikbuzz Admin",
        role: "admin",
      },
    });
  }

  if (!fanExists) {
    const passwordHash = await bcrypt.hash("Fan@123", 10);
    await prisma.user.create({
      data: {
        email: fanEmail,
        passwordHash,
        name: "Demo Fan",
        role: "fan",
      },
    });
  }

  await prisma.match.upsert({
    where: { id: "demo" },
    update: {},
    create: {
      id: "demo",
      title: "India vs Australia • T5 Live",
      teamA: "India",
      teamB: "Australia",
      status: "live",
      currentInnings: 1,
      battingTeam: "India",
      bowlingTeam: "Australia",
      totalOvers: 5,
    },
  });
}

export interface SimulatedDeliveryResult {
  ball: Awaited<ReturnType<typeof prisma.ball.create>>;
  scoreboard: ScoreboardSummary;
}

export async function simulateNextBall(
  matchId: string,
): Promise<SimulatedDeliveryResult | null> {
  return withMatchLock(matchId, async () => {
    const match = await prisma.match.findUnique({ where: { id: matchId } });
    if (!match) return null;

    // Brief pause when innings_break or completed before continuing/resetting demo.
    if (match.status === "innings_break") {
      const remaining = pauseTicksMap.get(matchId) ?? 1;
      if (remaining > 0) {
        pauseTicksMap.set(matchId, remaining - 1);
      } else {
        await prisma.match.update({
          where: { id: matchId },
          data: {
            status: "live",
            currentInnings: 2,
            battingTeam: match.teamB,
            bowlingTeam: match.teamA,
          },
        });
      }
    } else if (match.status === "completed") {
      const remaining = pauseTicksMap.get(matchId) ?? 2;
      if (remaining > 0) {
        pauseTicksMap.set(matchId, remaining - 1);
      } else {
        // Keep seq strictly increasing across demo match cycles.
        await getNextSeq(matchId).then((s) => lastSeqMap.set(matchId, s - 1));
        await prisma.$transaction([
          prisma.ball.deleteMany({ where: { matchId } }),
          prisma.match.update({
            where: { id: matchId },
            data: {
              status: "live",
              currentInnings: 1,
              battingTeam: match.teamA,
              bowlingTeam: match.teamB,
            },
          }),
        ]);
      }
    }

    const freshMatch = await prisma.match.findUnique({ where: { id: matchId } });
    if (!freshMatch || freshMatch.status !== "live") {
      // If called manually during a pause, advance immediately into live play.
      const updated = await prisma.match.update({
        where: { id: matchId },
        data:
          freshMatch?.status === "innings_break"
            ? {
                status: "live",
                currentInnings: 2,
                battingTeam: freshMatch.teamB,
                bowlingTeam: freshMatch.teamA,
              }
            : {
                status: "live",
                currentInnings: 1,
                battingTeam: match.teamA,
                bowlingTeam: match.teamB,
              },
      });
      return deliverBallForMatch(updated);
    }

    return deliverBallForMatch(freshMatch);
  });
}

async function deliverBallForMatch(match: {
  id: string;
  teamA: string;
  teamB: string;
  currentInnings: number;
  battingTeam: string;
  bowlingTeam: string;
  totalOvers: number;
}): Promise<SimulatedDeliveryResult> {
  const inningsBalls = await prisma.ball.findMany({
    where: { matchId: match.id, innings: match.currentInnings },
    orderBy: { seq: "asc" },
  });

  const currentSummary = computeScoreboard(inningsBalls);
  const maxLegalBalls = match.totalOvers * 6;

  // Guard if innings already reached end before this call.
  if (currentSummary.legalBalls >= maxLegalBalls || currentSummary.wickets >= 10) {
    if (match.currentInnings === 1) {
      const updated = await prisma.match.update({
        where: { id: match.id },
        data: {
          status: "live",
          currentInnings: 2,
          battingTeam: match.teamB,
          bowlingTeam: match.teamA,
        },
      });
      return deliverBallForMatch(updated);
    }
    await prisma.ball.deleteMany({ where: { matchId: match.id } });
    const reset = await prisma.match.update({
      where: { id: match.id },
      data: {
        status: "live",
        currentInnings: 1,
        battingTeam: match.teamA,
        bowlingTeam: match.teamB,
      },
    });
    return deliverBallForMatch(reset);
  }

  const outcome = pickOutcome();
  const over = Math.floor(currentSummary.legalBalls / 6);
  const ballInOver = (currentSummary.legalBalls % 6) + 1;
  const seq = await getNextSeq(match.id);

  const batters =
    match.battingTeam === match.teamA ? INDIA_BATTERS : AUSTRALIA_BATTERS;
  const bowlers =
    match.bowlingTeam === match.teamB ? AUSTRALIA_BOWLERS : INDIA_BOWLERS;

  const batter = batters[currentSummary.wickets % batters.length];
  const bowler = bowlers[over % bowlers.length];

  const ball = await prisma.ball.create({
    data: {
      matchId: match.id,
      seq,
      innings: match.currentInnings,
      over,
      ballInOver,
      isLegal: outcome.isLegal,
      runs: outcome.runs,
      extras: outcome.extras,
      extraType: outcome.extraType,
      isWicket: outcome.isWicket,
      wicketType: outcome.wicketType,
      batter,
      bowler,
      commentary: outcome.commentary,
    },
  });

  const updatedBalls = [...inningsBalls, ball];
  const scoreboard = computeScoreboard(updatedBalls);

  if (scoreboard.legalBalls >= maxLegalBalls || scoreboard.wickets >= 10) {
    if (match.currentInnings === 1) {
      pauseTicksMap.set(match.id, 1);
      await prisma.match.update({
        where: { id: match.id },
        data: { status: "innings_break" },
      });
    } else {
      pauseTicksMap.set(match.id, 2);
      await prisma.match.update({
        where: { id: match.id },
        data: { status: "completed" },
      });
    }
  }

  matchEvents.emit("ball", { matchId: match.id, ball, scoreboard });
  return { ball, scoreboard };
}

export async function startDemoSimulator(): Promise<void> {
  if (globalSim.krikbuzzSimulatorStarted) {
    return;
  }
  globalSim.krikbuzzSimulatorStarted = true;

  await seedInitialData();

  setInterval(() => {
    void simulateNextBall("demo").catch((err) => {
      console.error("[simulator] tick failed:", err);
    });
  }, 3000);
}
