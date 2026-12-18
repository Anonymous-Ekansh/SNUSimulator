import book from '../../data/hunt/riddles.json' with { type: 'json' };
import chapters from '../../data/hunt/themes.json' with { type: 'json' };
import rewards from '../../data/hunt/rewards.json' with { type: 'json' };

export { rewards };
export const themes = chapters.themes;
export type Place = (typeof book.places)[number];
export type Riddle = (typeof book.riddles)[number];
export type Stop = { place: Place; clue: Riddle; timed: boolean };
type Phase = 'intro' | 'active' | 'arrived' | 'finale' | 'complete';
type Stamp = { place: string; theme: string; icon: string; reveal: string };
type Passport = {
  cards: Record<string, Stamp>;
  unlock: string[];
  title: string;
  days: string[];
  streak: number;
  dismissed: boolean;
  trail: boolean;
};
type Run = {
  seed: number;
  daily: string;
  route: string[];
  phase: Phase;
  index: number;
  hints: number;
  cost: number;
  /** Low two bits count regular hints and bit 2 records the search circle. */
  used: number[];
  area: boolean;
  start: number;
  end: number;
  best: number;
  ready: number;
};
const key = 'snu.hunt.v1',
  passportKey = 'snu.hunt.passport.v1';
function read<T>(k: string, fallback: T): T {
  try {
    return JSON.parse(localStorage.getItem(k) ?? 'null') ?? fallback;
  } catch {
    return fallback;
  }
}
function write(k: string, v: unknown) {
  try {
    localStorage.setItem(k, JSON.stringify(v));
  } catch {
    /* session state remains live */
  }
}
export const dateKey = () => new Date().toISOString().slice(0, 10);
const pick = (seed: number) => {
  let n = seed >>> 0;
  return () => {
    n = (Math.imul(n, 1664525) + 1013904223) >>> 0;
    return n / 4294967296;
  };
};
export function routeFor(seed: number): Stop[] {
  const random = pick(seed);
  const choose = <T>(a: T[]) => a[Math.floor(random() * a.length)];
  for (let attempt = 0; attempt < 500; attempt++) {
    const pool = ['stem', 'food', 'curtain', 'hostel', 'sports', choose(themes).id];
    const route: Stop[] = [];
    for (let i = 0; i < 7; i++) {
      const theme = i < 6 ? pool.splice(Math.floor(random() * pool.length), 1)[0] : '';
      const prev = route.at(-1)?.place;
      const options = book.places.filter(
        (p) =>
          (i === 6 ? rewards.finale.spots.some((s) => s.placeId === p.id) : p.theme === theme) &&
          !route.some((s) => s.place.mapId === p.mapId) &&
          (!prev || Math.hypot(prev.x - p.x, prev.z - p.z) >= 40),
      );
      if (!options.length) break;
      const place = choose(options);
      const difficulty = i < 2 ? 'easy' : i < 4 ? 'medium' : 'hard';
      const clue = book.riddles.find((c) => c.placeId === place.id && c.difficulty === difficulty)!;
      route.push({ place, clue, timed: i < 6 && place.timed && random() < 0.22 });
    }
    const outdoors = route.slice(0, 6).filter((s) => s.place.kind === 'outdoor').length;
    if (route.length === 7 && outdoors >= 2 && outdoors <= 4) return route;
  }
  throw Error('No eligible hunt route');
}
function freshSeed() {
  const visited = read<string[]>('snu.visits', []);
  let seed = crypto.getRandomValues(new Uint32Array(1))[0];
  for (let i = 0; i < 6; i++, seed++)
    if (
      routeFor(seed)
        .slice(0, 2)
        .every((s) => !visited.includes(s.place.mapId))
    )
      break;
  return seed >>> 0;
}
type Signal = 'placeEntered' | 'interiorEntered' | 'interiorExited' | 'timeOfDayChanged';
export class HuntEngine {
  passport = read<Passport>(passportKey, {
    cards: {},
    unlock: [],
    title: '',
    days: [],
    streak: 0,
    dismissed: false,
    trail: false,
  });
  run!: Run;
  route!: Stop[];
  listeners = new Set<(event: Signal) => void>();
  emit(event: Signal) {
    for (const listener of this.listeners) listener(event);
  }
  constructor(seed?: number) {
    const old = read<Run | null>(key, null);
    const lastDaily = this.passport.days.at(-1);
    if (lastDaily && Date.parse(dateKey()) - Date.parse(lastDaily) > 86400000) this.passport.streak = 0;
    if (old && Number.isInteger(old.seed) && old.index >= 0 && old.index <= 6) {
      old.used ??= [];
      this.run = old;
      this.route = routeFor(old.seed);
      if (
        (seed === undefined || seed === old.seed) &&
        this.route.every((s, i) => old.route?.[i] === s.clue.id)
      )
        return;
    }
    this.start(seed);
  }
  start(seed = freshSeed(), daily = '') {
    this.route = routeFor(seed);
    const now = Date.now();
    this.run = {
      seed,
      daily,
      route: this.route.map((s) => s.clue.id),
      phase: this.passport.dismissed ? 'active' : 'intro',
      index: 0,
      hints: 0,
      cost: 0,
      used: [],
      area: false,
      start: now,
      end: 0,
      best: this.run?.best || 0,
      ready: now + 30000,
    };
    this.save();
  }
  save() {
    write(key, this.run);
    write(passportKey, this.passport);
  }
  get current() {
    return this.route[this.run.index];
  }
  get stars() {
    return this.run.cost <= rewards.stars.threeAtMostHints
      ? 3
      : this.run.cost <= rewards.stars.twoAtMostHints
        ? 2
        : rewards.stars.min;
  }
  get wait() {
    return Math.max(0, Math.ceil((this.run.ready - Date.now()) / 1000));
  }
  dismiss() {
    this.passport.dismissed = true;
    if (this.run.phase === 'intro') this.run.phase = 'active';
    this.save();
  }
  hint() {
    const r = this.run;
    if ((r.phase !== 'active' && r.phase !== 'intro') || this.wait || r.hints === 3 || r.index === 6) return;
    this.dismiss();
    r.cost++;
    r.hints++;
    r.used[r.index] = r.hints + (r.area ? 4 : 0);
    r.ready = Date.now() + 30000 * (r.hints + 1);
    this.save();
  }
  area() {
    if ((this.run.phase === 'active' || this.run.phase === 'intro') && !this.run.area) {
      this.dismiss();
      this.run.area = true;
      this.run.cost += 2;
      this.run.used[this.run.index] = 4 + this.run.hints;
      this.save();
    }
  }
  private stamp() {
    const { place, clue } = this.current,
      p = this.passport;
    const theme = place.theme as keyof typeof rewards.stamps;
    p.cards[place.id] = { place: place.name, theme, icon: rewards.stamps[theme].icon, reveal: clue.reveal };
    if (themes.find((t) => t.id === theme)!.placeIds.every((id) => p.cards[id]))
      this.unlock(rewards.themeRewards[theme].cosmetic);
  }
  private unlock(id: string) {
    if (!this.passport.unlock.includes(id)) this.passport.unlock.push(id);
  }
  arrive() {
    if (!['intro', 'active'].includes(this.run.phase)) return;
    this.dismiss();
    this.stamp();
    this.run.phase = 'arrived';
    this.save();
  }
  pickup() {
    const r = this.run;
    if (r.phase !== 'arrived') return;
    r.index++;
    r.hints = 0;
    r.area = false;
    r.ready = Date.now() + 30000;
    r.phase = r.index === 6 ? 'finale' : 'active';
    this.save();
  }
  finish() {
    const r = this.run,
      p = this.passport;
    if (r.phase !== 'finale') return;
    this.stamp();
    r.end = Date.now();
    r.phase = 'complete';
    const time = Math.max(1, r.end - r.start);
    r.best = Math.min(r.best || time, time);
    const f = rewards.finishRewards;
    this.unlock(f.firstFinish.cosmetic);
    if (this.stars >= 2) this.unlock(f.twoStars.cosmetic);
    if (this.stars === 3) this.unlock(f.threeStars.bikeSkin);
    p.title = p.unlock.includes(f.threeStars.bikeSkin) ? f.threeStars.title : f.any.title;
    if (rewards.bonus.trail && !p.unlock.includes('trail')) {
      this.unlock('trail');
      p.trail = true;
    }
    if (r.daily === dateKey() && !p.days.includes(r.daily)) {
      p.streak = p.days.includes(new Date(Date.parse(r.daily) - 86400000).toISOString().slice(0, 10))
        ? p.streak + 1
        : 1;
      p.days.push(r.daily);
    }
    this.save();
  }
}
