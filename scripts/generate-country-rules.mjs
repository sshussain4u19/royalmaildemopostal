/**
 * Parses country-specific Excel files (One Pagers + US PGA list) and generates
 * a compact JSON data file for the frontend to use at runtime.
 *
 * Run: node scripts/generate-country-rules.mjs
 */
import { readFileSync, writeFileSync, readdirSync } from 'fs';
import { join, basename } from 'path';
import XLSX from 'xlsx';

const ROOT = process.cwd();
const OUT = join(ROOT, 'src', 'data', 'countryRulesData.json');

function normalizeRestriction(raw) {
  if (!raw) return null;
  const v = String(raw).trim().toUpperCase();
  if (v === 'PROHIBITED' || v === 'PROHIBITION') return 'PROHIBITED';
  if (v === 'RESTRICTED' || v === 'IMPORT') return 'RESTRICTED';
  if (v === 'DOCUMENT') return 'DOCUMENT';
  return null;
}

function parseHsCodes(raw) {
  if (!raw) return [];
  return String(raw)
    .split(/[;\n]+/)
    .map(c => c.replace(/[.\s]/g, '').trim())
    .filter(c => c.length > 0 && /^\d+$/.test(c));
}

function parseKeywords(raw) {
  if (!raw) return [];
  return String(raw)
    .split(/[;\n\r]+/)
    .map(k => k.trim().toLowerCase())
    .filter(k => k.length > 1);
}

function truncate(str, max = 300) {
  if (!str) return '';
  const s = String(str).trim();
  return s.length > max ? s.substring(0, max) + '…' : s;
}

// ---------- Parse One Pager files ----------
function parseOnePager(filePath, countryCode) {
  const wb = XLSX.readFile(filePath);
  const ws = wb.Sheets[wb.SheetNames[0]];
  const rows = XLSX.utils.sheet_to_json(ws, { header: 1 });
  if (rows.length < 2) return [];

  const hdr = rows[0].map(h => String(h || '').trim());
  const col = (name) => hdr.indexOf(name);

  const iHS = col('HsCode');
  const iType = col('RestrictionType');
  const iTitle = col('Rule Title');
  const iSummary = col('Rule Summary');
  const iKeywords = col('SearchKeyword');
  const iAgency = col('GovernmentAgency');
  const iCompliance = col('Compliance Message');
  const iPGA = col('PGA FLAG');
  const iProgram = col('Program Code');

  const rules = [];

  for (let i = 1; i < rows.length; i++) {
    const r = rows[i];
    const restriction = normalizeRestriction(r[iType]);
    if (!restriction) continue;

    const hsCodes = parseHsCodes(iHS >= 0 ? r[iHS] : null);
    if (hsCodes.length === 0) continue;

    const title = truncate(iTitle >= 0 ? r[iTitle] : '', 150);
    if (!title) continue;

    const summary = truncate(iSummary >= 0 ? r[iSummary] : '', 300);
    const agency = truncate(iAgency >= 0 ? r[iAgency] : '', 150);
    const compliance = truncate(iCompliance >= 0 ? r[iCompliance] : '', 300);
    const keywords = parseKeywords(iKeywords >= 0 ? r[iKeywords] : null);

    const pgaRaw = iPGA >= 0 ? String(r[iPGA] || '').trim() : '';
    const pgaFlags = pgaRaw && pgaRaw !== '-' && pgaRaw !== '`' && pgaRaw !== 'PGA FLAG'
      ? [pgaRaw] : [];

    const programCode = iProgram >= 0 ? String(r[iProgram] || '').trim() : '';

    const rule = {
      hs: hsCodes,
      type: restriction,
      title,
      summary: summary || compliance,
      agency,
      keywords,
    };
    if (pgaFlags.length > 0) rule.pga = pgaFlags;
    if (programCode) rule.program = programCode;

    rules.push(rule);
  }

  return rules;
}

// ---------- Parse PGA file ----------
function parsePGA(filePath) {
  const wb = XLSX.readFile(filePath);
  const ws = wb.Sheets[wb.SheetNames[0]];
  const rows = XLSX.utils.sheet_to_json(ws, { header: 1 });
  if (rows.length < 2) return {};

  const hdr = rows[0].map(h => String(h || '').trim());
  const col = (name) => hdr.indexOf(name);

  const iHS = col('HsCode');
  const iPGA = col('PGA FLAG');
  const iType = col('RestrictionType');
  const iTitle = col('Rule Title');
  const iAgency = col('GovernmentAgency');
  const iCompliance = col('Compliance Message');
  const iProgram = col('Program Code');

  // Aggregate by 6-digit HS prefix
  const map = new Map();

  for (let i = 1; i < rows.length; i++) {
    const r = rows[i];
    const hsRaw = String(r[iHS] || '').replace(/[.\s]/g, '');
    if (!hsRaw || !/^\d+$/.test(hsRaw)) continue;

    const prefix6 = hsRaw.substring(0, 6);
    const prefix4 = hsRaw.substring(0, 4);
    const pgaFlag = iPGA >= 0 ? String(r[iPGA] || '').trim() : '';
    const restriction = normalizeRestriction(r[iType]);
    const agency = iAgency >= 0 ? String(r[iAgency] || '').trim() : '';
    const program = iProgram >= 0 ? String(r[iProgram] || '').trim() : '';

    if (!pgaFlag || !restriction) continue;

    // Store at 6-digit and 4-digit prefix levels for efficient lookup
    for (const key of [prefix6, prefix4]) {
      if (!map.has(key)) {
        map.set(key, { flags: new Set(), agencies: new Set(), types: new Set(), programs: new Set() });
      }
      const entry = map.get(key);
      entry.flags.add(pgaFlag);
      if (agency) entry.agencies.add(agency.substring(0, 60));
      entry.types.add(restriction);
      if (program) entry.programs.add(program);
    }
  }

  // Convert to plain object
  const result = {};
  for (const [key, val] of map) {
    result[key] = {
      f: [...val.flags].sort(),
      a: [...val.agencies].slice(0, 3),
      t: [...val.types],
    };
  }

  return result;
}

// ---------- Main ----------
const countryRules = {};
const pgaData = {};

const files = readdirSync(ROOT).filter(f => f.endsWith('.xlsx'));

for (const file of files) {
  const filePath = join(ROOT, file);
  const name = basename(file);

  // US PGA list
  if (name.toLowerCase().includes('pga')) {
    console.log(`Parsing PGA file: ${name}`);
    const data = parsePGA(filePath);
    Object.assign(pgaData, data);
    continue;
  }

  // One Pager files — country code is first 2 chars
  const match = name.match(/^([A-Z]{2})_/);
  if (!match) continue;

  const cc = match[1];
  console.log(`Parsing One Pager: ${name} → country ${cc}`);
  const rules = parseOnePager(filePath, cc);
  if (rules.length > 0) {
    countryRules[cc] = rules;
  }
}

const output = { countryRules, pgaData };
const json = JSON.stringify(output);
writeFileSync(OUT, json, 'utf-8');

const sizeMB = (Buffer.byteLength(json) / 1024 / 1024).toFixed(2);
console.log(`\nGenerated ${OUT}`);
console.log(`Countries: ${Object.keys(countryRules).join(', ')}`);
console.log(`Total One-Pager rules: ${Object.values(countryRules).reduce((s, r) => s + r.length, 0)}`);
console.log(`PGA entries: ${Object.keys(pgaData).length}`);
console.log(`File size: ${sizeMB} MB`);
