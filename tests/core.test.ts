import { describe, expect, it } from "vitest";
import upright from "./fixtures/upright.json";
import slouched from "./fixtures/slouched.json";
import leaningIn from "./fixtures/leaning-in.json";
import {
  buildBaseline,
  computeMetrics,
  PostureStateMachine,
  scorePosture,
  type PoseLandmark,
} from "../src/core/posture";
import { aggregateDailyStats } from "../src/core/stats";

function metricsFor(fixture: { landmarks: (PoseLandmark | null)[] }) {
  const metrics = computeMetrics(fixture.landmarks);
  if (!metrics) throw new Error("Fixture should contain visible posture landmarks.");
  return metrics;
}

const uprightMetrics = metricsFor(upright);
const baseline = buildBaseline([uprightMetrics]);

describe("posture metrics and scoring", () => {
  it("builds a baseline by averaging valid samples", () => {
    const secondSample = { ...uprightMetrics, earShoulderRatio: 0.7 };
    const result = buildBaseline([uprightMetrics, secondSample]);

    expect(result.sampleCount).toBe(2);
    expect(result.earShoulderRatio).toBeCloseTo(
      (uprightMetrics.earShoulderRatio + secondSample.earShoulderRatio) / 2,
    );
    expect(result.faceScale).toBeCloseTo(uprightMetrics.faceScale);
  });

  it("rejects low-confidence landmarks rather than scoring them", () => {
    const landmarks = upright.landmarks.map((point) =>
      point ? { ...point } : null,
    );
    landmarks[7] = { ...landmarks[7]!, visibility: 0.2 };

    expect(computeMetrics(landmarks)).toBeNull();
  });

  it("scores slouched and leaning-in fixtures below the upright baseline", () => {
    const uprightScore = scorePosture(uprightMetrics, baseline);
    const slouchedScore = scorePosture(metricsFor(slouched), baseline);
    const leaningScore = scorePosture(metricsFor(leaningIn), baseline);

    expect(slouchedScore).toBeLessThan(uprightScore);
    expect(slouchedScore).toBeLessThan(60);
    expect(leaningScore).toBeLessThan(uprightScore);
  });

  it("keeps the score stable under small landmark noise", () => {
    const noisy = upright.landmarks.map((point, index) => {
      if (!point) return null;
      const offset = index % 2 === 0 ? 0.001 : -0.001;
      return { ...point, x: point.x + offset, y: point.y + offset };
    });
    const noisyMetrics = computeMetrics(noisy);

    expect(noisyMetrics).not.toBeNull();
    expect(scorePosture(noisyMetrics!, baseline)).toBeGreaterThanOrEqual(95);
  });

  it("makes the score more responsive at higher sensitivity", () => {
    const slouchedMetrics = metricsFor(slouched);

    expect(scorePosture(slouchedMetrics, baseline, 1.5)).toBeLessThan(
      scorePosture(slouchedMetrics, baseline, 0.75),
    );
  });
});

describe("posture state machine", () => {
  it("uses hysteresis so scores near the entry threshold do not flicker", () => {
    const machine = new PostureStateMachine({ smoothingWindowMs: 0 });

    expect(machine.update(59, 0).state).toBe("SLOUCHING");
    expect(machine.update(60, 1).state).toBe("SLOUCHING");
    expect(machine.update(69, 2).state).toBe("SLOUCHING");
    expect(machine.update(71, 3).state).toBe("GOOD");
    expect(machine.update(65, 4).state).toBe("GOOD");
  });

  it("smooths scores using the configured rolling window", () => {
    const machine = new PostureStateMachine({ smoothingWindowMs: 2_000 });

    machine.update(80, 0);
    const result = machine.update(40, 1_000);

    expect(result.smoothedScore).toBe(60);
    expect(result.state).toBe("GOOD");
  });

  it("fires the slouch nudge once, only after the configured delay", () => {
    const machine = new PostureStateMachine({
      slouchDelayMs: 20_000,
      smoothingWindowMs: 0,
    });

    expect(machine.update(50, 0).nudgeDue).toBe(false);
    expect(machine.update(50, 20_000).nudgeDue).toBe(false);
    expect(machine.update(50, 20_001).nudgeDue).toBe(true);
    expect(machine.update(50, 25_000).nudgeDue).toBe(false);
  });

  it("moves from AWAY to SLEEPY and recovers when posture returns", () => {
    const machine = new PostureStateMachine({ awayDelayMs: 30_000 });

    expect(machine.update(null, 0).state).toBe("AWAY");
    expect(machine.update(null, 30_000).state).toBe("AWAY");
    expect(machine.update(null, 30_001).state).toBe("SLEEPY");
    expect(machine.update(90, 31_000).state).toBe("GOOD");
  });
});

describe("daily statistics aggregation", () => {
  it("combines totals by date and returns dates in ascending order", () => {
    expect(
      aggregateDailyStats([
        {
          date: "2026-04-03",
          secondsGood: 120,
          secondsSlouching: 30,
          slouchEvents: 1,
        },
        {
          date: "2026-04-02",
          secondsGood: 60,
          secondsSlouching: 15,
          slouchEvents: 2,
        },
        {
          date: "2026-04-03",
          secondsGood: 45,
          secondsSlouching: 5,
          slouchEvents: 3,
        },
      ]),
    ).toEqual([
      {
        date: "2026-04-02",
        secondsGood: 60,
        secondsSlouching: 15,
        slouchEvents: 2,
      },
      {
        date: "2026-04-03",
        secondsGood: 165,
        secondsSlouching: 35,
        slouchEvents: 4,
      },
    ]);
  });
});
