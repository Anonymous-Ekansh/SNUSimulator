import { courts } from '../data/foodCourts';
import { footprintDistance } from '../environment/spatial';
import { trail } from './trail';
import { Vector3, type Scene, type PerspectiveCamera } from 'three';
import type { InteriorManager } from '../interiors/manager';
import type { PlayerController } from '../player/controller';
import type { GameUi } from '../ui/gameUi';
import type { CampusMap } from '../ui/campusMap';
import type { CharacterStyle, CharacterColors } from '../player/character';
import { dateKey, HuntEngine, rewards, themes, type Place } from './engine';
import { completion } from './code';
import './hunt.css';

interface Host {
  scene: Scene;
  player: PlayerController;
  interiors: InteriorManager;
  ui: GameUi;
  map: CampusMap;
  camera: PerspectiveCamera;
  canopies: { x: number; z: number; r: number }[];
  trailEnabled(): boolean | undefined;
  hour(): number;
  setHour(hour: number): void;
  open(): void;
  close(): void;
  go(place: Place): void;
  equip(colors: Partial<CharacterColors>, style: Partial<CharacterStyle>): void;
  name(): string;
  friend(): { name: string; title?: string; x: number; y: number; z: number } | null;
}
const $ = <T extends HTMLElement = HTMLElement>(selector: string) => document.querySelector<T>(selector)!;
const button = (action: string, label: string, extra = '') =>
  `<button type="button" data-hunt="${action}" ${extra}>${label}</button>`;
const time = (ms: number) =>
  Math.floor(ms / 60000) + ':' + String(Math.floor(ms / 1000) % 60).padStart(2, '0');
const node = (id: string, parent: HTMLElement = document.body) => {
  const div = document.createElement('div');
  div.id = id;
  parent.append(div);
  return div;
};
function chime() {
  try {
    const audio = new AudioContext();
    for (const [i, f] of [523, 659, 784].entries()) {
      const osc = audio.createOscillator(),
        gain = audio.createGain(),
        t = audio.currentTime + i * 0.085;
      osc.frequency.value = f;
      gain.gain.setValueAtTime(0.035, t);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.42);
      osc.connect(gain).connect(audio.destination);
      osc.start(t);
      osc.stop(t + 0.43);
    }
    setTimeout(() => void audio.close(), 1200);
  } catch {
    /* Sound is optional. */
  }
}
export function mount(host: Host) {
  const { ui, map, interiors, player } = host;
  const query = new URLSearchParams(location.search),
    shared = query.get('hunt');
  const engine = new HuntEngine(shared && /^\d{1,10}$/.test(shared) ? Number(shared) >>> 0 : undefined);
  const hud = node('hunt-hud'),
    journal = node('hunt-journal', $('.map-shell')),
    spark = node('hunt-spark'),
    friend = node('hunt-friend');
  hud.hidden = journal.hidden = friend.hidden = true;
  if (shared && /^\d{1,10}$/.test(shared)) {
    const url = new URL(location.href);
    url.searchParams.delete('hunt');
    history.replaceState(history.state, '', url);
  }
  hud.setAttribute('aria-label', 'The SNU Hunt');
  hud.setAttribute('role', 'region');
  hud.setAttribute('aria-live', 'polite');
  $('#map-close').insertAdjacentHTML(
    'beforebegin',
    button('tab', '✉ Hunt', 'id="hunt-tab" class="btn ghost"'),
  );
  const tab = $('#hunt-tab');
  const flight = trail(host.scene, player);
  const projected = new Vector3();
  const courtShapes = map.places.filter((p) => courts.has(p.id));
  const shore = map.places.find((p) => p.id === 'way/369162950')?.poly;
  const mapTitle = $('.map-head h2'),
    originalTitle = mapTitle.textContent;
  const tip =
    'Read the letter, find its location and pick up the next envelope. Each hint costs a star down to one. Skipping time is free.';
  let previousWait = -1;
  let collapsed = ui.coarsePointer && engine.run.phase === 'active',
    message = '',
    panel = false;
  let lastMode = '',
    lastIndoor = '',
    lastHour = -1,
    wasNear = false;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const stamp = (id: string) => rewards.stamps[id as keyof typeof rewards.stamps];
  function showPanel(on: boolean) {
    mapTitle.textContent = on ? 'The SNU Hunt' : originalTitle;
    panel = on;
    journal.hidden = !on;
    $('.map-shell').classList.toggle('hunt-open', on);
    tab.textContent = on ? 'Map' : '✉ Hunt';
    tab.setAttribute('aria-pressed', String(on));
    if (!on) requestAnimationFrame(() => ui.redrawFullMap());
    else journal.scrollTop = 0;
  }
  function share() {
    const r = engine.run;
    return (
      'The SNU Hunt · ' +
      time(r.end - r.start) +
      ' · ' +
      '★'.repeat(engine.stars) +
      ' · 7/7 stamps\n' +
      location.origin +
      location.pathname +
      '?hunt=' +
      r.seed
    );
  }
  function render() {
    const r = engine.run,
      p = engine.passport,
      { clue, place, timed } = engine.current;
    const done = r.phase === 'complete',
      arrived = r.phase === 'arrived',
      intro = r.phase === 'intro';
    const stampInfo = stamp(place.theme);
    const dots = engine.route
      .map(
        (s, i) =>
          `<span class="${i < r.index || done || (arrived && i === r.index) ? 'sealed' : i === r.index ? 'current' : ''}">${i <= r.index ? stamp(s.place.theme).icon : '·'}</span>`,
      )
      .join('');
    const stars = '★'.repeat(engine.stars) + '☆'.repeat(3 - engine.stars);
    const top = `<div class="hunt-line"><b>✉ &nbsp; The SNU Hunt</b><span>${r.index + 1} / 7</span>${button('fold', '−', 'aria-label="Collapse letter"')}</div>`;
    const hints = clue.hints
      .slice(0, r.hints)
      .map((h, i) => '<p class="hunt-hint">' + (i + 1) + ' · ' + h + '</p>')
      .join('');
    const clueBody = `<div class="hunt-line"><small>${themes.find((t) => t.id === place.theme)!.label}</small><small>${clue.difficulty}</small></div>
  <p class="hunt-prose">${clue.text}</p>
  <small>${place.roomCode ? 'Walk into the auditorium' : place.theme === 'hostel' ? 'Stop at reception' : courts.has(place.mapId) ? 'Walk under the gallery' : place.kind === 'indoor' ? 'Enter the building' : 'Find it outdoors'}${timed ? ' · At dusk, 18–19h' : ''}</small>
  ${hints}<div class="hunt-actions">${r.hints < 3 ? button('hint', 'Hint', 'disabled aria-live="off"') : ''}${button('check', 'Check I’m here')}${timed ? button('skip', 'Skip time') : ''}</div>`;
    const code = done && completion(r.seed, r.route, rewards.realWorld);
    const spot = rewards.finale.spots.find((s) => s.placeId === place.id);
    const result = `<div class="hunt-result"><strong>${stars}</strong><h2>${rewards.finale.title}</h2><b>${time(r.end - r.start)} · 7 stamps · Best ${time(r.best)}</b>
  <p>${spot?.label ?? rewards.finale.subtitle}${r.daily ? ' · Daily streak ' + p.streak : ''}</p>
  ${code ? '<p>' + rewards.realWorld.prizeText + ' · ' + code + '</p>' : ''}
  ${button('share', 'Copy result')} ${button('passport', 'My rewards')}</div>`;
    const found = `<div class="hunt-found"><small>${stampInfo.icon} &nbsp; STAMP COLLECTED</small><h2>${place.name}</h2><i>${stampInfo.message}</i><p>${clue.reveal}</p>
  ${button('pickup', r.index === 5 ? '✉ Open finale letter' : '✉ Pick up next letter')}${ui.coarsePointer ? '' : ' <kbd>L</kbd>'}</div>`;
    const letter = done ? result : arrived ? found : clueBody;
    const note = `<div class="hunt-note" role="status"></div>`;
    hud.classList.toggle('folded', collapsed);
    hud.classList.toggle('inside', interiors.isInside);
    hud.innerHTML = collapsed
      ? button(
          'fold',
          `✉ &nbsp; ${arrived ? 'Pick up' : done ? 'Solved' : r.index + 1 + ' / 7'}`,
          'aria-label="Open hunt letter"',
        )
      : top +
        (intro
          ? `<h2>Your first clue</h2><p>Solve six riddles. Pick up a letter at each stop.</p>${button('read', ui.coarsePointer ? 'Read letter' : 'Read letter · L')} ${button('fold', 'Later')}`
          : `<div class="hunt-progress">${dots}</div>${letter}${note}<div class="hunt-foot">${button('passport', ui.coarsePointer ? 'Passport ↗' : 'Passport · J')}<small>${ui.coarsePointer ? stars : 'L fold · H hint · K check'}</small></div>`);
    const cards = Object.values(p.cards);
    const escape = (value: string) => String(value).replaceAll('&', '&amp;').replaceAll('<', '&lt;');
    const cosmetics = rewards.cosmetics as Record<string, { label: string }>;
    journal.innerHTML = `<section class="hunt-paper"><small>THE SNU HUNT &nbsp; / &nbsp; LETTER ${r.index + 1} OF 7</small>
   ${letter}${note}
   ${!done && !arrived ? button('area', r.area ? 'View search area' : 'Show area on map · 2 hints') : ''}
   <p>${stars} &nbsp; ${r.cost} hint points · ${p.streak} day streak</p>
   <div class="hunt-actions">${button('new', 'New hunt')}${button('restart', 'Restart')}${rewards.daily.enabled ? button('daily', 'Daily hunt') : ''}${button('intro', 'How to play')}</div></section>
   <section><small>COLLECTED ACROSS RUNS</small><h2>Hunt Passport · ${cards.length}</h2>
   <p id="hunt-title"></p>
   ${p.unlock.map((id) => (id === 'trail' ? button('trail', 'Flight trail ' + (p.trail ? '✓' : 'off')) : cosmetics[id] ? button('wear-' + id, 'Wear ' + cosmetics[id].label) : '')).join(' ')}
   <div class="hunt-chapters">${themes.map((t) => `<div>${t.icon} ${t.flavour} · ${t.placeIds.filter((id) => p.cards[id]).length}/${t.placeIds.length}<br><small>${rewards.themeRewards[t.id as keyof typeof rewards.themeRewards].label}</small></div>`).join('')}</div>
   ${p.days.map((d) => '<small>✦ ' + rewards.daily.stampLabel + ' · ' + escape(d) + '</small>').join(' ')}
   <h3>This expedition</h3>${engine.route
     .slice(0, r.index + Number(arrived || done))
     .map(
       (s, i) =>
         '<details><summary>' +
         stamp(s.place.theme).icon +
         ' ' +
         s.place.name +
         '</summary>' +
         s.clue.reveal +
         s.clue.hints
           .slice(0, r.used[i] & 3)
           .map((h) => '<p class="hunt-hint">' + h + '</p>')
           .join('') +
         (r.used[i] & 4 ? '<p>Search circle used</p>' : '') +
         '</details>',
     )
     .join('')}
   <h3>Stamp collection</h3>${cards.map((c) => '<details><summary>' + escape(c.icon) + ' ' + escape(c.place) + '</summary>' + escape(c.reveal) + '</details>').join('')}</section>`;
    $('#hunt-title').innerText = p.title
      ? host.name() + '\n' + p.title
      : 'Collect a full chapter to unlock its outfit.';
    if (done && !collapsed) {
      const name = document.createElement('div');
      name.className = 'hunt-name';
      name.innerText = host.name() + '\n' + p.title;
      hud.querySelector('.hunt-result')?.prepend(name);
    }
    const area = (map.huntArea =
      r.area && !arrived && !done
        ? { x: Math.round(place.x / 150) * 150, z: Math.round(place.z / 150) * 150 }
        : null);
    if (area && ui.isMapOpen()) ui.redrawFullMap();
    previousWait = -1;
    updateWait();
    feedback(message);
  }
  function feedback(msg: string) {
    message = msg;
    for (const el of document.querySelectorAll('.hunt-note')) el.textContent = msg;
  }
  function updateWait() {
    const wait = engine.wait;
    if (wait === previousWait) return;
    previousWait = wait;
    for (const el of document.querySelectorAll<HTMLButtonElement>('[data-hunt=hint]')) {
      const label = wait ? 'Hint · ' + wait + 's' : 'Hint ' + (engine.run.hints + 1);
      if (el.textContent !== label) {
        el.textContent = label;
        el.disabled = wait > 0;
      }
    }
  }
  function burst() {
    if (reduced.matches) return;
    const fireworks =
      rewards.finale.spots.find((s) => s.placeId === engine.current.place.id)?.effect === 'fireworks';
    for (let i = 0; i < 34; i++) {
      const dot = document.createElement('i');
      spark.append(dot);
      dot.style.left = 10 + 80 * Math.random() + '%';
      if (fireworks) {
        dot.style.left = '50%';
        dot.style.bottom = '58%';
        dot.style.borderRadius = '50%';
      }
      const angle = (Math.PI * 2 * i) / 34;
      const a = dot.animate(
        [
          { opacity: 0, transform: 'translateY(0)' },
          { opacity: 1, offset: 0.25 },
          {
            opacity: 0,
            transform: fireworks
              ? 'translate(' + Math.sin(angle) * 32 + 'vmin,' + Math.cos(angle) * 32 + 'vmin)'
              : 'translateY(-86dvh)',
          },
        ],
        { duration: 2600 + Math.random() * 1800, delay: Math.random() * 1100 },
      );
      a.onfinish = () => dot.remove();
    }
  }
  function finale() {
    const dest = engine.current.place;
    host.go(dest);
    host.setHour(rewards.finale.hour);
    engine.finish();
    if (engine.passport.trail) host.equip({}, { trail: true });
    chime();
    burst();
    collapsed = false;
    render();
  }
  function near() {
    const p = engine.current.place;
    if (p.kind === 'outdoor') {
      if (interiors.isInside) return false;
      if (courts.has(p.mapId)) {
        for (const shape of courtShapes)
          if (shape.id === p.mapId && shape.poly)
            return footprintDistance(shape.poly, player.x, player.z) === 0;
        return false;
      }
      if (p.id === 'central-vista' && host.canopies.length) {
        for (const roof of host.canopies)
          if (Math.hypot(player.x - roof.x, player.z - roof.z) <= roof.r) return true;
      }
      if (p.id === 'lake-snu' && shore) return footprintDistance(shore, player.x, player.z) <= 10;
      return Math.hypot(player.x - p.x, player.z - p.z) <= p.radius;
    }
    if (interiors.currentBuilding?.footprintId !== p.mapId) return false;
    if (!p.roomCode) return true;
    const interior = interiors.current!;
    for (const room of interior.rooms) {
      if (room.code !== p.roomCode || room.level !== interior.collision.level) continue;
      const dx = player.x - interior.origin.x,
        dz = player.z - interior.origin.z,
        c = Math.cos(interior.angle),
        s = Math.sin(interior.angle);
      const x = c * dx - s * dz,
        z = s * dx + c * dz,
        b = room.localRect;
      return x > b.x0 + 0.15 && x < b.x1 - 0.15 && z > b.z0 + 0.15 && z < b.z1 - 0.15;
    }
    return false;
  }
  function check(manual = false) {
    if (engine.run.phase !== 'active' && engine.run.phase !== 'intro') return;
    if (!near()) {
      if (manual)
        feedback(
          engine.current.place.roomCode
            ? 'Try stepping inside the auditorium.'
            : 'No envelope here yet. Look for another detail in the letter.',
        );
      return;
    }
    if (engine.current.timed && (host.hour() < 18 || host.hour() >= 19)) {
      feedback('Right spot! Wait for dusk or skip time.');
      return;
    }
    const previous = engine.passport.unlock.length;
    engine.arrive();
    hud.scrollTop = 0;
    message =
      previous < engine.passport.unlock.length
        ? 'Chapter complete · ' +
          rewards.themeRewards[engine.current.place.theme as keyof typeof rewards.themeRewards].label +
          ' unlocked'
        : '';
    collapsed = false;
    chime();
    render();
  }
  engine.listeners.add(() => check());
  function act(action: string) {
    const r = engine.run;
    message = '';
    if (action === 'fold' || action === 'read') hud.scrollTop = 0;
    if (action === 'tab') {
      showPanel(!panel);
      render();
      return;
    }
    if (action === 'passport') {
      if (!ui.isMapOpen()) {
        host.open();
        showPanel(true);
      } else {
        journal.querySelector('section:last-child')?.scrollIntoView();
        return;
      }
    }
    if (action === 'intro') {
      feedback(tip);
      return;
    }
    if (action === 'fold') {
      collapsed = !collapsed;
      engine.dismiss();
    }
    if (action === 'read') {
      engine.dismiss();
      collapsed = false;
    }
    if (action === 'check') {
      check(true);
      return;
    }
    if (action === 'hint' && !engine.wait) {
      engine.hint();
      collapsed = false;
    }
    if (action === 'area') {
      if (interiors.isInside) {
        feedback('Exit the building to see the campus search area.');
        return;
      }
      engine.area();
      showPanel(false);
    }
    if (action === 'skip') {
      host.setHour(18.25);
      feedback('Dusk set. Find the envelope.');
      check();
      return;
    }
    if (action === 'pickup') {
      if (ui.isMapOpen()) host.close();
      engine.pickup();
      wasNear = false;
      collapsed = false;
      hud.scrollTop = 0;
      if (r.phase === 'finale') {
        finale();
        return;
      }
    }
    if (action === 'share') {
      const text = share();
      if (navigator.clipboard)
        navigator.clipboard.writeText(text).then(
          () => feedback('Result copied.'),
          () => feedback(text),
        );
      else feedback(text);
      return;
    }
    if (action === 'daily' || action === 'restart' || action === 'new') {
      const day = dateKey();
      if (action === 'daily') engine.start(Number(day.replaceAll('-', '')), day);
      else if (action === 'restart') engine.start(r.seed, r.daily);
      else engine.start();
      engine.dismiss();
      collapsed = false;
      wasNear = false;
      journal.scrollTop = 0;
      if (ui.isMapOpen()) host.close();
    }
    if (action.startsWith('wear-')) {
      const id = action.slice(5) as keyof typeof rewards.cosmetics;
      if (!engine.passport.unlock.includes(id)) return;
      const { shirt, bike, outfit, hairStyle } = rewards.cosmetics[id] as {
        shirt?: string;
        bike?: string;
        outfit?: CharacterStyle['outfit'];
        hairStyle?: CharacterStyle['hairStyle'];
      };
      host.equip(
        {
          ...(shirt && { shirt: parseInt(shirt.slice(1), 16) }),
          ...(bike && { bike: parseInt(bike.slice(1), 16) }),
        },
        { ...(outfit && { outfit }), ...(hairStyle && { hairStyle }) },
      );
      message = 'Equipped ' + rewards.cosmetics[id].label;
    }
    if (action === 'trail') {
      engine.passport.trail = !engine.passport.trail;
      host.equip({}, { trail: engine.passport.trail });
      engine.save();
    }
    render();
  }
  for (const container of [hud, tab, journal])
    container.addEventListener('click', (e) => {
      const action = (e.target as HTMLElement).closest<HTMLButtonElement>('[data-hunt]')?.dataset.hunt;
      if (action) act(action);
    });
  window.addEventListener('keydown', (e) => {
    if (
      e.repeat ||
      (e.target instanceof HTMLElement && e.target.matches('input,textarea,select,[contenteditable]')) ||
      ui.getMode() !== 'explore' ||
      ui.isSheetOpen() ||
      e.metaKey ||
      e.ctrlKey ||
      e.altKey
    )
      return;
    if (e.code === 'KeyL')
      act(engine.run.phase === 'arrived' ? 'pickup' : engine.run.phase === 'intro' ? 'read' : 'fold');
    if (e.code === 'KeyH' && engine.run.phase === 'active') act('hint');
    if (e.code === 'KeyK') act('check');
    if (e.code === 'KeyJ') act('passport');
  });
  let next = 0;
  function tick(now: number) {
    flight(
      now,
      engine.passport.trail &&
        (host.trailEnabled() ?? true) &&
        !reduced.matches &&
        ui.getMode() === 'explore',
    );
    if (now < next) return;
    next = now + 200;
    const mode = ui.getMode(),
      indoor = interiors.currentBuilding?.id ?? '';
    hud.hidden = mode !== 'explore' || ui.isSheetOpen();
    if (lastMode !== mode) {
      if (mode !== 'map' && panel) showPanel(false);
      if (mode === 'map') render();
      lastMode = mode;
    }
    if (mode !== 'explore' && mode !== 'map') {
      friend.hidden = true;
      return;
    }
    updateWait();
    if (mode !== 'explore') {
      friend.hidden = true;
      return;
    }
    if (engine.run.phase === 'finale') {
      finale();
      return;
    }
    if (indoor !== lastIndoor) {
      hud.classList.toggle('inside', !!indoor);
      lastIndoor = indoor;
      engine.emit(indoor ? 'interiorEntered' : 'interiorExited');
    }
    const here = near();
    if (here && !wasNear) engine.emit('placeEntered');
    wasNear = here;
    if (lastHour !== host.hour()) {
      lastHour = host.hour();
      engine.emit('timeOfDayChanged');
    }
    const peer = host.friend();
    friend.hidden = true;
    if (peer?.title && !indoor) {
      projected.set(peer.x, peer.y + 2.15, peer.z).project(host.camera);
      if (Math.abs(projected.z) < 1) {
        friend.hidden = false;
        friend.style.left = 50 + 50 * projected.x + '%';
        friend.style.top = 50 - 50 * projected.y + '%';
        const name = peer.name + '\n' + peer.title;
        if (friend.textContent !== name) friend.textContent = name;
      }
    }
  }
  render();
  if (query.has('dev')) Object.assign(window, { __HUNT__: engine });
  return { tick, engine };
}
