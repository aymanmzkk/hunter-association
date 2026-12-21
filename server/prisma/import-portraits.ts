/**
 * Assigns portrait images from server/portraits/ to Hunters.
 *
 * Put one image per character in server/portraits/ (PNG, JPG or WebP, ≤ 2 MB). The file name
 * (without extension) is matched against, in order:
 *   - the email prefix        gon.jpg        → gon@hunter-association.test
 *   - the Hunter ID           HA-0003.png
 *   - the full name, slugged  gon-freecss.webp
 * Each match is copied to server/uploads/ and set as the Hunter's portraitUrl.
 *
 * Run: npm run portraits:import   (the seed script also runs it automatically)
 */
import 'dotenv/config';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { pathToFileURL } from 'node:url';
import { prisma } from '../src/db.js';

const PORTRAIT_DIR = path.resolve(process.cwd(), 'portraits');
const UPLOAD_DIR = path.resolve(process.cwd(), 'uploads');
const slug = (s: string) => s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

export async function importPortraits(log = console.log) {
  if (!fs.existsSync(PORTRAIT_DIR)) { log('No portraits/ folder — skipping portrait import.'); return 0; }
  const files = fs.readdirSync(PORTRAIT_DIR).filter((f) => /\.(png|jpe?g|webp)$/i.test(f));
  if (!files.length) { log('portraits/ is empty — Hunters keep their generated crests.'); return 0; }
  fs.mkdirSync(UPLOAD_DIR, { recursive: true });

  const hunters = await prisma.hunter.findMany();
  let done = 0;
  for (const file of files) {
    const key = slug(path.parse(file).name);
    const h = hunters.find((x) => slug(x.email.split('@')[0]) === key || slug(x.code) === key || slug(x.fullName) === key);
    if (!h) { log(`  ? ${file}: no Hunter matches "${key}"`); continue; }
    const size = fs.statSync(path.join(PORTRAIT_DIR, file)).size;
    if (size > 2 * 1024 * 1024) { log(`  ! ${file}: larger than 2 MB, skipped`); continue; }
    const ext = path.extname(file).toLowerCase().replace('.jpeg', '.jpg');
    const name = `${crypto.randomUUID()}${ext}`;
    fs.copyFileSync(path.join(PORTRAIT_DIR, file), path.join(UPLOAD_DIR, name));
    await prisma.hunter.update({ where: { id: h.id }, data: { portraitUrl: `/uploads/${name}` } });
    log(`  ✓ ${file} → ${h.fullName}`);
    done++;
  }
  log(`Portraits assigned: ${done}/${files.length}`);
  return done;
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  importPortraits().catch((e) => { console.error(e); process.exit(1); }).finally(() => prisma.$disconnect());
}
