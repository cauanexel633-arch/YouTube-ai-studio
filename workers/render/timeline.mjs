// Linha do tempo de uma cena: calcula o estado de cada personagem em um
// instante t (em segundos, relativo ao início da cena).
// Cada beat referencia uma skill do banco (shared/skills.json); o "kind"
// da skill define o comportamento.

export const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
export const lerp = (a, b, k) => a + (b - a) * k;

// Curva suave de entrada e saída (ease in-out cúbica).
export function easeInOut(k) {
  const x = clamp(k);
  return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
}

/**
 * @param {object} scene  cena do plano (characters, beats, dialogue)
 * @param {number} t      tempo local da cena em segundos
 * @param {Map<string, object>} skillsById  banco de skills
 * @returns {Map<string, object>} estado por characterId
 */
export function sceneStateAt(scene, t, skillsById) {
  const out = new Map();

  for (const p of scene.characters ?? []) {
    const st = {
      x: p.x, // posição em porcentagem da largura (0-100)
      y: p.y, // posição em porcentagem da altura (0-100)
      scale: p.scale ?? 1,
      facing: p.facing === -1 ? -1 : 1,
      rot: 0,
      dx: 0,
      dy: 0,
      opacity: 1,
      mouth: 0,
      breath: 0,
    };

    // "bx, by" é a posição-base (após deslizamentos concluídos).
    // "disp" é a posição intermediária de um deslizamento em andamento.
    let bx = p.x;
    let by = p.y;
    let disp = null;

    const beats = (scene.beats ?? [])
      .filter((b) => b.characterId === p.characterId)
      .sort((a, b) => a.start - b.start);

    for (const b of beats) {
      const sk = skillsById.get(b.skill);
      if (!sk) continue;

      const P = { ...(sk.defaults ?? {}), ...(b.params ?? {}) };
      const s = b.start ?? 0;
      const d = Math.max(b.duration ?? 1, 0.001);
      const e = s + d;
      const k = clamp((t - s) / d);
      const inWindow = t >= s && t <= e;

      switch (sk.kind) {
        case 'bounce':
          if (inWindow) st.dy += -(P.height ?? 8) * Math.abs(Math.sin(Math.PI * (P.freq ?? 2) * (t - s)));
          break;
        case 'sway':
          if (inWindow) st.rot += (P.amp ?? 6) * Math.sin(2 * Math.PI * (P.freq ?? 0.5) * (t - s));
          break;
        case 'spin':
          if (inWindow) st.rot += 360 * k;
          break;
        case 'shake':
          if (inWindow) st.dx += (P.amp ?? 8) * Math.sin(2 * Math.PI * 14 * (t - s)) * (1 - k);
          break;
        case 'talk':
          if (inWindow) st.mouth = Math.max(st.mouth, Math.abs(Math.sin(Math.PI * 8 * (t - s))));
          break;
        case 'idle':
          if (inWindow) st.breath = Math.max(st.breath, 0.02 * Math.sin(2 * Math.PI * 0.7 * (t - s)));
          break;
        case 'fade-in':
          if (t < s) st.opacity = 0;
          else if (inWindow) st.opacity *= k;
          break;
        case 'fade-out':
          if (t >= e) st.opacity = 0;
          else if (inWindow) st.opacity *= 1 - k;
          break;
        case 'slide':
        case 'walk': {
          if (b.to) {
            if (t >= e) {
              bx = b.to.x;
              by = b.to.y;
            } else if (t >= s) {
              const eased = easeInOut(k);
              disp = { x: lerp(bx, b.to.x, eased), y: lerp(by, b.to.y, eased) };
            }
          }
          if (sk.kind === 'walk' && inWindow) {
            st.dy += -4 * Math.abs(Math.sin(2 * Math.PI * 2 * (t - s)));
            st.rot += 3 * Math.sin(2 * Math.PI * 2 * (t - s));
          }
          break;
        }
        default:
          break;
      }
    }

    if (disp) {
      st.x = disp.x;
      st.y = disp.y;
    } else {
      st.x = bx;
      st.y = by;
    }
    out.set(p.characterId, st);
  }

  // Quem está falando abre a boca durante a sua fala.
  for (const line of scene.dialogue ?? []) {
    const st = out.get(line.characterId);
    if (!st) continue;
    if (t >= line.start && t < line.start + (line.duration ?? 2)) {
      st.mouth = Math.max(st.mouth, Math.abs(Math.sin(Math.PI * 6 * (t - line.start))));
    }
  }

  return out;
}
