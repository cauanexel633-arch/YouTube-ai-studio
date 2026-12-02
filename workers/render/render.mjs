#!/usr/bin/env node
// Worker de renderização: transforma o plano do episódio em MP4 (H.264) usando
// resvg (SVG -> PNG por frame) e ffmpeg (PNG -> MP4).
//
// Modos:
//   node workers/render/render.mjs --episode plano.json --out video.mp4   (teste local)
//   node workers/render/render.mjs --worker                              (consome a fila do Neon)
//   node workers/render/render.mjs --worker --once                       (processa um job e sai)
import { readFile, mkdir, stat } from 'node:fs/promises';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { Resvg } from '@resvg/resvg-js';
import pg from 'pg';
import { sceneSvg } from './draw.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const root = resolve(here, '..', '..');

const FPS = Number(process.env.RENDER_FPS ?? 24);
const W = Number(process.env.RENDER_WIDTH ?? 1280);
const H = Number(process.env.RENDER_HEIGHT ?? 720);
const FONT_FILE = process.env.FONT_FILE;
const MAX_ATTEMPTS = 3;

const log = (...a) => console.log(new Date().toISOString(), ...a);

// Catálogos (mesma fonte da seed do banco).
const characterList = JSON.parse(await readFile(join(root, 'shared', 'characters.json'), 'utf8'));
const skillList = JSON.parse(await readFile(join(root, 'shared', 'skills.json'), 'utf8'));
const defaultCharacters = new Map(characterList.map((c) => [c.id, c]));
const defaultSkills = new Map(skillList.map((s) => [s.id, s]));

function resvgOptions() {
  const font = {
    loadSystemFonts: !FONT_FILE,
    defaultFontFamily: 'DejaVu Sans',
  };
  if (FONT_FILE) font.fontFiles = [FONT_FILE];
  return { fitTo: { mode: 'width', value: W }, font };
}

/**
 * Renderiza um plano para MP4.
 * @param {object} plan        plano do episódio (scenes com durationSeconds)
 * @param {string} outPath     caminho do MP4 de saída
 * @param {object} [opts]      { characters, skills, title, onProgress }
 */
export async function renderPlanToMp4(plan, outPath, opts = {}) {
  const characters = opts.characters ? new Map(opts.characters.map((c) => [c.id, c])) : defaultCharacters;
  const skills = opts.skills ? new Map(opts.skills.map((s) => [s.id, s])) : defaultSkills;
  const scenes = plan.scenes ?? [];
  if (!scenes.length) throw new Error('Plano sem cenas.');

  const totalFrames = scenes.reduce((n, s) => n + Math.max(1, Math.round(s.durationSeconds * FPS)), 0);
  await mkdir(dirname(outPath), { recursive: true });

  const ffmpeg = spawn(
    'ffmpeg',
    [
      '-y', '-loglevel', 'error',
      '-f', 'image2pipe', '-framerate', String(FPS), '-c:v', 'png', '-i', '-',
      '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '22', '-pix_fmt', 'yuv420p',
      '-movflags', '+faststart',
      outPath,
    ],
    { stdio: ['pipe', 'inherit', 'pipe'] },
  );

  let ffErr = '';
  ffmpeg.stderr.on('data', (d) => (ffErr += d.toString()));
  const exited = new Promise((res, rej) => {
    ffmpeg.on('error', rej);
    ffmpeg.on('close', (code) => res(code));
  });

  let frame = 0;
  try {
    for (const scene of scenes) {
      const frames = Math.max(1, Math.round(scene.durationSeconds * FPS));
      for (let i = 0; i < frames; i++) {
        const t = i / FPS;
        const svg = sceneSvg(scene, t, { W, H, characters, skills, title: opts.title });
        const png = new Resvg(svg, resvgOptions()).render().asPng();
        if (!ffmpeg.stdin.write(png)) await once(ffmpeg.stdin, 'drain');
        frame++;
        if (opts.onProgress && frame % (FPS * 5) === 0) opts.onProgress(frame / totalFrames);
      }
    }
  } finally {
    ffmpeg.stdin.end();
  }

  const code = await exited;
  if (code !== 0) throw new Error(`ffmpeg falhou (código ${code}): ${ffErr.slice(-500)}`);
  const info = await stat(outPath);
  return { path: outPath, bytes: info.size, frames: frame, seconds: frame / FPS };
}

// ---------- modo worker (fila no Neon) ----------

async function uploadToBlob(filePath, episodeId) {
  if (!process.env.BLOB_READ_WRITE_TOKEN) {
    log('BLOB_READ_WRITE_TOKEN ausente: vídeo mantido apenas localmente em', filePath);
    return `file://${filePath}`;
  }
  const { put } = await import('@vercel/blob');
  // O SDK aceita Buffer/Blob/ReadableStream (web); um MP4 de minutos cabe tranquilamente em memória.
  const body = await readFile(filePath);
  const blob = await put(`videos/${episodeId}.mp4`, body, {
    access: 'public',
    contentType: 'video/mp4',
    addRandomSuffix: true,
  });
  return blob.url;
}

async function claimJob(pool) {
  // Pega o job mais antigo disponível. Jobs "running" travados há mais de 30 min voltam à fila.
  const { rows } = await pool.query(`
    UPDATE jobs
       SET status = 'running', attempts = attempts + 1, locked_at = now(), updated_at = now()
     WHERE id = (
       SELECT id FROM jobs
        WHERE (status = 'queued'
           OR (status = 'running' AND locked_at < now() - interval '30 minutes'))
          AND attempts < $1
        ORDER BY created_at
        FOR UPDATE SKIP LOCKED
        LIMIT 1)
    RETURNING id, episode_id, attempts`, [MAX_ATTEMPTS]);
  return rows[0] ?? null;
}

async function processJob(pool, job) {
  const { rows } = await pool.query('SELECT title, plan FROM episodes WHERE id = $1', [job.episode_id]);
  const episode = rows[0];
  if (!episode?.plan) throw new Error('Episódio sem plano.');

  await pool.query("UPDATE episodes SET status = 'rendering', updated_at = now() WHERE id = $1", [job.episode_id]);
  log(`job ${job.id}: renderizando episódio ${job.episode_id} (${episode.title})`);

  const out = join(root, 'workers', 'render', 'output', `${job.episode_id}.mp4`);
  const result = await renderPlanToMp4(episode.plan, out, {
    title: episode.title,
    onProgress: (p) => log(`  progresso ${(p * 100).toFixed(0)}%`),
  });
  log(`  frames=${result.frames} tamanho=${(result.bytes / 1e6).toFixed(2)} MB`);

  const url = await uploadToBlob(out, job.episode_id);
  await pool.query(
    "UPDATE episodes SET status = 'ready', video_url = $2, error = NULL, updated_at = now() WHERE id = $1",
    [job.episode_id, url],
  );
  await pool.query("UPDATE jobs SET status = 'done', error = NULL, updated_at = now() WHERE id = $1", [job.id]);
  log(`job ${job.id}: pronto -> ${url}`);
}

async function failJob(pool, job, err) {
  const message = String(err?.message ?? err).slice(0, 1000);
  const retry = job.attempts < MAX_ATTEMPTS;
  await pool.query(
    'UPDATE jobs SET status = $2, error = $3, locked_at = NULL, updated_at = now() WHERE id = $1',
    [job.id, retry ? 'queued' : 'failed', message],
  );
  await pool.query(
    'UPDATE episodes SET status = $2, error = $3, updated_at = now() WHERE id = $1',
    [job.episode_id, retry ? 'queued' : 'failed', message],
  );
  log(`job ${job.id}: erro (${retry ? 'vai tentar de novo' : 'desistindo'}): ${message}`);
}

async function workerMode({ once: runOnce }) {
  if (!process.env.DATABASE_URL) throw new Error('DATABASE_URL não definida.');
  const pool = new pg.Pool({ connectionString: process.env.DATABASE_URL, max: 2 });
  log('worker de renderização iniciado');
  try {
    for (;;) {
      const job = await claimJob(pool);
      if (!job) {
        if (runOnce) return;
        await new Promise((r) => setTimeout(r, 5000));
        continue;
      }
      try {
        await processJob(pool, job);
      } catch (err) {
        await failJob(pool, job, err);
      }
      if (runOnce) return;
    }
  } finally {
    await pool.end();
  }
}

// ---------- CLI ----------

function arg(name) {
  const i = process.argv.indexOf(name);
  return i >= 0 ? process.argv[i + 1] : undefined;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  if (process.argv.includes('--worker')) {
    await workerMode({ once: process.argv.includes('--once') });
  } else {
    const episodePath = arg('--episode');
    if (!episodePath) {
      console.error('Uso: render.mjs --episode plano.json [--out video.mp4]  |  render.mjs --worker [--once]');
      process.exit(1);
    }
    const plan = JSON.parse(await readFile(episodePath, 'utf8'));
    const out = arg('--out') ?? join(root, 'workers', 'render', 'output', 'preview.mp4');
    const started = Date.now();
    const r = await renderPlanToMp4(plan, resolve(out), { title: plan.title });
    log(`pronto: ${r.path} (${r.seconds.toFixed(1)} s de vídeo, ${(r.bytes / 1e6).toFixed(2)} MB, ${((Date.now() - started) / 1000).toFixed(1)} s para renderizar)`);
  }
}
