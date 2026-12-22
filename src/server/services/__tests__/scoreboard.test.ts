import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { computeScoreboard } from "../scoreboard";

describe("computeScoreboard", () => {
  it("returns zeroes for an empty ball list", () => {
    assert.deepEqual(computeScoreboard([]), {
      runs: 0,
      wickets: 0,
      legalBalls: 0,
      overs: "0.0",
      runRate: "0.00",
      lastSeq: 0,
    });
  });

  it("excludes illegal deliveries from legalBalls and overs while counting extras", () => {
    const summary = computeScoreboard([
      { seq: 1, runs: 4, extras: 0, isLegal: true, isWicket: false },
      { seq: 2, runs: 0, extras: 1, isLegal: false, isWicket: false }, // wide
      { seq: 3, runs: 2, extras: 1, isLegal: false, isWicket: false }, // noball + 2
      { seq: 4, runs: 0, extras: 0, isLegal: true, isWicket: true },
    ]);

    assert.deepEqual(summary, {
      runs: 8,
      wickets: 1,
      legalBalls: 2,
      overs: "0.2",
      runRate: "24.00",
      lastSeq: 4,
    });
  });

  it("formats 6 legal balls as 1.0 over and computes run rate to 2 decimals", () => {
    const balls = Array.from({ length: 6 }, (_, i) => ({
      seq: i + 1,
      runs: i === 5 ? 4 : 1,
      extras: 0,
      isLegal: true,
      isWicket: false,
    }));

    assert.deepEqual(computeScoreboard(balls), {
      runs: 9,
      wickets: 0,
      legalBalls: 6,
      overs: "1.0",
      runRate: "9.00",
      lastSeq: 6,
    });
  });

  it("handles 0 legal balls with extras only without dividing by zero", () => {
    const summary = computeScoreboard([
      { seq: 1, runs: 0, extras: 1, isLegal: false, isWicket: false },
    ]);

    assert.equal(summary.overs, "0.0");
    assert.equal(summary.runRate, "0.00");
    assert.equal(summary.runs, 1);
  });
});
