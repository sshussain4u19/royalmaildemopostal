import data from './countryRulesData.json';

// ---------- Types ----------

export interface CountryWarning {
  level: 'prohibited' | 'restricted' | 'document';
  title: string;
  summary: string;
  agency: string;
  pgaFlags: string[];
}

interface OnePagerRule {
  hs: string[];
  type: string;
  title: string;
  summary: string;
  agency: string;
  keywords: string[];
  pga?: string[];
}

interface PGAEntry {
  f: string[];
  a: string[];
  t: string[];
}

const countryRules: Record<string, OnePagerRule[]> = data.countryRules;
const pgaData: Record<string, PGAEntry> = data.pgaData;

// Map country names / aliases to 2-letter codes used in the data
const COUNTRY_ALIASES: Record<string, string> = {
  'United States': 'US', 'USA': 'US',
  'Canada': 'CA',
  'Australia': 'AU',
  'Japan': 'JP',
  'Mexico': 'MX',
  'Germany': 'DE', 'Deutschland': 'DE',
  'Belgium': 'BE', 'Belgique': 'BE',
  'France': 'FR',
  'Switzerland': 'CH', 'Schweiz': 'CH', 'Suisse': 'CH',
  'Cyprus': 'CY',
  'United Kingdom': 'GB', 'UK': 'GB', 'Great Britain': 'GB',
};

function resolveCountryCode(input: string): string {
  const upper = input.trim().toUpperCase();
  if (countryRules[upper] || upper.length === 2) return upper;
  return COUNTRY_ALIASES[input.trim()] || upper;
}

function normalizeHS(code: string): string {
  return code.replace(/[.\s]/g, '');
}

function mapLevel(type: string): CountryWarning['level'] {
  const t = type.toUpperCase();
  if (t === 'PROHIBITED') return 'prohibited';
  if (t === 'DOCUMENT') return 'document';
  return 'restricted';
}

/**
 * Check HS-code-based country rules from the One Pager Excel data.
 * Matches hierarchically: a rule for HS "01" matches "010121", "0101210010", etc.
 */
function matchOnePagerRules(
  hsCode: string,
  countryCode: string,
  description: string,
): CountryWarning[] {
  const rules = countryRules[countryCode];
  if (!rules) return [];

  const hs = normalizeHS(hsCode);
  const desc = description.toLowerCase();
  const seen = new Set<string>();
  const warnings: CountryWarning[] = [];

  for (const rule of rules) {
    // HS code match: rule's HS prefix must match the start of the classified code
    const hsMatch = rule.hs.some(ruleHS => {
      const rhs = normalizeHS(ruleHS);
      return hs.startsWith(rhs) || rhs.startsWith(hs);
    });

    // Keyword fallback when HS doesn't match
    const kwMatch = !hsMatch && rule.keywords.length > 0 && desc.length > 0 &&
      rule.keywords.some(kw => desc.includes(kw));

    if (!hsMatch && !kwMatch) continue;

    const key = `${rule.type}:${rule.title}`;
    if (seen.has(key)) continue;
    seen.add(key);

    warnings.push({
      level: mapLevel(rule.type),
      title: rule.title,
      summary: rule.summary,
      agency: rule.agency,
      pgaFlags: rule.pga || [],
    });
  }

  return warnings;
}

/**
 * Look up PGA flags for a given HS code.
 * Tries exact 6-digit prefix first, then 4-digit prefix.
 */
function lookupPGA(hsCode: string): PGAEntry | null {
  const hs = normalizeHS(hsCode);
  const prefix6 = hs.substring(0, 6);
  const prefix4 = hs.substring(0, 4);
  return pgaData[prefix6] || pgaData[prefix4] || null;
}

/**
 * Main entry point: check all country-specific restrictions for an item.
 * Returns warnings ordered by severity (prohibited → document → restricted).
 */
export function checkCountryRestrictions(
  hsCode: string,
  countryCodeOrName: string,
  description: string = '',
): CountryWarning[] {
  const cc = resolveCountryCode(countryCodeOrName);
  const warnings = matchOnePagerRules(hsCode, cc, description);

  // Add PGA data if available for this country's HS code
  const pga = lookupPGA(hsCode);
  if (pga && pga.f.length > 0) {
    const existingFlags = new Set(warnings.flatMap(w => w.pgaFlags));
    const newFlags = pga.f.filter(f => !existingFlags.has(f));

    if (newFlags.length > 0) {
      // Check if any existing warning already covers this HS code — add flags to it
      const mainWarning = warnings.find(w => w.level !== 'prohibited');
      if (mainWarning) {
        mainWarning.pgaFlags = [...new Set([...mainWarning.pgaFlags, ...newFlags])];
      } else {
        warnings.push({
          level: pga.t.includes('PROHIBITED') ? 'prohibited' : 'document',
          title: 'PGA Documentation Required',
          summary: `This item flags for government agency review (PGA: ${newFlags.join(', ')}). Additional documentation or clearance may be required before import.`,
          agency: pga.a.join(' / ') || 'Multiple agencies',
          pgaFlags: newFlags,
        });
      }
    }
  }

  // Sort: prohibited first, then document, then restricted
  const order: Record<string, number> = { prohibited: 0, document: 1, restricted: 2 };
  warnings.sort((a, b) => (order[a.level] ?? 9) - (order[b.level] ?? 9));

  return warnings;
}

/** Returns the list of country codes that have One Pager rules */
export function getAvailableCountries(): string[] {
  return Object.keys(countryRules);
}
