/**
 * Sample data. Every record created here is flagged isSample = true so it can be told apart
 * from records created through the application. Character names come from Hunter x Hunter;
 * all profile text is original, short and written for this project.
 *
 * Mission completions go through the same awardMissionCompletion() the API uses, so XP,
 * reputation and achievements in the seed obey exactly the same rules as live data.
 */
import 'dotenv/config';
import bcrypt from 'bcryptjs';
import { prisma } from '../src/db.js';
import { ACHIEVEMENTS, SUGGESTED_REWARD, type Difficulty } from '../src/lib/constants.js';
import { awardMissionCompletion, evaluateAchievements } from '../src/lib/progress.js';
import { importPortraits } from './import-portraits.js';

// Deterministic PRNG so every fresh seed produces the same database.
let s = 20261216;
const rnd = () => ((s = (s * 1664525 + 1013904223) % 4294967296) / 4294967296);
const pick = <T>(a: readonly T[]) => a[Math.floor(rnd() * a.length)];
const NOW = new Date();
const daysAgo = (d: number) => new Date(+NOW - d * 864e5);

type H = { name: string; email: string; specialty: string; nen: string; color: string; origin: string; status?: string; rep: number; service: number; regDays: number; dob?: string; bio: string; license?: 'ACTIVE' | 'SUSPENDED' | 'EXPIRED' | 'NONE'; reason?: string };

const HUNTERS: H[] = [
  { name: 'Isaac Netero', email: 'netero', specialty: 'Other', nen: 'Enhancer', color: '#c9a24a', origin: 'Association Headquarters', rep: 99, service: 38000, regDays: 1400, bio: 'Chairman of the Association. Oversees the registry personally and still trains every morning.' },
  { name: 'Ging Freecss', email: 'ging', specialty: 'Treasure Hunter', nen: 'Enhancer', color: '#6f8f3a', origin: 'Whale Island', rep: 81, service: 26000, regDays: 1300, bio: 'Archaeological ruins specialist. Notoriously hard to contact; reports arrive late but complete.' },
  { name: 'Gon Freecss', email: 'gon', specialty: 'Other', nen: 'Enhancer', color: '#3fa34d', origin: 'Whale Island', rep: 72, service: 2600, regDays: 700, dob: '2012-05-05', bio: 'Young field operative with exceptional senses and stamina. Prefers outdoor assignments.' },
  { name: 'Killua Zoldyck', email: 'killua', specialty: 'Other', nen: 'Transmuter', color: '#7fb4d9', origin: 'Kukuroo Mountain', rep: 70, service: 2900, regDays: 700, dob: '2012-07-07', bio: 'Agile operative trained from childhood in stealth. Works best paired with a partner.' },
  { name: 'Kurapika', email: 'kurapika', specialty: 'Blacklist Hunter', nen: 'Conjurer', color: '#c0392b', origin: 'Lukso Province', rep: 64, service: 5200, regDays: 700, dob: '2007-04-04', bio: 'Blacklist specialist. Methodical, discreet, and relentless once a case is opened.' },
  { name: 'Leorio Paradinight', email: 'leorio', specialty: 'Other', nen: 'Emitter', color: '#2f4a7a', origin: 'Yorknew outskirts', rep: 66, service: 900, regDays: 700, dob: '2006-03-03', bio: 'Medical student and licensed Hunter. Volunteers for rescue and protection details.' },
  { name: 'Hisoka Morow', email: 'hisoka', specialty: 'Other', nen: 'Transmuter', color: '#b0399b', origin: 'Unknown', rep: 18, service: 9000, regDays: 700, license: 'SUSPENDED', reason: 'Repeated conduct violations during field assignments.', bio: 'Licensed combatant of unpredictable conduct. Assignments require chairman approval.' },
  { name: 'Biscuit Krueger', email: 'biscuit', specialty: 'Treasure Hunter', nen: 'Transmuter', color: '#e58fb1', origin: 'Gemstone markets', rep: 88, service: 15000, regDays: 1200, bio: 'Gemstone appraiser and veteran instructor. Trains junior Hunters between expeditions.' },
  { name: 'Illumi Zoldyck', email: 'illumi', specialty: 'Other', nen: 'Manipulator', color: '#4b3f72', origin: 'Kukuroo Mountain', rep: 22, service: 7000, regDays: 900, license: 'EXPIRED', bio: 'License lapsed and not renewed. Record retained for reference.' },
  { name: 'Chrollo Lucilfer', email: 'chrollo', specialty: 'Other', nen: 'Specialist', color: '#2b2b38', origin: 'Meteor City', rep: 5, service: 0, regDays: 60, status: 'INACTIVE', license: 'NONE', bio: 'Record opened as a person of interest. Not an Association member; no license issued.' },
  { name: 'Kite', email: 'kite', specialty: 'Beast Hunter', nen: 'Conjurer', color: '#a7a39a', origin: 'Field station, NGL border', rep: 86, service: 12500, regDays: 1100, bio: 'Biological survey lead. Catalogues new species and mentors younger field teams.' },
  { name: 'Knuckle Bine', email: 'knuckle', specialty: 'Beast Hunter', nen: 'Emitter', color: '#d0772c', origin: 'Beast reserve, Mimbo', rep: 79, service: 6200, regDays: 1000, bio: 'Beast conservation officer. Loud, fair, and fiercely protective of endangered fauna.' },
  { name: 'Shoot McMahon', email: 'shoot', specialty: 'Beast Hunter', nen: 'Manipulator', color: '#5a6b5d', origin: 'Beast reserve, Mimbo', rep: 74, service: 4800, regDays: 1000, bio: 'Beast Hunter with a quiet field style. Usually assigned alongside Knuckle Bine.' },
  { name: 'Morel Mackernasey', email: 'morel', specialty: 'Beast Hunter', nen: 'Manipulator', color: '#7a5a3c', origin: 'Coastal provinces', rep: 83, service: 17500, regDays: 1250, bio: 'Senior Beast Hunter and team leader. Commands large-scale containment operations.' },
  { name: 'Knov', email: 'knov', specialty: 'Other', nen: 'Conjurer', color: '#3a3f4a', origin: 'Association Headquarters', rep: 80, service: 14000, regDays: 1250, bio: 'Logistics and infiltration specialist. Runs extraction routes for team operations.' },
  { name: 'Menchi', email: 'menchi', specialty: 'Gourmet Hunter', nen: 'Enhancer', color: '#e05a7a', origin: 'Culinary district, Yorknew', rep: 77, service: 8800, regDays: 1150, bio: 'Gourmet Hunter and food critic. Sources rare ingredients from hostile regions.' },
  { name: 'Buhara', email: 'buhara', specialty: 'Gourmet Hunter', nen: 'Enhancer', color: '#c28a4a', origin: 'Culinary district, Yorknew', rep: 73, service: 6500, regDays: 1150, bio: 'Gourmet Hunter with a famous appetite. Partners with Menchi on sourcing missions.' },
  { name: 'Mizaistom Nana', email: 'mizai', specialty: 'Crime Hunter', nen: 'Specialist', color: '#2c5d63', origin: 'Central courts', rep: 90, service: 21000, regDays: 1350, bio: 'Crime Hunter and Zodiac member. Handles cases that cross national jurisdictions.' },
  { name: 'Cheadle Yorkshire', email: 'cheadle', specialty: 'Other', nen: 'Specialist', color: '#3d7a6a', origin: 'Association Headquarters', rep: 92, service: 19000, regDays: 1350, bio: 'Zodiac member and medical researcher. Known for precise, well-documented reports.' },
  { name: 'Lippo', email: 'lippo', specialty: 'Blacklist Hunter', nen: 'Specialist', color: '#6b5b4b', origin: 'Prison island facility', rep: 58, service: 9500, regDays: 1100, bio: 'Blacklist Hunter and facility warden. Holds custody records for captured fugitives.' },
  { name: 'Saiyu', email: 'saiyu', specialty: 'Crime Hunter', nen: 'Transmuter', color: '#8e4c4c', origin: 'Central courts', rep: 76, service: 13500, regDays: 1300, bio: 'Crime Hunter and Zodiac member. Short-tempered but thorough with evidence.' },
  { name: 'Pariston Hill', email: 'pariston', specialty: 'Other', nen: 'Specialist', color: '#e2c35a', origin: 'Association Headquarters', rep: 47, service: 16000, regDays: 1350, status: 'RETIRED', bio: 'Former vice-chairman. Resigned from the board; record kept for audit purposes.' },
  { name: 'Melody', email: 'melody', specialty: 'Treasure Hunter', nen: 'Specialist', color: '#7a6bb0', origin: 'Concert halls, Yorknew', rep: 84, service: 5600, regDays: 330, bio: 'Music Hunter tracking lost scores and instruments. Exceptional at reading people.' },
  { name: 'Palm Siberia', email: 'palm', specialty: 'Other', nen: 'Emitter', color: '#5e3a5a', origin: 'Eastern lakeside', rep: 61, service: 1800, regDays: 280, bio: 'Surveillance operative. Prefers long reconnaissance assignments over combat.' },
  { name: 'Linne Horsdoeuvre', email: 'linne', specialty: 'Gourmet Hunter', nen: 'Specialist', color: '#9b6a3a', origin: 'Culinary district, Yorknew', rep: 63, service: 2200, regDays: 210, bio: 'Gourmet Hunter focused on archival recipes and culinary history.' },
  { name: 'Botobai Gigante', email: 'botobai', specialty: 'Crime Hunter', nen: 'Enhancer', color: '#4a5a7a', origin: 'Central courts', rep: 85, service: 11000, regDays: 160, bio: 'Crime Hunter and Zodiac member. Oversees election and conduct inquiries.' },
  { name: 'Ponzu', email: 'ponzu', specialty: 'Other', nen: 'Conjurer', color: '#9c7a2e', origin: 'Eastern villages', rep: 55, service: 300, regDays: 95, bio: 'Newly licensed Hunter. Specialised in reconnaissance with trained insects.' },
  { name: 'Pokkle', email: 'pokkle', specialty: 'Beast Hunter', nen: 'Emitter', color: '#3f7a8a', origin: 'Southern plains', rep: 54, service: 150, regDays: 40, bio: 'Newly licensed Beast Hunter documenting species in remote habitats.' },
];

const TITLES: Record<string, string[]> = {
  Investigation: ['Missing auction ledger', 'Counterfeit license ring', 'Disappearances at the harbour', 'Forged appraisal certificates', 'Unregistered Nen school', 'Leaked registry files'],
  Exploration: ['Survey of the northern ruins', 'Map the sunken temple', 'Chart the cloud forest canopy', 'Catalogue the desert caverns', 'Expedition to the glacier vault', 'Uncharted island reconnaissance'],
  Rescue: ['Stranded survey team', 'Avalanche recovery', 'Mine collapse evacuation', 'Lost research vessel', 'Hostage extraction, eastern pass'],
  Protection: ['Escort the auction convoy', 'Guard the zodiac summit', 'Protect the archive transfer', 'Bodyguard for a museum curator', 'Secure the seed vault'],
  Tracking: ['Track the poacher caravan', 'Locate the escaped chimera', 'Follow the black-market courier', 'Trace the stolen relic', 'Track migrating sky whales'],
  Elimination: ['Neutralise the rogue beast', 'Dismantle the smuggling cell', 'Clear the infested tunnels', 'Stop the arena fixers'],
  Recovery: ['Recover the scarlet artefacts', 'Retrieve the lost manuscript', 'Return the stolen gemstones', 'Recover the research data', 'Reclaim the bounty archive'],
  'Special Operations': ['Quarantine perimeter operation', 'Zodiac council security sweep', 'Classified containment exercise', 'Joint task force: southern border'],
};
const DIFF_WEIGHT: Difficulty[] = ['E', 'E', 'D', 'D', 'D', 'C', 'C', 'C', 'B', 'B', 'A', 'S'];

async function main() {
  console.log('Resetting database…');
  await prisma.$transaction([
    prisma.activityRecord.deleteMany(), prisma.xPTransaction.deleteMany(), prisma.hunterAchievement.deleteMany(), prisma.achievement.deleteMany(),
    prisma.missionAssignment.deleteMany(), prisma.mission.deleteMany(), prisma.hunterLicense.deleteMany(), prisma.user.deleteMany(), prisma.hunter.deleteMany(), prisma.setting.deleteMany(),
  ]);

  for (const a of ACHIEVEMENTS) await prisma.achievement.create({ data: { ...a } });

  // Hunters, licenses and prior-service XP.
  const hunters: (Awaited<ReturnType<typeof prisma.hunter.create>> & { seed: H })[] = [];
  for (const [i, h] of HUNTERS.entries()) {
    const reg = daysAgo(h.regDays);
    const created = await prisma.hunter.create({
      data: {
        code: `HA-${String(i + 1).padStart(4, '0')}`, fullName: h.name, email: `${h.email}@hunter-association.test`, emblemColor: h.color, nenType: h.nen,
        origin: h.origin, specialty: h.specialty, reputation: h.rep, description: h.bio, status: h.status ?? 'ACTIVE', registeredAt: reg, isSample: true,
        dateOfBirth: h.dob ? new Date(`${h.dob}T00:00:00Z`) : null,
      },
    });
    hunters.push({ ...created, seed: h });
    await prisma.activityRecord.create({ data: { type: 'HUNTER_CREATED', message: `${h.name} registered as ${created.code}`, hunterId: created.id, createdAt: reg } });

    if (h.license !== 'NONE') {
      const issued = new Date(+reg + 2 * 864e5);
      const expires = h.license === 'EXPIRED' ? daysAgo(30) : new Date(+issued + 5 * 365 * 864e5);
      await prisma.hunterLicense.create({
        data: { number: `287-${issued.getUTCFullYear()}-${String(i + 1).padStart(4, '0')}`, hunterId: created.id, issuedAt: issued, expiresAt: expires, status: h.license ?? 'ACTIVE', suspensionReason: h.reason ?? null, isSample: true },
      });
      await prisma.activityRecord.create({ data: { type: 'LICENSE_ISSUED', message: `License issued to ${h.name}`, hunterId: created.id, createdAt: issued } });
    }
    if (h.service > 0) {
      await prisma.xPTransaction.create({ data: { hunterId: created.id, amount: h.service, reason: 'Prior service record (transferred on registration)', createdAt: reg } });
      await prisma.hunter.update({ where: { id: created.id }, data: { xp: h.service } });
    }
  }

  // Missions spread over the last 13 months; outcome depends on age.
  const eligible = hunters.filter((h) => h.status === 'ACTIVE' && !['SUSPENDED', 'EXPIRED', 'NONE'].includes(h.seed.license ?? 'ACTIVE'));
  const categories = Object.keys(TITLES);
  const used = new Set<string>();
  let n = 0;
  for (let k = 0; k < 64; k++) {
    const category = pick(categories);
    let title = pick(TITLES[category]);
    if (used.has(title)) title = `${title} (phase ${[...used].filter((t) => t.startsWith(title)).length + 2})`;
    used.add(title);
    const difficulty = pick(DIFF_WEIGHT);
    const age = Math.floor(rnd() * 395) + 1;
    const createdAt = daysAgo(age);
    const deadline = new Date(+createdAt + (20 + Math.floor(rnd() * 60)) * 864e5);
    const r = rnd();
    let status: string;
    if (age > 45) status = r < 0.78 ? 'COMPLETED' : r < 0.9 ? 'CANCELLED' : 'IN_PROGRESS';
    else status = r < 0.25 ? 'AVAILABLE' : r < 0.5 ? 'ASSIGNED' : r < 0.85 ? 'IN_PROGRESS' : 'COMPLETED';
    const reward = Math.round(SUGGESTED_REWARD[difficulty] * (0.8 + rnd() * 0.6) / 1000) * 1000;

    const m = await prisma.mission.create({
      data: {
        code: `M-${String(++n).padStart(4, '0')}`, title, category, difficulty, reward, createdAt, deadline, isSample: true,
        status: status === 'COMPLETED' ? 'IN_PROGRESS' : status, // completion is applied below through the real rules
        description: `${category} assignment issued by the Association. Difficulty ${difficulty}. Report findings to the registry office on closure.`,
      },
    });
    await prisma.activityRecord.create({ data: { type: 'MISSION_CREATED', message: `Mission ${m.code} “${m.title}” posted (${difficulty})`, missionId: m.id, createdAt } });

    if (status !== 'AVAILABLE') {
      const team = new Set<string>();
      const size = difficulty === 'S' || difficulty === 'A' ? 2 + Math.floor(rnd() * 2) : 1 + Math.floor(rnd() * 2);
      // Bias towards specialty matches for realism.
      const pool = eligible.filter((h) => rnd() < 0.5 || ['Beast Hunter', 'Treasure Hunter'].includes(h.specialty) === ['Tracking', 'Exploration', 'Recovery'].includes(category));
      while (team.size < size) team.add(pick(pool.length ? pool : eligible).id);
      for (const hid of team) await prisma.missionAssignment.create({ data: { missionId: m.id, hunterId: hid, assignedAt: new Date(+createdAt + 864e5) } });
    }
    if (status === 'COMPLETED') {
      const completedAt = new Date(Math.min(+NOW - 864e5, +createdAt + (3 + Math.floor(rnd() * 35)) * 864e5));
      await prisma.mission.update({ where: { id: m.id }, data: { status: 'COMPLETED', completedAt } });
      await prisma.activityRecord.create({ data: { type: 'MISSION_COMPLETED', message: `Mission ${m.code} completed`, missionId: m.id, createdAt: completedAt } });
      await awardMissionCompletion(m.id, null);
    }
  }
  for (const h of hunters) await evaluateAchievements(h.id);

  // Accounts.
  const adminHash = await bcrypt.hash('admin1234', 10);
  const hunterHash = await bcrypt.hash('hunter1234', 10);
  await prisma.user.create({ data: { email: 'admin@hunter-association.test', name: 'Registry Administrator', role: 'ADMIN', passwordHash: adminHash } });
  const byEmail = (e: string) => hunters.find((h) => h.seed.email === e)!;
  await prisma.user.create({ data: { email: 'netero@hunter-association.test', name: 'Isaac Netero', role: 'ADMIN', passwordHash: adminHash, hunterId: byEmail('netero').id } });
  for (const e of ['gon', 'killua', 'kurapika', 'leorio', 'biscuit']) {
    const h = byEmail(e);
    await prisma.user.create({ data: { email: h.email, name: h.fullName, role: 'HUNTER', passwordHash: hunterHash, hunterId: h.id } });
  }
  await prisma.user.create({ data: { email: 'hisoka@hunter-association.test', name: 'Hisoka Morow', role: 'HUNTER', active: false, passwordHash: hunterHash, hunterId: byEmail('hisoka').id } });

  await importPortraits();

  const counts = await Promise.all([prisma.hunter.count(), prisma.mission.count(), prisma.hunterLicense.count(), prisma.hunterAchievement.count(), prisma.user.count()]);
  console.log(`Seeded ${counts[0]} hunters, ${counts[1]} missions, ${counts[2]} licenses, ${counts[3]} achievements awarded, ${counts[4]} users.`);
}

main().catch((e) => { console.error(e); process.exit(1); }).finally(() => prisma.$disconnect());
