import { PalMotion, type PalState, type Reaction } from "./pal-motion";
export type { PalState } from "./pal-motion";

const ink = "#492c27", orange = "#ff963e", white = "#fff6de", pink = "#ff8277";
const tau = Math.PI * 2;

export class PalRenderer {
  onDraw?: () => void;
  private readonly motion: PalMotion;
  private lastFrame = -Infinity;
  private frame = 0;
  private restTimer = 0;
  private readonly win: Window;
  private readonly reduced: MediaQueryList;
  private readonly c: CanvasRenderingContext2D;

  constructor(private readonly canvas: HTMLCanvasElement, resolution = 900) {
    this.win = canvas.ownerDocument.defaultView!;
    this.motion = new PalMotion(this.win.performance.now());
    this.reduced = this.win.matchMedia("(prefers-reduced-motion: reduce)");
    canvas.width = canvas.height = resolution;
    canvas.setAttribute('aria-label', 'Happy fox');
    this.c = canvas.getContext("2d", { willReadFrequently: resolution === 400 })!;
    this.reduced.addEventListener("change", this.restart);
    this.restart();
  }

  destroy() {
    this.win.clearTimeout(this.restTimer);
    this.win.cancelAnimationFrame(this.frame);
    this.reduced.removeEventListener("change", this.restart);
  }

  setState(state: PalState) {
    this.motion.setState(state, this.win.performance.now());
    this.canvas.setAttribute("aria-label", `${state} fox`);
    this.restart();
  }

  pet() {
    this.react("pet");
  }

  react(action: Reaction) {
    this.motion.react(action, this.win.performance.now());
    this.restart();
  }

  private restart = () => {
    this.win.cancelAnimationFrame(this.frame);
    this.win.clearTimeout(this.restTimer);
    this.lastFrame = -Infinity;
    this.tick(this.win.performance.now());
  };

  private tick = (now: number) => {
    if (!this.reduced.matches) this.frame = this.win.requestAnimationFrame(this.tick);
    if (now - this.lastFrame < 32) return;
    this.lastFrame = now;
    this.draw(now);
    this.onDraw?.();
  };

  private draw(now: number) {
    const c = this.c;
    const { group, move, phase: progress } = this.motion.sample(now);
    this.canvas.dataset.motion = move;
    const sleeping = group === "sleepy";
    const sad = group === "slouching";
    const loved = group === "pet";
    const carried = group === "drag";
    const phase = this.reduced.matches ? .5 : progress;
    const t = this.reduced.matches ? 0 : now / 1000;
    if (this.reduced.matches && (loved || group === "drop" || group === "recover")) {
      this.restTimer = this.win.setTimeout(this.restart, 2100);
    }
    const pulse = Math.sin(phase * Math.PI) ** 2;
    const swing = (cycles: number) => pulse * Math.sin(phase * tau * cycles);
    const bounce = (cycles: number) => Math.abs(swing(cycles));
    const angry = move === "stomp" || move === "huff" || move === "shake";
    const delighted = group === "recover" || (loved && move !== "shy") || move === "cheer" || move === "clap" || move === "dance";
    let x = sleeping ? 0 : 12 * Math.sin(t * .85);
    let y = sleeping ? 13 : -3 * Math.sin(t * 3);
    let tilt = .035 * Math.sin(t * 2), lean = 0, ears = 0, wag = 0;
    let left = 0, right = 0, step = 0, squash = 1, gaze = 0;
    switch (move) {
      case "wave": left = 1.96 + .36 * Math.sin(t * 9); tilt -= .09; break;
      case "peek": lean = swing(1) * .22; gaze = swing(1) * 6; break;
      case "hop": y -= 30 * bounce(2); right = left = pulse; break;
      case "wink": tilt += .17 * pulse; right = pulse * 1.8; break;
      case "dance": lean = .15 * swing(3); left = pulse + swing(3); right = pulse - swing(3); break;
      case "stretch": left = right = 2.3 * pulse; squash += .05 * pulse; break;
      case "skip": x += swing(1) * 29; y -= bounce(3) * 17; step = swing(3); break;
      case "bow": squash -= .18 * pulse; ears = pulse * .45; break;
      case "ears": ears = bounce(4) * .5; break;
      case "clap": left = right = -.7 * pulse - .65 * bounce(4); break;
      case "tiptoe": y -= pulse * 17; tilt = .13 * swing(1); gaze = swing(1) * 5; break;
      case "wag": wag = .34 * swing(5); tilt = .11 * swing(2); break;
      case "kiss": tilt -= .16 * pulse; left = -pulse; break;
      case "march": step = swing(4); left = step; right = -step; y -= 9 * Math.abs(step); break;
      case "cheer": left = right = 1.8 + swing(3) * .45; y -= 25 * bounce(2); break;
      case "cry": tilt = .09 * swing(2); squash -= .06 * bounce(3); break;
      case "plead": left = right = -1.1 + .26 * swing(4); tilt = -.13; break;
      case "point": right = 1.99 + .35 * swing(3); lean = -.1 * pulse; break;
      case "stomp": step = 1.5 * swing(4); y -= 12 * bounce(4); break;
      case "shake": x += swing(6) * 13; tilt = .12 * swing(6); break;
      case "pout": squash -= pulse * .12; tilt = .13 * pulse; break;
      case "jump": y -= 34 * bounce(3); left = right = bounce(3) * 2; break;
      case "huff": left = right = .65 * pulse; squash += .05 * bounce(3); break;
      case "beckon": left = 1.5 + .7 * swing(5); lean = .12 * pulse; break;
      case "doze": tilt = .13 * pulse; break;
      case "snore": squash += .06 * pulse; break;
      case "curl": lean = -.16 * pulse; wag = -.32 * pulse; break;
      case "dream": ears = bounce(3) * .32; step = .35 * swing(3); break;
      case "yawn": tilt = -.22*pulse; left = 2*pulse; squash += .1*pulse; break;
      case "nest": y += 11*bounce(2); wag = -.4*pulse; left = right = -pulse; break;
      case "twitch": left = bounce(5); ears = swing(4)*.4; tilt = -.16; break;
      case "sigh": squash -= .12*pulse; right = .8*pulse; ears = .3*pulse; break;
      case "cuddle": left = right = -1.35; tilt = .18*swing(1); squash -= .15*pulse; break;
      case "smooch": left = -1.4 + phase*2; tilt = -.18; lean = -.12*pulse; break;
      case "flutter": left = right = 1 + .7*swing(5); y -= 23*pulse; break;
      case "nuzzle": tilt = .22*swing(3); left = 2.35; ears = .28*bounce(3); break;
      case "heartEyes": y -= 20*bounce(2); left = right = -1; wag = .35*swing(4); break;
      case "bellyRub": left = -1 + .4*swing(4); right = -1 - .4*swing(4); step = swing(3); break;
      case "shy": tilt = .23; right = 2.5*pulse; squash -= .18*pulse; gaze = -5; break;
      case "swoon": lean = .21*pulse; tilt = -.23*pulse; right = left = -.8; step = pulse; break;
      case "dangle": lean = .16*Math.sin(phase*tau); step = Math.cos(phase*tau); ears = .4; break;
      case "fly": left = right = 1.45; lean = -.16; tilt = .2; wag = .23*Math.cos(phase*tau*3); break;
      case "paddle": step = Math.cos(phase*tau*4); left = .5+step; right = .5-step; break;
      case "parachute": left = right = 2.35; ears = .6; squash -= .12*bounce(2); break;
      case "tuck": left = right = -1.1; squash -= .22; tilt = .16*swing(2); wag = -.3; break;
      case "swing": left = 2.1; right = -.6; lean = .18*Math.cos(phase*tau); step = 1; break;
      case "surf": left = 1.8; right = 1; lean = .13; tilt = -.17; squash -= .12*bounce(3); break;
      case "float": left = right = .6 + .5*Math.cos(phase*tau*2); step = -1; tilt = .15; break;
      case "squish": squash -= .28*bounce(1)*(1-phase); ears = .55*pulse; break;
      case "skid": lean = -.22*(1-phase); x += 20*(1-phase); step = -1+phase; left = pulse*1.8; break;
      case "roll": tilt = .32*swing(1); left = -pulse; right = pulse; squash -= .23*pulse; break;
      case "spring": y -= 30*pulse; squash -= .18*Math.max(0,Math.sin(phase*tau*2)); left = right = 1.5*pulse; break;
      case "dustOff": left = -.9*bounce(3); right = -.9*bounce(2); tilt = -.12*pulse; break;
      case "balance": lean = .15*swing(2); left = right = 1.6*(1-phase); step = pulse*1.4; break;
      case "sit": squash -= .23*pulse; left = right = -.6*pulse; wag = .27*swing(2); break;
      case "taDa": right = 2.1*pulse; left = 1.25*pulse; tilt = .19*pulse; step = -pulse; break;
      case "victory": right = 2.1; left = -1; y -= 27*bounce(2); step = 1; break;
      case "salute": left = 2.65*pulse; tilt = -.14*pulse; squash += .07*pulse; break;
      case "applause": left = right = -.8 - .6*bounce(5); lean = .12*swing(1); wag = .3*swing(3); break;
      case "rainbow": x = 29*swing(1); y -= 33*pulse; tilt = .19*swing(1); left = right = 1.5; break;
      case "highFive": right = 2.55*pulse; lean = .13*pulse; y -= 19*pulse; break;
      case "prance": step = 1.4*swing(3); lean = .1*swing(3); left = right = -1; y -= 17*bounce(3); break;
      case "star": left = right = 1.7*pulse; ears = -.18*pulse; squash += .08*pulse; wag = .35*swing(2); break;
      case "thanks": left = right = -1.3; squash -= .19*bounce(1); ears = .32*bounce(1); tilt = .13*swing(1); break;
    }
    if (carried) { y -= 18; x = 0; }
    const paint = (shape: Path2D, fill: string, width = 0, stroke = ink) => {
      if (fill) { c.fillStyle = fill; c.fill(shape); }
      if (width) { c.strokeStyle = stroke; c.lineWidth = width; c.stroke(shape); }
    };
    const path = (data: string, fill: string, width = 0, stroke = ink) => paint(new Path2D(data),fill,width,stroke);
    const oval = (a:number,b:number,w:number,h:number,color:string,line=0) => {
      const shape = new Path2D();
      shape.ellipse(a,b,w,h,0,0,tau);
      paint(shape,color,line);
    };
    const scaleFactor = this.canvas.width / 400;
    c.setTransform(scaleFactor,0,0,scaleFactor,0,0);
    c.clearRect(0,0,400,400);
    c.lineJoin = c.lineCap = "round";
    if (!carried) oval(207,360,111+y*.6,13,"#86541a28");
    c.save();
    c.translate(185+x,354+y);
    c.rotate(lean);
    c.scale(1, squash * (sleeping ? .77 + .015*Math.sin(t*2) : 1));
    c.translate(-185,-354);
    // Tail pivots at its root, behind the feet.
    c.save();
    c.translate(241,315);
    c.rotate(wag + .09 * Math.sin(t*3));
    path("M-17 13C-4 -46 55 -9 81 -91Q91 -114 105 -89C151 1 62 64 -17 30Z",orange,6);
    path("M59 -45Q77 -66 84 -91Q92 -108 103 -86Q117 -58 114 -36L92 -48L90 -34L75 -47L73 -36Z",white);
    c.restore();
    oval(185,295,69,60,orange,6);
    oval(185,308,41,39,white);
    for (const side of [-1,1]) {
      oval(185+side*42,340-Math.max(0,step*side*16),26,19,"#693c30",6);
    }
    path("M214 246Q222 308 271 298L262 280L278 272L235 245Z","#378d79",5);
    oval(185,253,76,25,"#4bb69b",6);
    oval(185,277,10,10,"#ffd049",4);
    c.save();
    c.translate(185,181+(sad?7:0));
    c.rotate(tilt);
    // Mirrored ears and cheek tufts.
    for (const side of [-1,1]) {
      c.save();
      c.scale(side,1);
      c.translate(74,-60);
      c.rotate(ears+(sad?.31:sleeping?.52:0));
      path("M-56 -10Q-28 -63 22 -74Q43 -78 40 24Z",orange,6);
      path("M-22 -8Q0 -46 23 -53Q32 -35 26 7Z","#ffae96",4);
      c.restore();
    }
    const face = "M-113 -13Q-109 -70 -42 -82Q-56 -95 -34 -94L-8 -89Q-14 -106 4 -96L29 -85Q107 -78 113 -13L125 0L116 3L126 15C119 64 58 79 0 79C-58 79 -119 64 -126 15L-116 3L-125 0Z";
    path(face,orange,6);
    path("M-122 16Q-86 0 -40 27Q0 2 40 27Q86 0 122 16C111 61 55 76 0 76C-55 76 -111 61 -122 16",white);
    for (const side of [-1,1]) {
      c.save();
      c.scale(side,1);
      oval(76,26,loved ? 22 : 17,loved ? 12 : 9,pink);
      oval(51,-35,13,6,"#ffdc94");
      if (sad) path(angry?"M30 -13L63 -24":"M31 -25Q42 -14 60 -17","",6);
      if (move === "heartEyes" || move === "swoon") {
        path("M49 19C11 -6 39 -28 49 -10C59 -28 87 -6 49 19","#ff506a",3);
      } else if (sleeping || t%3.72>3.56 || (move==="wink" && side===1 && pulse>.2))
        path("M32 4Q48 17 65 4","",6);
      else if (delighted) path("M32 6Q48 -16 65 6","",7);
      else {
        c.translate(side*gaze,sad?7:0);
        oval(49,1,16,20,"#382320");
        oval(49,10,10,7,"#834630");
        oval(43,-6,6,6,"white");
        oval(55,6,3,3,"white");
        if (move==="cry") oval(57,23+(t*35)%30,6,9,"#74d6ff",2);
      }
      c.restore();
    }
    path("M-10 15C-9 9 9 9 10 15Q0 31 -10 15",ink,2);
    if (sad) path("M-14 40Q0 25 14 40","",5);
    else if (sleeping || move==="kiss" || move==="smooch" || move==="dangle") oval(0,34,6,move==="yawn"?6+pulse*10:move==="snore"?5+pulse*6:5,ink);
    else {
      path("M-13 33Q0 66 13 33Z","#ff8277",4);
      path("M-22 29Q-12 41 0 26Q12 41 22 29",white,4);
    }
    c.restore();
    for (const side of [-1,1]) {
      c.save();
      c.translate(185+side*59,286);
      c.rotate(-side*(side===1?right:left));
      oval(side*5,16,17,27,orange,5);
      oval(side*6,28,14,13,"#693c30");
      c.restore();
    }
    c.restore();
    c.font="1000 34px 'Nunito Variable',sans-serif";
    c.fillStyle=angry?"#ed472d":"#8376bf";
    if (sleeping) {
      for(let i=0;i<3;i++) {
        const p=(t/3+i/3)%1;
        c.globalAlpha=Math.sin(Math.PI*p);
        c.fillText("Z",282+48*p,161-112*p);
      }
      c.globalAlpha=1;
    } else if (sad) {
      c.fillStyle="#e45136";
      c.font="1000 48px 'Nunito Variable',sans-serif";
      c.fillText(angry?"!!":"!",335,112-16*bounce(3));
    } else if (loved) {
      for (let i = 0; i < 6; i++) {
        const p = (phase + i/6) % 1;
        const side = i%2 ? 1 : -1;
        c.save();
        c.translate(200 + side*(135 + 26*Math.sin(p*Math.PI)),300-260*p);
        c.rotate(side*.24);
        const scale = .45 + .82*Math.sin(p*Math.PI);
        c.scale(scale,scale);
        path("M0 16C-40 -11 -7 -25 0 -9C7 -25 40 -11 0 16",i%3 ? "#ff6181" : "#ff9d9e",2.8);
        c.restore();
      }
    } else if (carried) {
      for (const side of [-1,1]) {
        c.save();
        c.translate(193+side*146,106+phase*135);
        c.scale(side,1);
        path("M0 0v-39M14 12v-22","",6,"#edab49");
        c.restore();
      }
    } else {
      for (const [a,b,size] of [[40,145,1],[337,113,.86],[360,145,.5],[68,283,.55]]) {
        c.save(); c.translate(a,b+6*Math.sin(t*2+a));
        const scale=size*(1+.18*Math.sin(t*4+a));
        c.scale(scale,scale);
        path(delighted||move==="kiss"?"M0 16C-40 -11 -7 -25 0 -9C7 -25 40 -11 0 16":"M0 -21Q3 -3 16 0Q3 3 0 21Q-3 3 -16 0Q-3 -3 0 -21",delighted||move==="kiss"?pink:"#ffc749",3);
        c.restore();
      }
    }
  }
}