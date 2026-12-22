export type PalState = "happy" | "slouching" | "sleepy" | "snoozed";
export type Reaction = "pet" | "drag" | "drop" | "recover";

export const sequences = {
  happy: ["wave", "peek", "hop", "wink", "dance", "stretch", "skip", "bow", "ears", "clap", "tiptoe", "wag", "kiss", "march", "cheer"],
  slouching: ["cry", "plead", "point", "stomp", "shake", "pout", "jump", "huff", "beckon"],
  sleepy: ["doze", "snore", "curl", "dream", "yawn", "nest", "twitch", "sigh"],
  pet: ["cuddle", "smooch", "flutter", "nuzzle", "heartEyes", "bellyRub", "shy", "swoon"],
  drag: ["dangle", "fly", "paddle", "parachute", "tuck", "swing", "surf", "float"],
  drop: ["squish", "skid", "roll", "spring", "dustOff", "balance", "sit", "taDa"],
  recover: ["victory", "salute", "applause", "rainbow", "highFive", "prance", "star", "thanks"],
} as const;
type Group = keyof typeof sequences;
const duration = { happy: 3200, slouching: 2400, sleepy: 5000, pet: 1600, drag: 1800, drop: 950, recover: 2050 };

// Each activity has its own rotation. Interruptions never reset another activity's turn.
export class PalMotion {
  private next = new Map<Group, number>();
  private group: Group = "happy";
  private state: PalState = "happy";
  private started = 0;
  private index = 0;

  constructor(now: number) {
    this.begin("happy", now);
  }

  private begin(group: Group, now: number) {
    this.started = now;
    this.group = group;
    this.index = this.next.get(group) ?? 0;
    this.next.set(group, (this.index + 1) % sequences[group].length);
  }

  private get base() {
    return this.state === "snoozed" ? "sleepy" : this.state;
  }

  setState(state: PalState, now: number) {
    if (state === this.state) return;
    const fixed = this.state === "slouching" && state === "happy";
    this.state = state;
    if (this.group !== "drag") this.begin(fixed ? "recover" : this.base, now);
  }

  react(group: Reaction, now: number) {
    this.begin(group, now);
  }

  sample(now: number) {
    const length = duration[this.group];
    if (now - this.started >= length) {
      if (this.group === "drag" || this.group === this.base) {
        this.begin(this.group, now - ((now - this.started) % length));
      } else {
        this.begin(this.base, now);
      }
    }
    const t = Math.max(0, now - this.started);
    return { group: this.group, move: sequences[this.group][this.index], phase: t / duration[this.group] };
  }
}