// episodes.js — "The Last Keeper": one shot per narration beat. Beat times come from timing.json (per language).
// A shot: { set, o (options or fn(g) -> options), cam: { z: [from, to], x: [from, to], y: [from, to] }, place, time, sfx }
import * as S from '../../engine/flat/sets.js';
const { C, LIGHT } = S;

const P = { // places, localized
  island: { ru: 'ЧЁРНЫЙ ЗУБ', en: 'BLACK TOOTH' }, lamp: { ru: 'МАЯК', en: 'LIGHTHOUSE' }, stairs: { ru: 'ЛЕСТНИЦА', en: 'STAIRS' },
  sea: { ru: 'МОРЕ', en: 'OPEN SEA' }, pier: { ru: 'ПРИЧАЛ', en: 'PIER' }, house: { ru: 'ДОМ СМОТРИТЕЛЯ', en: "KEEPER'S HOUSE" },
  police: { ru: 'УЧАСТОК', en: 'POLICE POST' }, shop: { ru: 'ЛАВКА', en: 'THE SHOP' }, street: { ru: 'ПОСЁЛОК', en: 'VILLAGE' },
  beach: { ru: 'БЕРЕГ', en: 'SHORE' }, past: { ru: 'ЧЁРНЫЙ ЗУБ', en: 'BLACK TOOTH' }, reef: { ru: 'РИФЫ', en: 'THE REEF' },
};
const who = (c, x, y, sc, pose, extra = {}) => Object.assign({ c, x, y, sc, pose }, extra);
const push = (z0 = 1, z1 = 1.1, x = 540, y = 960) => ({ z: [z0, z1], x: [x, x], y: [y, y] });

// ------------------------------------------------------------------ episode 1
const E1 = [
  { set: 'exterior', o: g => ({ storm: true, beam: 'die', dieAt: g.markIn('off') ?? 1.6, lightning: [.25, 3.2] }), cam: push(1.12, 1.0, 560, 900), place: P.island, time: '23:40', sfx: ['storm'] },
  { set: 'lampRoom', o: { lamp: 'on', lensX: 430, who: [who('stepanych', 820, 1640, 150, { look: -.5, expr: 'neutral', armL: [10, 30] })] }, cam: push(1.0, 1.1, 600, 980), place: P.lamp, time: '21:00', sfx: ['hum'] },
  { set: 'stairs', o: { c: 'stepanych', lantern: true }, cam: push(1.0, 1.08, 540, 1050), place: P.stairs, time: '20:57', sfx: ['steps'] },
  { set: 'tally', o: {}, cam: { z: [1.0, 1.25], x: [540, 600], y: [900, 900] }, place: P.stairs, time: '20:58', sfx: ['chalk'] },
  { set: 'seaView', o: { mood: 'dusk', buoy: true, lighthouseFar: 880 }, cam: push(1.0, 1.08, 520, 1000), place: P.sea, time: '19:10', sfx: ['waves', 'bell'] },
  { set: 'pier', o: { arrive: true }, cam: push(1.0, 1.07, 540, 1150), place: P.pier, time: '18:30', sfx: ['motor', 'gulls'] },
  { set: 'room', o: { bg: 'boat', L: { dir: [.7, -.7], shadow: [.6, .55, .75], skin: [.8, .65, .7], d: .4 },
      who: [who('marina', 250, 2050, 170, { look: .5, expr: 'neutral' }), who('gosha', 700, 2350, 270, { look: -.35, expr: 'happy', armR: [60, 70] }, { talk: 'gosha' })] }, cam: push(1.0, 1.08, 560, 1000), place: P.pier, time: '18:32', sfx: ['laugh'] },
  { set: 'room', o: { bg: 'kitchen', who: [who('marina', 280, 1840, 155, { look: .45, expr: 'focused', legs: 'sit' }), who('stepanych', 780, 1840, 160, { look: -.45, expr: 'focused', legs: 'sit', armL: [30, 60] }, { talk: 'stepanych' })],
      extra: ctx => { S.table(ctx); mug(ctx, 430); mug(ctx, 650, '#e0b24f'); } }, cam: push(1.02, 1.12, 560, 1000), place: P.house, time: '19:40' },
  { set: 'room', o: { bg: 'kitchen', who: [who('marina', 300, 2600, 300, { look: .3, expr: 'worried', gazeY: 1 }, { filter: 'blur(5px)' })],
      extra: ctx => { S.table(ctx, 1250); mug(ctx, 560, '#d9e2ea', 1.9, 1180); mug(ctx, 800, '#e0b24f', 1.9, 1180); } }, cam: push(1.05, 1.18, 680, 1150), place: P.house, time: '19:44', sfx: ['clink'] },
  { set: 'exterior', o: { storm: true, beam: 'off', lightning: [.4, 1.3] }, cam: push(1.0, 1.06, 560, 880), place: P.island, time: '20:55', sfx: ['thunder'] },
  { set: 'lampRoom', o: g => ({ lamp: 'ignite', at: g.markIn('nine') ?? .2, lensX: 430, who: [who('stepanych', 820, 1640, 150, { look: -.5, expr: 'smile', armL: [70, 40] })] }), cam: push(1.08, 1.0, 560, 900), place: P.lamp, time: '21:00', sfx: ['ignite'] },
  { set: 'lampRoom', o: g => ({ lamp: 'die', at: g.markIn('dark') ?? 1.1, lensX: 430, lightning: [.2], who: [who('stepanych', 820, 1640, 150, t => ({ look: -.5, expr: t > (g.markIn('dark') ?? 1.1) + .1 ? 'surprised' : 'neutral' }))] }), cam: push(1.0, 1.12, 640, 1000), place: P.lamp, time: '23:40', sfx: ['powerdown'] },
  { set: 'stairs', o: { c: 'stepanych', lantern: true, run: true, follow: 'marina' }, cam: push(1.0, 1.08, 540, 1050), place: P.stairs, time: '23:41', sfx: ['run'] },
  { set: 'cableShot', o: {}, cam: push(1.0, 1.15, 560, 920), place: P.stairs, time: '23:44', sfx: ['spark'] },
  { set: 'room', o: g => ({ bg: 'radio', extra: (ctx, t) => { const on = g.markIn('alive'); S.radio(ctx, t, 540, 1000, 1.25, on != null && t > on ? .5 + .5 * Math.sin(t * 20) : 0, on == null || t > on ? 1 : 0); } }), cam: push(1.0, 1.15, 540, 960), place: P.lamp, time: '23:46', sfx: ['static'] },
  { set: 'room', o: { bg: 'radio', extra: (ctx, t) => { S.radio(ctx, t, 540, 1000, 1.6, .3 + .3 * Math.sin(t * 13), 1); cobweb(ctx); } }, cam: push(1.15, 1.3, 600, 1000), place: P.lamp, time: '23:46', sfx: ['static'] },
  { set: 'room', o: g => ({ bg: 'radio', L: LIGHT.green, who: [who('stepanych', 540, 2500, 270, { look: 0, expr: 'scared', sweat: true, lookY: .3 })],
      extra: (ctx, t) => S.radio(ctx, t, 540, 1580, 1.0, g.mouth('radio'), 1) }), cam: push(1.0, 1.1, 540, 1050), place: P.lamp, time: '23:47', sfx: ['static'] },
  { set: 'choice', o: g => ({ c: 'stepanych', expr: 'worried', bg: 'lamp', A: { ru: 'Зажечь огонь', en: 'Light the fire', icon: 'fire' }, B: { ru: 'Ответить\nпо радио', en: 'Answer\nthe radio', icon: 'radio' } }), cam: push(1.0, 1.06, 540, 960), place: P.lamp, time: '23:48', sfx: ['sting'] },
];

// ------------------------------------------------------------------ episode 2
const E2 = [
  { set: 'exterior', o: g => ({ storm: true, beam: 'on', answer: true, answerAt: g.markIn('answer') ?? 2.4 }), cam: push(1.1, 1.0, 420, 1000), place: P.island, time: '23:52', sfx: ['storm'] },
  { set: 'seaView', o: { mood: 'night', reef: true, storm: true, darkBoat: { x: 200, v: 40, y: 1240, s: .8 }, lightning: [1.2] }, cam: push(1.0, 1.08, 540, 1050), place: P.reef, time: '23:53', sfx: ['waves', 'thunder'] },
  { set: 'lampRoom', o: { lamp: 'on', lensX: 700, who: [who('stepanych', 330, 1640, 165, { look: -.6, expr: 'worried', armR: [125, 110], armL: [125, 110] }, { binoc: true })] }, cam: push(1.0, 1.1, 420, 980), place: P.lamp, time: '23:54' },
  { set: 'room', o: { bg: 'dark', L: LIGHT.warmR, who: [who('stepanych', 520, 2600, 300, { look: .2, expr: 'scared' }, { talk: 'stepanych' })], extra: (ctx, t) => S.glow(ctx, 1000, 1300, 700, '#ffb050', .7) }, cam: push(1.0, 1.1, 540, 1000), place: P.lamp, time: '23:55' },
  { set: 'seaView', o: { mood: 'morning', beach: true }, cam: push(1.0, 1.1, 540, 1100), place: P.beach, time: '07:10', sfx: ['waves', 'gulls'] },
  { set: 'room', o: { bg: 'police', who: [who('marina', 230, 1900, 160, { look: .5, expr: 'focused' }), who('sergeant', 760, 1950, 165, { look: -.4, expr: 'smug', legs: 'sit' })], extra: ctx => { desk(ctx); } }, cam: push(1.0, 1.08, 540, 1050), place: P.police, time: '13:20', sfx: ['door'] },
  { set: 'room', o: { bg: 'police', who: [who('sergeant', 560, 2600, 300, { look: -.25, expr: 'smug', armR: [40, 80] }, { talk: 'sergeant' })] }, cam: push(1.0, 1.08, 560, 1000), place: P.police, time: '13:21' },
  { set: 'knife', o: {}, cam: push(1.15, 1.35, 620, 1150), place: P.police, time: '13:22', sfx: ['sting'] },
  { set: 'room', o: { bg: 'police', who: [who('marina', 540, 2600, 300, { look: .3, expr: 'worried', gazeX: 1 })] }, cam: push(1.0, 1.08, 540, 1000), place: P.police, time: '13:22' },
  { set: 'street', o: {}, cam: push(1.0, 1.1, 600, 1000), place: P.street, time: '20:15', sfx: ['phone'] },
  { set: 'room', o: { bg: 'shop', who: [who('zina', 700, 1950, 165, { look: -.5, expr: 'worried', armL: [80, 20] })], extra: (ctx, t) => { counter(ctx); paper(ctx, 540, 1350); C.marina.draw(ctx, 250, 2350, 200, { look: .6, expr: 'focused', armR: [60, 40] }, LIGHT.warmR); } }, cam: push(1.0, 1.08, 540, 1050), place: P.shop, time: '20:40', sfx: ['bell'] },
  { set: 'newspaper', o: {}, cam: { z: [1.0, 1.25], x: [540, 560], y: [900, 1000] }, place: P.shop, time: '20:41', sfx: ['paper'] },
  { set: 'exterior', o: { storm: true, beam: 'off', sepia: true, lightning: [.6] }, cam: push(1.0, 1.08, 560, 880), place: P.past, time: '1994', sfx: ['thunder'] },
  { set: 'newspaper', o: g => ({ note: g.markIn('drown') ?? 2.5 }), cam: { z: [1.05, 1.15], x: [560, 560], y: [1180, 1260] }, place: P.shop, time: '20:42', sfx: ['pen'] },
  { set: 'room', o: { bg: 'shop', L: LIGHT.warmR, who: [who('zina', 520, 2550, 290, { look: .25, expr: 'worried' }, { talk: 'zina' })] }, cam: push(1.0, 1.1, 540, 1000), place: P.shop, time: '20:43' },
  { set: 'room', o: { bg: 'corridor', L: LIGHT.back, who: [who('sergeant', 560, 1200, 82, { look: -.2, expr: 'angry' }, { filter: 'brightness(0.28) saturate(0.6)' }), who('marina', 880, 2500, 250, { look: -.55, expr: 'scared', armL: [25, 80], sweat: true })] }, cam: push(1.0, 1.1, 560, 1000), place: P.lamp, time: '23:30', sfx: ['run', 'door'] },
  { set: 'room', o: { bg: 'night', L: LIGHT.dark, who: [who('sergeant', 540, 2600, 300, { look: .15, expr: 'angry', armR: [70, 60] }, { talk: 'sergeant' })], extra: (ctx, t) => { S.glow(ctx, 900, 1500, 300, '#e8f0ff', .8); } }, cam: push(1.0, 1.12, 540, 1000), place: P.lamp, time: '23:31', sfx: ['sting'] },
  { set: 'choice', o: { c: 'marina', expr: 'worried', bg: 'corridor', A: { ru: 'Задержать\nсержанта', en: 'Hold off\nthe sergeant', icon: 'stop' }, B: { ru: 'Предупредить\nСтепаныча', en: 'Warn\nStepanych', icon: 'run' } }, cam: push(1.0, 1.06, 540, 960), place: P.lamp, time: '23:31', sfx: ['sting'] },
];

// ------------------------------------------------------------------ episode 3
const E3 = [
  { set: 'room', o: g => ({ bg: 'radio', extra: (ctx, t) => S.radio(ctx, t, 540, 1000, 1.4, .4 + .4 * Math.sin(t * 17), 1) }), cam: push(1.2, 1.0, 540, 960), place: P.lamp, time: '23:33', sfx: ['static'] },
  { set: 'stairs', o: { c: 'marina', run: true, expr: 'scared' }, cam: push(1.0, 1.08, 540, 1050), place: P.stairs, time: '23:34', sfx: ['run'] },
  { set: 'room', o: g => ({ bg: 'radio', L: LIGHT.green, who: [who('stepanych', 600, 1950, 165, { look: -.3, expr: 'tired', legs: 'sit' })], extra: (ctx, t) => { S.table(ctx, 1420, '#3a2a2a'); S.radio(ctx, t, 300, 1300, .6, .3, 1); } }), cam: push(1.0, 1.08, 540, 1050), place: P.lamp, time: '23:35' },
  { set: 'room', o: g => ({ bg: 'radio', extra: (ctx, t) => S.radio(ctx, t, 540, 1000, 1.5, g.mouth('alexei'), 1) }), cam: push(1.1, 1.25, 540, 960), place: P.lamp, time: '23:35', sfx: ['static'] },
  { set: 'photo', o: {}, cam: push(1.0, 1.2, 540, 980), place: P.past, time: '1994' },
  { set: 'room', o: { bg: 'dark', L: LIGHT.green, who: [who('stepanych', 540, 2600, 300, { look: 0, expr: 'sad', lid: 1 })], extra: (ctx, t) => S.glow(ctx, 540, 1700, 700, '#7cf0a8', .35) }, cam: push(1.0, 1.12, 540, 1000), place: P.lamp, time: '23:36' },
  { set: 'seaView', o: { mood: 'night', storm: true, darkBoat: { x: 540, v: 0, y: 1300, s: 1.3, crew: [{ c: 'alexei', x: -120, sc: 72, pose: { look: .3, expr: 'focused' } }] } }, cam: push(1.0, 1.1, 540, 1000), place: P.sea, time: '23:36', sfx: ['waves', 'motor'] },
  { set: 'pierNight', o: {}, cam: push(1.0, 1.08, 540, 1000), place: P.pier, time: '23:37', sfx: ['waves'] },
  { set: 'knife', o: {}, cam: push(1.35, 1.15, 620, 1150), place: P.police, time: '23:37' },
  { set: 'seaView', o: { mood: 'night', storm: true, reef: true, darkBoat: { x: 100, v: 60, y: 1240, s: .9, crew: [{ c: 'alexei', x: -120, sc: 72, pose: { look: .5, expr: 'scared' } }] }, lightning: [1.0] }, cam: push(1.0, 1.1, 540, 1050), place: P.reef, time: '23:38', sfx: ['waves', 'thunder'] },
  { set: 'seaView', o: { mood: 'night', storm: true, reef: true, splash: true, lightning: [.3] }, cam: push(1.15, 1.3, 540, 1200), place: P.reef, time: '23:38', sfx: ['crash'] },
  { set: 'seaView', o: { mood: 'night', storm: true, patrol: true }, cam: push(1.0, 1.08, 600, 1000), place: P.sea, time: '23:38', sfx: ['siren'] },
  { set: 'seaView', o: { mood: 'night', storm: true, patrol: true, lightning: [1.5] }, cam: push(1.1, 1.2, 760, 1000), place: P.sea, time: '23:39', sfx: ['motor'] },
  { set: 'lever', o: { tremble: true }, cam: push(1.0, 1.15, 540, 1000), place: P.lamp, time: '23:39', sfx: ['heart'] },
  { set: 'room', o: { bg: 'radio', L: LIGHT.green, who: [who('marina', 540, 2600, 300, { look: -.2, expr: 'worried' }, { talk: 'marina' })] }, cam: push(1.0, 1.1, 540, 1000), place: P.lamp, time: '23:39' },
  { set: 'room', o: g => ({ bg: 'radio', extra: (ctx, t) => S.radio(ctx, t, 540, 1000, 1.5, g.mouth('alexei'), 1) }), cam: push(1.0, 1.2, 540, 960), place: P.lamp, time: '23:40', sfx: ['static'] },
  { set: 'stairs', o: { shadow: true, c: 'none' }, cam: push(1.0, 1.1, 540, 1000), place: P.stairs, time: '23:40', sfx: ['steps'] },
  { set: 'choice', o: { c: 'stepanych', expr: 'worried', bg: 'lamp', A: { ru: 'Зажечь огонь —\nспасти жизнь', en: 'Light it —\nsave his life', icon: 'heart' }, B: { ru: 'Оставить тьму —\nспасти свободу', en: 'Keep it dark —\nsave his freedom', icon: 'moon' } }, cam: push(1.0, 1.06, 540, 960), place: P.lamp, time: '23:41', sfx: ['sting'] },
];

export const EPISODES = { 1: E1, 2: E2, 3: E3 };
export const TITLE = { ru: 'ПОСЛЕДНИЙ СМОТРИТЕЛЬ', en: 'THE LAST KEEPER' };

// ------------------------------------------------------------------ small props used above
function mug(ctx, x, c = '#d9e2ea', s = 1, y = 1320) {
  ctx.save(); ctx.translate(x, y); ctx.scale(s, s);
  ctx.fillStyle = c; ctx.fillRect(-32, 0, 64, 64); ctx.strokeStyle = c; ctx.lineWidth = 10; ctx.beginPath(); ctx.arc(36, 30, 16, -1.3, 1.3); ctx.stroke();
  ctx.fillStyle = 'rgba(30,30,50,.25)'; ctx.fillRect(6, 0, 26, 64); ctx.fillStyle = '#3a2420'; ctx.fillRect(-28, 2, 56, 8);
  ctx.restore();
}
function cobweb(ctx) {
  ctx.strokeStyle = 'rgba(220,225,240,.35)'; ctx.lineWidth = 2;
  for (let i = 0; i < 6; i++) { ctx.beginPath(); ctx.moveTo(110, 700); ctx.lineTo(110 + Math.cos(i * .3) * 260, 700 + Math.sin(i * .3) * 260); ctx.stroke(); }
  for (let r = 60; r < 260; r += 50) { ctx.beginPath(); ctx.arc(110, 700, r, 0, 1.6); ctx.stroke(); }
  ctx.fillStyle = 'rgba(200,200,210,.12)'; ctx.fillRect(130, 760, 820, 30);
}
function desk(ctx) { ctx.fillStyle = '#5a3a30'; ctx.fillRect(420, 1500, 800, 40); ctx.fillStyle = '#3e2822'; ctx.fillRect(440, 1540, 760, 500); ctx.fillStyle = '#e8e2d6'; ctx.fillRect(640, 1470, 140, 30); ctx.fillStyle = '#2a7ac8'; ctx.fillRect(840, 1488, 60, 10); ctx.fillStyle = '#c9d0dc'; ctx.fillRect(820, 1482, 90, 8); }
function counter(ctx) { ctx.fillStyle = '#6a4434'; ctx.fillRect(-500, 1380, 2100, 40); ctx.fillStyle = '#4a2e26'; ctx.fillRect(-500, 1420, 2100, 700); }
function paper(ctx, x, y) { ctx.save(); ctx.translate(x, y); ctx.rotate(-.1); ctx.fillStyle = '#e6dcc6'; ctx.fillRect(-90, -60, 180, 120); ctx.fillStyle = '#7a7060'; for (let i = 0; i < 4; i++) ctx.fillRect(-70, -40 + i * 24, 140 - (i % 2) * 40, 8); ctx.restore(); }
