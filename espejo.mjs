// Descarga de buildbot.libretro.com la última versión estable de RetroArch para Mac y los
// núcleos de nucleos.json, y escribe en la carpeta de salida los archivos tal cual, más
// emuladores.json con la lista, el tamaño y el SHA-256 de cada uno.
//
// Uso: node espejo.mjs <carpeta-de-salida>
//
// Si algo falla por un motivo distinto de «no existe» (404), termina con error y no se
// publica nada: así la copia anterior sigue intacta.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { Readable, Transform } from 'node:stream';
import { pipeline } from 'node:stream/promises';

const BUILDBOT = 'https://buildbot.libretro.com';
const OUT = path.resolve(process.argv[2] || 'salida');
const cfg = JSON.parse(fs.readFileSync(new URL('./nucleos.json', import.meta.url), 'utf8'));

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// Descarga a un archivo calculando el SHA-256. Devuelve null si no existe (404).
async function download(url, file, { minBytes = 1, magic = null } = {}) {
  for (let intento = 1; ; intento += 1) {
    try {
      const res = await fetch(url, { headers: { 'User-Agent': 'recreo-emuladores' }, signal: AbortSignal.timeout(20 * 60000) });
      if (res.status === 404) return null;
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const hash = crypto.createHash('sha256');
      let bytes = 0;
      let head = Buffer.alloc(0);
      const medir = new Transform({
        transform(chunk, _enc, cb) {
          hash.update(chunk);
          bytes += chunk.length;
          if (head.length < 8) head = Buffer.concat([head, chunk.subarray(0, 8)]);
          cb(null, chunk);
        },
      });
      await pipeline(Readable.fromWeb(res.body), medir, fs.createWriteStream(file));
      if (bytes < minBytes) throw new Error(`demasiado pequeño (${bytes} bytes)`);
      if (magic && !head.subarray(0, magic.length).equals(magic)) throw new Error('formato inesperado');
      return { sha256: hash.digest('hex'), bytes };
    } catch (err) {
      fs.rmSync(file, { force: true });
      if (intento >= 4) throw new Error(`${url}: ${err.message}`);
      console.warn(`  reintento ${intento} (${err.message})`);
      await sleep(5000 * intento);
    }
  }
}

async function latestRetroArchVersion() {
  const res = await fetch(`${BUILDBOT}/stable/`, { signal: AbortSignal.timeout(60000) });
  if (!res.ok) throw new Error(`stable/: HTTP ${res.status}`);
  const html = await res.text();
  const versions = [...html.matchAll(/href="\/stable\/(\d+)\.(\d+)\.(\d+)\/"/g)]
    .map((m) => m.slice(1, 4).map(Number))
    .sort((a, b) => a[0] - b[0] || a[1] - b[1] || a[2] - b[2]);
  if (!versions.length) throw new Error('No se encuentra la versión de RetroArch');
  return versions[versions.length - 1].join('.');
}

fs.rmSync(OUT, { recursive: true, force: true });
fs.mkdirSync(OUT, { recursive: true });

const manifest = { generado: new Date().toISOString(), retroarch: null, nucleos: {} };

const version = await latestRetroArchVersion();
console.log(`RetroArch ${version} para Mac…`);
const dmg = await download(
  `${BUILDBOT}/stable/${version}/apple/osx/universal/RetroArch_Metal.dmg`,
  path.join(OUT, 'RetroArch-mac.dmg'),
  { minBytes: 10_000_000 },
);
if (!dmg) throw new Error(`No existe RetroArch_Metal.dmg para ${version}`);
manifest.retroarch = { version, mac: { archivo: 'RetroArch-mac.dmg', ...dmg } };

const ZIP = Buffer.from('PK\x03\x04', 'binary');
for (const plat of cfg.plataformas) {
  manifest.nucleos[plat.clave] = {};
  for (const core of cfg.nucleos) {
    const original = `${core}_libretro.${plat.ext}.zip`;
    const archivo = `${plat.clave}_${original}`;
    process.stdout.write(`${plat.clave} ${core}… `);
    const r = await download(`${BUILDBOT}/nightly/${plat.dir}/latest/${original}`, path.join(OUT, archivo), { minBytes: 1000, magic: ZIP });
    // null = comprobado y no existe para esta plataforma (Recreo así no lo busca más)
    if (!r) { console.log('no existe'); manifest.nucleos[plat.clave][core] = null; continue; }
    console.log(`${(r.bytes / 1e6).toFixed(1)} MB`);
    manifest.nucleos[plat.clave][core] = { archivo, ...r };
  }
}

fs.writeFileSync(path.join(OUT, 'emuladores.json'), `${JSON.stringify(manifest, null, 2)}\n`);
const total = fs.readdirSync(OUT).reduce((n, f) => n + fs.statSync(path.join(OUT, f)).size, 0);
console.log(`Listo: ${fs.readdirSync(OUT).length} archivos, ${(total / 1e6).toFixed(0)} MB`);
