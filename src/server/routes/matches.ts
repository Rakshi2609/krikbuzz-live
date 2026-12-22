import { Router } from "express";
import { prisma } from "../db";
import { requireAdmin, requireAuth } from "../middleware/auth";
import { computeScoreboard } from "../services/scoreboard";
import { simulateNextBall } from "../services/simulator";

export const matchesRouter = Router();

matchesRouter.get("/", async (_req, res) => {
  const matches = await prisma.match.findMany({
    orderBy: { createdAt: "asc" },
    include: {
      balls: {
        orderBy: { seq: "asc" },
        select: {
          seq: true,
          innings: true,
          runs: true,
          extras: true,
          isLegal: true,
          isWicket: true,
        },
      },
    },
  });

  const payload = matches.map(({ balls, ...match }) => {
    const currentInningsBalls = balls.filter(
      (b) => b.innings === match.currentInnings,
    );
    const scoreboard = computeScoreboard(currentInningsBalls);
    const lastSeq = balls.length > 0 ? balls[balls.length - 1].seq : 0;

    return {
      ...match,
      scoreboard: {
        runs: scoreboard.runs,
        wickets: scoreboard.wickets,
        overs: scoreboard.overs,
        runRate: scoreboard.runRate,
        lastSeq,
      },
    };
  });

  res.status(200).json({ matches: payload });
});

matchesRouter.get("/:id/balls", async (req, res) => {
  const { id } = req.params;
  const match = await prisma.match.findUnique({
    where: { id },
    select: { id: true },
  });

  if (!match) {
    res.status(404).json({ error: "Match not found" });
    return;
  }

  const rawSince = Number(req.query.since ?? 0);
  const since = Number.isFinite(rawSince) && rawSince >= 0 ? Math.floor(rawSince) : 0;

  const balls = await prisma.ball.findMany({
    where: {
      matchId: id,
      seq: { gt: since },
    },
    orderBy: { seq: "asc" },
  });

  res.status(200).json({ balls });
});

matchesRouter.post("/:id/simulate", requireAuth, requireAdmin, async (req, res) => {
  const id = String(req.params.id);
  const result = await simulateNextBall(id);
  if (!result) {
    res.status(404).json({ error: "Match not found" });
    return;
  }

  res.status(200).json(result);
});
