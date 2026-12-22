export interface ScoreboardBallInput {
  seq?: number;
  runs: number;
  extras: number;
  isLegal: boolean;
  isWicket: boolean;
}

export interface ScoreboardSummary {
  runs: number;
  wickets: number;
  legalBalls: number;
  overs: string;
  runRate: string;
  lastSeq: number;
}

/**
 * Pure cricket scoreboard computation over an ordered list of balls.
 */
export function computeScoreboard(
  balls: readonly ScoreboardBallInput[],
): ScoreboardSummary {
  let runs = 0;
  let wickets = 0;
  let legalBalls = 0;
  let lastSeq = 0;

  for (const ball of balls) {
    runs += ball.runs + ball.extras;
    if (ball.isWicket) {
      wickets += 1;
    }
    if (ball.isLegal) {
      legalBalls += 1;
    }
    if (typeof ball.seq === "number" && ball.seq > lastSeq) {
      lastSeq = ball.seq;
    }
  }

  const completedOvers = Math.floor(legalBalls / 6);
  const ballsInCurrentOver = legalBalls % 6;
  const overs = `${completedOvers}.${ballsInCurrentOver}`;
  const runRate =
    legalBalls === 0 ? "0.00" : (runs / (legalBalls / 6)).toFixed(2);

  return {
    runs,
    wickets,
    legalBalls,
    overs,
    runRate,
    lastSeq,
  };
}
