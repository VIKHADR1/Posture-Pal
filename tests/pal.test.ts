import { describe, expect, it } from "vitest";
import { PalMotion, sequences } from "../src/ui/pal-motion";

describe("Pal's animation rotations", () => {
  it("provides at least eight unique movements per activity", () => {
    const groups = Object.values(sequences);
    const moves = groups.flat();
    expect(moves.length).toBeGreaterThanOrEqual(50);
    expect(new Set(moves).size).toBe(moves.length);
    for (const group of groups) expect(group.length).toBeGreaterThanOrEqual(8);
  });

  it("keeps separate rotations across interrupted interactions", () => {
    const motion = new PalMotion(0);
    for (let i = 0; i < 16; i++) {
      for (const action of ["pet", "drag", "drop"] as const) {
        motion.react(action, i);
        expect(motion.sample(i).move).toBe(sequences[action][i % 8]);
      }
    }
  });

  it("resumes the latest posture after landing or petting", () => {
    const motion = new PalMotion(0);
    motion.react("drag", 100);
    motion.setState("slouching", 500);
    expect(motion.sample(2000).move).toBe("fly");
    motion.react("drop", 2010);
    expect(motion.sample(3010).group).toBe("slouching");
    motion.react("pet", 3100);
    expect(motion.sample(4800).group).toBe("slouching");
    motion.setState("happy", 5000);
    expect(motion.sample(5010).group).toBe("recover");
    expect(motion.sample(7100).group).toBe("happy");
    motion.setState("snoozed", 7200);
    motion.react("pet", 7300);
    expect(motion.sample(9000).group).toBe("sleepy");
  });
});