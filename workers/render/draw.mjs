// Desenho 2D em SVG. Cada frame é montado como SVG e rasterizado pelo resvg.
// Todos os personagens são formas originais criadas por código (sem imagens copiadas).
import { sceneStateAt } from './timeline.mjs';

const INK = '#1F2937';

export const esc = (s) =>
  String(s)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');

// Quebra o texto em linhas de até `max` caracteres (pt-BR com acentos).
export function wrap(text, max) {
  const words = String(text).trim().split(/\s+/);
  const lines = [];
  let cur = '';
  for (const w of words) {
    const next = cur ? `${cur} ${w}` : w;
    if (next.length > max && cur) {
      lines.push(cur);
      cur = w;
    } else {
      cur = next;
    }
  }
  if (cur) lines.push(cur);
  return lines;
}

// ---------- formas dos personagens (origem no centro, ~200 unidades de altura) ----------
const SHAPES = {
  cloud: (c) => ({
    body: `<g fill="${c}">
      <circle cx="-45" cy="10" r="42"/><circle cx="0" cy="-8" r="58"/>
      <circle cx="45" cy="10" r="42"/><circle cx="-20" cy="28" r="36"/><circle cx="22" cy="28" r="36"/></g>`,
    eyes: [{ x: -22, y: -6, r: 13 }, { x: 22, y: -6, r: 13 }],
    mouth: { x: 0, y: 24, w: 16 },
    top: -66,
  }),
  snail: (c, a) => ({
    body: `
      <ellipse cx="10" cy="58" rx="95" ry="22" fill="${c}"/>
      <line x1="66" y1="34" x2="70" y2="-6" stroke="${c}" stroke-width="6"/>
      <line x1="82" y1="34" x2="92" y2="-6" stroke="${c}" stroke-width="6"/>
      <circle cx="-25" cy="-20" r="50" fill="${a}" stroke="${INK}" stroke-width="4"/>
      <circle cx="-25" cy="-20" r="32" fill="${c}" stroke="${INK}" stroke-width="3"/>
      <circle cx="-25" cy="-20" r="14" fill="${a}"/>
      <circle cx="70" cy="34" r="26" fill="${c}"/>`,
    eyes: [{ x: 70, y: -8, r: 9 }, { x: 92, y: -8, r: 9 }],
    mouth: { x: 80, y: 44, w: 14 },
    top: -72,
  }),
  ball: (c, a) => ({
    body: `
      <circle cx="0" cy="0" r="80" fill="${c}" stroke="${a}" stroke-width="8"/>
      <path d="M-78 40 Q0 60 78 40" fill="none" stroke="${a}" stroke-width="8" opacity="0.6"/>
      <path d="M-70 62 Q0 78 70 62" fill="none" stroke="${a}" stroke-width="8" opacity="0.6"/>
      <ellipse cx="-38" cy="84" rx="22" ry="12" fill="${a}"/>
      <ellipse cx="38" cy="84" rx="22" ry="12" fill="${a}"/>`,
    eyes: [{ x: -26, y: -30, r: 13 }, { x: 26, y: -30, r: 13 }],
    mouth: { x: 0, y: -4, w: 22 },
    top: -80,
  }),
  star: (c, a) => {
    const pts = [];
    for (let i = 0; i < 10; i++) {
      const r = i % 2 === 0 ? 92 : 42;
      const ang = (Math.PI / 5) * i - Math.PI / 2;
      pts.push(`${(Math.cos(ang) * r).toFixed(1)},${(Math.sin(ang) * r).toFixed(1)}`);
    }
    return {
      body: `<polygon points="${pts.join(' ')}" fill="${c}" stroke="${a}" stroke-width="10" stroke-linejoin="round"/>`,
      eyes: [{ x: -20, y: -10, r: 12 }, { x: 20, y: -10, r: 12 }],
      mouth: { x: 0, y: 18, w: 18 },
      top: -90,
    };
  },
  owl: (c, a) => ({
    body: `
      <polygon points="-62,-52 -40,-100 -18,-56" fill="${c}"/>
      <polygon points="62,-52 40,-100 18,-56" fill="${c}"/>
      <ellipse cx="0" cy="10" rx="72" ry="86" fill="${c}" stroke="${INK}" stroke-width="3"/>
      <ellipse cx="0" cy="34" rx="44" ry="50" fill="${a}"/>
      <polygon points="-9,-2 9,-2 0,14" fill="#F59E0B"/>`,
    eyes: [{ x: -28, y: -26, r: 28 }, { x: 28, y: -26, r: 28 }],
    mouth: null,
    top: -100,
  }),
  caterpillar: (c, a) => ({
    body: `
      <circle cx="-80" cy="0" r="40" fill="${a}" stroke="${INK}" stroke-width="3"/>
      <circle cx="-30" cy="0" r="42" fill="${c}" stroke="${INK}" stroke-width="3"/>
      <circle cx="20" cy="0" r="44" fill="${a}" stroke="${INK}" stroke-width="3"/>
      <circle cx="62" cy="0" r="48" fill="${c}" stroke="${INK}" stroke-width="3"/>
      <line x1="52" y1="-40" x2="44" y2="-82" stroke="${a}" stroke-width="5"/>
      <line x1="74" y1="-40" x2="84" y2="-82" stroke="${a}" stroke-width="5"/>
      <circle cx="44" cy="-84" r="7" fill="${a}"/>
      <circle cx="84" cy="-84" r="7" fill="${a}"/>`,
    eyes: [{ x: 46, y: -8, r: 12 }, { x: 78, y: -8, r: 12 }],
    mouth: { x: 62, y: 20, w: 16 },
    top: -90,
  }),
};

function eyeSvg(e, mouthOpen) {
  const pupil = e.r * 0.45;
  return `<circle cx="${e.x}" cy="${e.y}" r="${e.r}" fill="#FFFFFF" stroke="${INK}" stroke-width="3"/>
    <circle cx="${e.x}" cy="${e.y + e.r * 0.1}" r="${pupil}" fill="${INK}"/>
    <circle cx="${e.x - e.r * 0.25}" cy="${e.y - e.r * 0.3}" r="${e.r * 0.18}" fill="#FFFFFF"/>`;
}

function mouthSvg(m, open) {
  if (!m || !m.w) return '';
  if (open > 0.5) {
    const ry = 3 + open * 8;
    return `<ellipse cx="${m.x}" cy="${m.y}" rx="${m.w / 2}" ry="${ry}" fill="#7F1D1D"/>`;
  }
  return `<path d="M${m.x - m.w / 2} ${m.y} Q${m.x} ${m.y + m.w / 3} ${m.x + m.w / 2} ${m.y}" fill="none" stroke="${INK}" stroke-width="3" stroke-linecap="round"/>`;
}

function accessorySvg(kind, face, accent) {
  if (kind === 'laco') {
    const x = 36;
    const y = face.top + 14;
    return `<g>
      <polygon points="${x},${y} ${x - 18},${y - 10} ${x - 18},${y + 10}" fill="#EF4444"/>
      <polygon points="${x},${y} ${x + 18},${y - 10} ${x + 18},${y + 10}" fill="#EF4444"/>
      <circle cx="${x}" cy="${y}" r="5" fill="#B91C1C"/></g>`;
  }
  if (kind === 'chapeu') {
    const y = face.top + 10;
    return `<g fill="${accent}">
      <rect x="-30" y="${y - 34}" width="60" height="36" rx="6"/>
      <ellipse cx="0" cy="${y + 4}" rx="52" ry="10"/></g>`;
  }
  if (kind === 'oculos') {
    const [l, r] = face.eyes;
    return `<g fill="none" stroke="${INK}" stroke-width="4">
      <circle cx="${l.x}" cy="${l.y}" r="${l.r + 6}"/>
      <circle cx="${r.x}" cy="${r.y}" r="${r.r + 6}"/>
      <line x1="${l.x + l.r + 6}" y1="${l.y}" x2="${r.x - r.r - 6}" y2="${r.y}"/></g>`;
  }
  return '';
}

export function drawCharacter(def, st, W, H) {
  const make = SHAPES[def.shape];
  if (!make) return '';
  const shape = make(def.color ?? '#CCCCCC', def.accent ?? '#888888');
  const cx = (st.x / 100) * W;
  const cy = (st.y / 100) * H;
  const s = st.scale * (1 + st.breath);
  const tr = `translate(${(cx + st.dx).toFixed(1)} ${(cy + st.dy).toFixed(1)}) rotate(${st.rot.toFixed(2)}) scale(${(st.facing * s).toFixed(3)} ${s.toFixed(3)})`;
  const eyes = shape.eyes.map((e) => eyeSvg(e, st.mouth)).join('');
  const mouth = mouthSvg(shape.mouth, st.mouth);
  const acc = accessorySvg(def.accessory, shape, def.accent ?? '#888888');
  return `<g opacity="${st.opacity.toFixed(3)}"><g transform="${tr}">${shape.body}${eyes}${mouth}${acc}</g></g>`;
}

// ---------- cenário ----------
function decorSvg(d, W, H) {
  const x = (d.x / 100) * W;
  const y = (d.y / 100) * H;
  const s = d.scale ?? 1;
  switch (d.type) {
    case 'sun':
      return `<g transform="translate(${x} ${y}) scale(${s})">
        <circle r="92" fill="#FFE066" opacity="0.35"/><circle r="60" fill="#FFD166"/></g>`;
    case 'cloud':
      return `<g transform="translate(${x} ${y}) scale(${s})" fill="#FFFFFF" opacity="0.92">
        <circle cx="-40" cy="8" r="32"/><circle cx="0" cy="-6" r="44"/><circle cx="40" cy="8" r="30"/></g>`;
    case 'tree':
      return `<g transform="translate(${x} ${y}) scale(${s})">
        <rect x="-10" y="20" width="20" height="60" rx="4" fill="#8B5E3C"/>
        <circle cx="0" cy="0" r="50" fill="#4CAF50"/><circle cx="-28" cy="18" r="30" fill="#43A047"/>
        <circle cx="28" cy="18" r="30" fill="#43A047"/></g>`;
    case 'flower':
      return `<g transform="translate(${x} ${y}) scale(${s})">
        <line x1="0" y1="0" x2="0" y2="70" stroke="#3F8F4F" stroke-width="6"/>
        ${[0, 72, 144, 216, 288].map((a) => {
          const r = (a * Math.PI) / 180;
          return `<circle cx="${(Math.cos(r) * 18).toFixed(1)}" cy="${(Math.sin(r) * 18).toFixed(1)}" r="14" fill="#F472B6"/>`;
        }).join('')}
        <circle r="10" fill="#FACC15"/></g>`;
    case 'hill':
      return `<ellipse cx="${x}" cy="${y}" rx="${220 * s}" ry="${90 * s}" fill="#86D98F" opacity="0.8"/>`;
    default:
      return '';
  }
}

/**
 * Monta o SVG completo de um frame.
 * @param {object} scene
 * @param {number} t        tempo local da cena (s)
 * @param {object} ctx      { W, H, characters: Map, skills: Map, title?: string }
 */
export function sceneSvg(scene, t, ctx) {
  const { W, H } = ctx;
  const bg = scene.background ?? {};
  const top = bg.top ?? '#BDE7FF';
  const bottom = bg.bottom ?? '#FFF6D6';
  const ground = bg.ground ?? '#A8E6A1';
  const ink = bg.ink ?? INK;

  const parts = [];
  parts.push(`<defs><linearGradient id="sky" x1="0" y1="0" x2="0" y2="1">
    <stop offset="0" stop-color="${top}"/><stop offset="1" stop-color="${bottom}"/></linearGradient></defs>`);
  parts.push(`<rect width="${W}" height="${H}" fill="url(#sky)"/>`);
  parts.push(`<path d="M0 ${H * 0.72} Q ${W * 0.3} ${H * 0.62} ${W * 0.6} ${H * 0.7} T ${W} ${H * 0.68} L ${W} ${H} L 0 ${H} Z" fill="${ground}"/>`);

  for (const d of scene.decor ?? []) parts.push(decorSvg(d, W, H));

  const states = sceneStateAt(scene, t, ctx.skills);
  const placements = [...(scene.characters ?? [])].sort((a, b) => a.y - b.y);
  for (const p of placements) {
    const def = ctx.characters.get(p.characterId);
    const st = states.get(p.characterId);
    if (!def || !st || st.opacity <= 0.01) continue;
    parts.push(drawCharacter(def, st, W, H));
  }

  // Legenda de diálogo (pt-BR), com o nome do personagem.
  const line = (scene.dialogue ?? []).find((l) => t >= l.start && t < l.start + (l.duration ?? 2));
  if (line && line.text) {
    const who = ctx.characters.get(line.characterId)?.name ?? '';
    const lines = wrap(line.text, 52);
    const boxH = 28 + lines.length * 38;
    const boxY = H - 36 - boxH;
    const texts = lines
      .map((l, i) => `<text x="${W / 2}" y="${boxY + 52 + i * 38}" text-anchor="middle" font-size="32" fill="${ink}">${esc(l)}</text>`)
      .join('');
    parts.push(`
      <rect x="${W * 0.1}" y="${boxY}" width="${W * 0.8}" height="${boxH}" rx="22" fill="#FFFFFF" fill-opacity="0.94" stroke="${ink}" stroke-width="3"/>
      <rect x="${W * 0.1 + 20}" y="${boxY - 20}" width="${Math.max(120, who.length * 20 + 40)}" height="36" rx="18" fill="#FFD166" stroke="${ink}" stroke-width="2"/>
      <text x="${W * 0.1 + 40}" y="${boxY + 5}" font-size="22" font-weight="bold" fill="${ink}">${esc(who)}</text>
      ${texts}`);
  }

  // Título do episódio nos primeiros segundos da primeira cena.
  if (ctx.title && scene.index === 0 && t < 3) {
    const alpha = t < 0.5 ? t / 0.5 : t > 2.5 ? (3 - t) / 0.5 : 1;
    const tl = wrap(ctx.title, 26);
    const tspans = tl
      .map((l, i) => `<text x="${W / 2}" y="${H / 2 - 20 + i * 60}" text-anchor="middle" font-size="54" font-weight="bold" fill="${ink}">${esc(l)}</text>`)
      .join('');
    parts.push(`<g opacity="${clamp01(alpha).toFixed(2)}"><rect x="0" y="${H / 2 - 110}" width="${W}" height="${60 + tl.length * 60}" fill="#FFFFFF" fill-opacity="0.8"/>${tspans}</g>`);
  }

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">${parts.join('')}</svg>`;
}

const clamp01 = (v) => Math.min(1, Math.max(0, v));
