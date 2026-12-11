#!/usr/bin/env node
// Spike Fase 0 AI Companion: seberapa sering model Gemini menemukan kesalahan bacaan yang
// sengaja dibuat? Cara pakai ada di spike/README.md. Tidak memakai paket npm apa pun.

import { mkdir, readFile, readdir, stat, writeFile } from 'node:fs/promises';
import { dirname, extname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';

const SPIKE_DIR = dirname(fileURLToPath(import.meta.url));
const SAMPLES_DIR = join(SPIKE_DIR, 'samples');
const RESULTS_DIR = join(SPIKE_DIR, 'results');
const GROUND_TRUTH = join(SPIKE_DIR, 'ground-truth.md');
const PROMPT_FILE = join(SPIKE_DIR, 'prompt.md');

// The spec named gemini-2.5-flash-lite, but Google now serves the 2.5 models only to accounts
// that already used them and points new projects at 3.5 Flash-Lite.
const DEFAULT_MODEL = 'gemini-3.5-flash-lite';
const DEFAULT_API_BASE = 'https://generativelanguage.googleapis.com';
const GATE = 0.8;

// Paid tier (Standard), USD per 1M tokens, from the Gemini pricing page on 2026-12-11. Output
// includes thinking tokens. For any other model pass --price-in and --price-out.
const PRICES = {
  'gemini-3.5-flash-lite': { input: 0.3, output: 2.5 },
};

const MIME_TYPES = {
  '.webm': 'audio/webm',
  '.m4a': 'audio/m4a',
  '.mp3': 'audio/mp3',
  '.wav': 'audio/wav',
  '.ogg': 'audio/ogg',
  '.opus': 'audio/opus',
  '.aac': 'audio/aac',
  '.flac': 'audio/flac',
};

// Inline audio shares a 20 MB request limit with the prompt, and base64 adds a third.
const MAX_AUDIO_BYTES = 10 * 1024 * 1024;

const LEVELS = {
  A: 'A (belum mengenal huruf hijaiyah; membaca huruf satu per satu)',
  B: 'B (sudah mengenal huruf; membaca huruf berharakat dan huruf sambung)',
  C: 'C (membaca kata dan ayat pendek, belum lancar)',
  D: 'D (sudah lancar; memperbaiki makhraj dan tajwid / tahsin)',
};
const ISSUE_TYPES = ['makhraj', 'harakat', 'mad', 'other'];

// Same fields the production feedback will have, plus heard_text to make misses explainable.
const RESPONSE_SCHEMA = {
  type: 'OBJECT',
  properties: {
    heard_text: { type: 'STRING', description: 'What the learner actually read, in Arabic script with harakat.' },
    appreciation: { type: 'STRING', description: 'One warm sentence in Indonesian about what went well.' },
    corrections: {
      type: 'ARRAY',
      maxItems: 2,
      items: {
        type: 'OBJECT',
        properties: {
          word: { type: 'STRING', description: 'The word from the assigned passage, copied exactly.' },
          type: { type: 'STRING', enum: ISSUE_TYPES },
          note: { type: 'STRING', description: 'What was heard and how to fix it, in Indonesian.' },
        },
        required: ['word', 'type', 'note'],
        propertyOrdering: ['word', 'type', 'note'],
      },
    },
    next_hint: { type: 'STRING', description: 'One small thing to practise next, in Indonesian.' },
    confidence: { type: 'NUMBER', description: 'From 0 to 1.' },
  },
  required: ['heard_text', 'appreciation', 'corrections', 'next_hint', 'confidence'],
  propertyOrdering: ['heard_text', 'appreciation', 'corrections', 'next_hint', 'confidence'],
};

const OUTCOME_LABELS = {
  'correct-pass': 'benar, tidak dikoreksi',
  'false-positive': 'SALAH TUDUH',
  detected: 'terdeteksi',
  'word-only': 'kata tepat, jenis meleset',
  'wrong-place': 'koreksi di kata lain',
  missed: 'TERLEWAT',
  error: 'GAGAL',
};

// ── Ground truth ──────────────────────────────────────────────────────────────

export function parseGroundTruth(markdown) {
  const lines = markdown.split(/\r?\n/).map((line) => line.trim()).filter((line) => line.startsWith('|'));
  if (lines.length < 2) throw new Error('ground-truth.md tidak berisi tabel.');

  const cells = (line) => line.replace(/^\|/, '').replace(/\|$/, '').split('|').map((cell) => cell.trim());
  const header = cells(lines[0]).map((name) => name.toLowerCase());
  for (const column of ['file', 'level', 'teks', 'benar', 'jenis', 'kata']) {
    if (!header.includes(column)) throw new Error(`Kolom "${column}" tidak ada di tabel ground-truth.md.`);
  }

  const rows = [];
  const problems = [];
  for (const line of lines.slice(1)) {
    if (/^\|[\s:|-]+$/.test(line)) continue; // the |---|---| separator
    const values = cells(line);
    const row = Object.fromEntries(header.map((name, i) => [name, values[i] ?? '']));
    const where = row.file || line.slice(0, 40);

    const level = row.level.toUpperCase();
    const benar = row.benar.toLowerCase();
    const type = row.jenis.toLowerCase();
    if (!row.file) problems.push(`${where}: kolom file kosong`);
    if (!LEVELS[level]) problems.push(`${where}: level harus A, B, C atau D`);
    if (!row.teks) problems.push(`${where}: kolom teks kosong`);
    if (benar !== 'ya' && benar !== 'tidak') problems.push(`${where}: kolom benar harus "ya" atau "tidak"`);
    if (benar === 'tidak') {
      if (!ISSUE_TYPES.includes(type)) problems.push(`${where}: jenis harus salah satu dari ${ISSUE_TYPES.join(', ')}`);
      if (!row.kata) problems.push(`${where}: kolom kata kosong`);
      else if (!normalizeArabic(row.teks).includes(normalizeArabic(row.kata))) {
        problems.push(`${where}: kata "${row.kata}" tidak ditemukan di teks`);
      }
    }

    rows.push({
      file: row.file,
      level,
      text: row.teks,
      correct: benar === 'ya',
      type: benar === 'tidak' ? type : null,
      word: benar === 'tidak' ? row.kata : null,
      note: row.catatan ?? '',
    });
  }

  if (problems.length > 0) throw new Error(`ground-truth.md perlu diperbaiki:\n  - ${problems.join('\n  - ')}`);
  if (rows.length === 0) throw new Error('ground-truth.md belum berisi baris rekaman.');
  return rows;
}

// ── Scoring ───────────────────────────────────────────────────────────────────

// Harakat, Qur'anic annotation marks and tatweel; then the alef and yeh variants that the model
// may or may not write the same way as the passage.
const ARABIC_MARKS = /[ؐ-ًؚ-ٰٟۖ-ۭـ]/g;

export function normalizeArabic(text) {
  return String(text)
    .normalize('NFC')
    .replace(ARABIC_MARKS, '')
    .replace(/[آأإٱ]/g, 'ا')
    .replace(/ى/g, 'ي')
    .replace(/[^ء-ي\s]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

export function sameWord(a, b) {
  const x = normalizeArabic(a);
  const y = normalizeArabic(b);
  if (!x || !y) return false;
  if (x === y) return true;
  const [shorter, longer] = x.length <= y.length ? [x, y] : [y, x];
  return shorter.length >= 2 && longer.includes(shorter);
}

export function scoreSample(truth, feedback) {
  if (!feedback) return 'error';
  const corrections = feedback.corrections;
  if (truth.correct) return corrections.length === 0 ? 'correct-pass' : 'false-positive';
  if (corrections.length === 0) return 'missed';
  const onWord = corrections.filter((c) => sameWord(c.word, truth.word));
  if (onWord.length === 0) return 'wrong-place';
  return onWord.some((c) => c.type === truth.type) ? 'detected' : 'word-only';
}

function validateFeedback(value) {
  if (!value || typeof value !== 'object') throw new Error('respons bukan objek JSON');
  for (const field of ['heard_text', 'appreciation', 'next_hint']) {
    if (typeof value[field] !== 'string') throw new Error(`field "${field}" tidak ada`);
  }
  if (!Array.isArray(value.corrections)) throw new Error('field "corrections" bukan array');
  if (typeof value.confidence !== 'number') throw new Error('field "confidence" bukan angka');
  const corrections = value.corrections.map((c) => ({
    word: typeof c?.word === 'string' ? c.word : '',
    type: ISSUE_TYPES.includes(c?.type) ? c.type : 'other',
    note: typeof c?.note === 'string' ? c.note : '',
  }));
  return {
    heard_text: value.heard_text,
    appreciation: value.appreciation,
    corrections: corrections.slice(0, 2),
    next_hint: value.next_hint,
    confidence: Math.min(1, Math.max(0, value.confidence)),
    correctionsOverLimit: corrections.length > 2,
  };
}

// ── Gemini ────────────────────────────────────────────────────────────────────

const sleep = (ms) => new Promise((done) => setTimeout(done, ms));

async function callGemini({ apiBase, apiKey, model, prompt, audio, mimeType }) {
  const url = `${apiBase}/v1beta/models/${encodeURIComponent(model)}:generateContent`;
  const body = JSON.stringify({
    contents: [{ role: 'user', parts: [{ text: prompt }, { inlineData: { mimeType, data: audio.toString('base64') } }] }],
    generationConfig: { responseMimeType: 'application/json', responseSchema: RESPONSE_SCHEMA },
  });

  for (let attempt = 1; ; attempt += 1) {
    const started = performance.now();
    const response = await fetch(url, {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-goog-api-key': apiKey },
      body,
      signal: AbortSignal.timeout(90_000),
    });
    const latencyMs = Math.round(performance.now() - started);
    const payload = await response.json().catch(() => null);

    // One retry for rate limits and server errors; the free tier allows only a few requests a minute.
    if ((response.status === 429 || response.status >= 500) && attempt === 1) {
      console.log(`    HTTP ${response.status}, mencoba lagi dalam 20 detik...`);
      await sleep(20_000);
      continue;
    }
    if (!response.ok) throw new Error(`HTTP ${response.status}: ${payload?.error?.message ?? 'tanpa pesan'}`);

    const candidate = payload?.candidates?.[0];
    const text = (candidate?.content?.parts ?? []).map((part) => part.text ?? '').join('');
    const usage = payload?.usageMetadata ?? {};
    let feedback = null;
    let parseError = null;
    try {
      feedback = validateFeedback(JSON.parse(text));
    } catch (error) {
      parseError = error.message;
    }
    return {
      latencyMs,
      finishReason: candidate?.finishReason ?? null,
      inputTokens: usage.promptTokenCount ?? 0,
      outputTokens: (usage.candidatesTokenCount ?? 0) + (usage.thoughtsTokenCount ?? 0),
      thinkingTokens: usage.thoughtsTokenCount ?? 0,
      feedback,
      parseError,
      rawText: feedback ? undefined : text,
    };
  }
}

// ── Report ────────────────────────────────────────────────────────────────────

function percentile(values, q) {
  if (values.length === 0) return null;
  const sorted = [...values].sort((a, b) => a - b);
  return sorted[Math.max(0, Math.ceil(q * sorted.length) - 1)];
}

const pct = (part, whole) => (whole === 0 ? '–' : `${part}/${whole} = ${Math.round((part / whole) * 100)}%`);
const usd = (value) => (value === null ? 'n/a' : `$${value.toFixed(5)}`);
const cell = (value) => String(value ?? '').replace(/\|/g, '/').replace(/\s+/g, ' ').trim();

export function summarize(results, { model, price }) {
  const wrong = results.filter((r) => !r.truth.correct);
  const right = results.filter((r) => r.truth.correct);
  const count = (list, ...outcomes) => list.filter((r) => outcomes.includes(r.outcome)).length;
  const detected = count(wrong, 'detected');
  const letterRate = wrong.length === 0 ? null : detected / wrong.length;

  const ok = results.filter((r) => r.call);
  const latencies = ok.map((r) => r.call.latencyMs);
  const avg = (key) => (ok.length === 0 ? 0 : Math.round(ok.reduce((sum, r) => sum + r.call[key], 0) / ok.length));
  const costOf = (r) => (price ? (r.call.inputTokens * price.input + r.call.outputTokens * price.output) / 1e6 : null);
  const totalCost = price ? ok.reduce((sum, r) => sum + costOf(r), 0) : null;

  const lines = [
    `# Hasil spike — ${model} — ${new Date().toISOString()}`,
    '',
    `Sampel: ${results.length} (${right.length} benar, ${wrong.length} dengan kesalahan disengaja)`,
    '',
    '## Gate',
    '',
    `- Deteksi tingkat huruf (kata tepat dan jenis tepat): ${pct(detected, wrong.length)}` +
      (letterRate === null ? '' : letterRate >= GATE ? ' → memenuhi gate (≥80%)' : ' → DI BAWAH gate (≥80%)'),
    `- Deteksi tingkat kata (kata tepat, jenis apa pun): ${pct(count(wrong, 'detected', 'word-only'), wrong.length)}`,
    `- Salah tuduh pada bacaan yang benar: ${pct(count(right, 'false-positive'), right.length)}`,
    ...ISSUE_TYPES.filter((type) => wrong.some((r) => r.truth.type === type)).map((type) => {
      const ofType = wrong.filter((r) => r.truth.type === type);
      return `- Jenis ${type}: ${pct(count(ofType, 'detected'), ofType.length)}`;
    }),
    `- Gagal dipanggil atau JSON tidak valid: ${count(results, 'error')}`,
    '',
    '## Waktu dan biaya',
    '',
    `- Latensi p50 / p90: ${percentile(latencies, 0.5) ?? '–'} ms / ${percentile(latencies, 0.9) ?? '–'} ms`,
    `- Token rata-rata per evaluasi: input ${avg('inputTokens')}, output ${avg('outputTokens')} (thinking ${avg('thinkingTokens')})`,
    price
      ? `- Biaya (harga paid tier $${price.input}/$${price.output} per 1 juta token): rata-rata ${usd(ok.length ? totalCost / ok.length : 0)} per evaluasi, total ${usd(totalCost)}`
      : '- Biaya: harga model ini tidak diketahui skrip; jalankan ulang dengan --price-in dan --price-out',
    '',
    'Kecocokan kata dinilai otomatis tanpa harakat. Untuk latihan huruf tunggal (level A/B) periksa',
    'kolom "koreksi model" secara manual sebelum menulis SPIKE_RESULT.md.',
    '',
    '## Per sampel',
    '',
    '| file | level | ekspektasi | hasil | koreksi model | yang terdengar | confidence | latensi |',
    '|------|-------|------------|-------|---------------|----------------|------------|---------|',
    ...results.map((r) => {
      const expected = r.truth.correct ? 'benar' : `${r.truth.type}: ${r.truth.word}`;
      const corrections = r.call?.feedback
        ? r.call.feedback.corrections.map((c) => `${c.type}: ${c.word} (${c.note})`).join('; ') || '–'
        : r.error ?? r.call?.parseError ?? '';
      return `| ${cell(r.truth.file)} | ${r.truth.level} | ${cell(expected)} | ${OUTCOME_LABELS[r.outcome]} | ${cell(corrections)} | ${cell(r.call?.feedback?.heard_text)} | ${r.call?.feedback?.confidence ?? ''} | ${r.call ? `${r.call.latencyMs} ms` : ''} |`;
    }),
    '',
  ];
  return lines.join('\n');
}

// ── Main ──────────────────────────────────────────────────────────────────────

function fillPrompt(template, row) {
  return template.replace('{{LEVEL}}', LEVELS[row.level]).replace('{{EXPECTED_TEXT}}', row.text);
}

async function main() {
  const { values: args } = parseArgs({
    options: {
      model: { type: 'string', default: DEFAULT_MODEL },
      'dry-run': { type: 'boolean', default: false },
      limit: { type: 'string' },
      'delay-ms': { type: 'string', default: '4000' },
      'price-in': { type: 'string' },
      'price-out': { type: 'string' },
      help: { type: 'boolean', short: 'h', default: false },
    },
  });

  if (args.help) {
    console.log(`Pakai: node spike/evaluate.mjs [--dry-run] [--model ${DEFAULT_MODEL}] [--limit N] [--delay-ms 4000] [--price-in USD --price-out USD]`);
    console.log('Kunci API dibaca dari variabel lingkungan GEMINI_API_KEY. Panduan lengkap: spike/README.md');
    return;
  }

  const rows = parseGroundTruth(await readFile(GROUND_TRUTH, 'utf8').catch(() => {
    throw new Error('spike/ground-truth.md belum ada. Salin dari spike/ground-truth.example.md lalu isi.');
  }));
  const template = await readFile(PROMPT_FILE, 'utf8');

  // Every row must point at a readable, supported audio file before anything is sent.
  const problems = [];
  for (const row of rows) {
    row.mimeType = MIME_TYPES[extname(row.file).toLowerCase()];
    if (!row.mimeType) problems.push(`${row.file}: format tidak didukung (${Object.keys(MIME_TYPES).join(' ')})`);
    const info = await stat(join(SAMPLES_DIR, row.file)).catch(() => null);
    if (!info) problems.push(`${row.file}: berkas tidak ada di spike/samples/`);
    else if (info.size > MAX_AUDIO_BYTES) problems.push(`${row.file}: lebih dari 10 MB`);
    else row.bytes = info.size;
  }
  if (problems.length > 0) throw new Error(`Rekaman perlu diperbaiki:\n  - ${problems.join('\n  - ')}`);

  const listed = new Set(rows.map((row) => row.file));
  const unlisted = (await readdir(SAMPLES_DIR)).filter((name) => MIME_TYPES[extname(name).toLowerCase()] && !listed.has(name));
  if (unlisted.length > 0) console.log(`Catatan: tidak ada di ground-truth.md, dilewati: ${unlisted.join(', ')}`);

  const limit = args.limit ? Number.parseInt(args.limit, 10) : rows.length;
  const selected = rows.slice(0, Number.isFinite(limit) && limit > 0 ? limit : rows.length);
  const wrongCount = selected.filter((row) => !row.correct).length;
  console.log(`Model ${args.model} · ${selected.length} rekaman (${selected.length - wrongCount} benar, ${wrongCount} salah)`);

  if (args['dry-run']) {
    for (const row of selected) console.log(`  ${row.file} · ${row.mimeType} · ${Math.round(row.bytes / 1024)} KB · level ${row.level} · ${row.correct ? 'benar' : `${row.type} pada ${row.word}`}`);
    console.log('\n── Prompt untuk rekaman pertama ──\n');
    console.log(fillPrompt(template, selected[0]));
    console.log('Dry run: semua berkas valid, tidak ada yang dikirim ke API.');
    return;
  }

  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) throw new Error('Variabel lingkungan GEMINI_API_KEY belum diisi.');
  const apiBase = (process.env.GEMINI_API_BASE || DEFAULT_API_BASE).replace(/\/$/, '');
  if (apiBase !== DEFAULT_API_BASE) console.log(`API: ${apiBase}`);

  const priceIn = Number.parseFloat(args['price-in']);
  const priceOut = Number.parseFloat(args['price-out']);
  const price = Number.isFinite(priceIn) && Number.isFinite(priceOut) ? { input: priceIn, output: priceOut } : PRICES[args.model] ?? null;
  const delayMs = Math.max(0, Number.parseInt(args['delay-ms'], 10) || 0);

  const results = [];
  for (const [index, row] of selected.entries()) {
    if (index > 0 && delayMs > 0) await sleep(delayMs);
    console.log(`[${index + 1}/${selected.length}] ${row.file}`);
    const result = { truth: row };
    try {
      const audio = await readFile(join(SAMPLES_DIR, row.file));
      result.call = await callGemini({ apiBase, apiKey, model: args.model, prompt: fillPrompt(template, row), audio, mimeType: row.mimeType });
      result.outcome = scoreSample(row, result.call.feedback);
    } catch (error) {
      result.error = error.message;
      result.outcome = 'error';
    }
    console.log(`    ${OUTCOME_LABELS[result.outcome]}${result.call ? ` · ${result.call.latencyMs} ms` : ''}${result.error ? ` · ${result.error}` : ''}`);
    results.push(result);
  }

  const report = summarize(results, { model: args.model, price });
  await mkdir(RESULTS_DIR, { recursive: true });
  const stem = join(RESULTS_DIR, `${new Date().toISOString().replace(/[:.]/g, '-')}-${args.model}`);
  await writeFile(`${stem}.json`, JSON.stringify({ model: args.model, price, prompt: template, results }, null, 2));
  await writeFile(`${stem}.md`, report);
  console.log(`\n${report}`);
  console.log(`Tersimpan: ${stem}.md dan .json`);
}

if (process.argv[1] && fileURLToPath(import.meta.url) === resolve(process.argv[1])) {
  main().catch((error) => {
    console.error(`\nBerhenti: ${error.message}`);
    process.exitCode = 1;
  });
}
