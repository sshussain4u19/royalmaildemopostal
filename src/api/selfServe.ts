import type { SelfServeResponse, SelfServeInteraction } from '../types';
import { getAccessToken, clearTokenCache, markAuthFailure } from './auth';

const AVALARA_VERSION = '1.0';
const DEFAULT_ORIGIN = 'GB';

async function getHeaders(method: 'GET' | 'POST' = 'POST'): Promise<Record<string, string>> {
  const token = await getAccessToken();
  const h: Record<string, string> = {
    'Accept': 'application/json',
    'Authorization': `Bearer ${token}`,
    'avalara-version': AVALARA_VERSION,
  };
  if (method === 'POST') {
    h['Content-Type'] = 'application/json';
  }
  return h;
}

/**
 * Normalize the raw API response to match our typed interface.
 * The Avalara SelfClassify API uses lowercase field names in requests (txid, interactionid)
 * and may return them in either casing depending on endpoint version.
 */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
function normalizeInteraction(raw: any): SelfServeInteraction | null {
  if (!raw) return null;
  return {
    id: raw.id ?? '',
    name: raw.name ?? '',
    label: raw.label ?? '',
    category: raw.category ?? '',
    type: raw.type ?? 'SELECTION',
    heading: raw.heading ?? '',
    attrs: Array.isArray(raw.attrs) ? raw.attrs : [],
    headings: raw.headings ?? '',
    inputType: raw.inputType ?? raw.inputtype ?? '',
    selectedString: raw.selectedString ?? raw.selectedstring ?? '',
    unSelectedString: raw.unSelectedString ?? raw.unselectedstring ?? null,
    selectedDefinition: raw.selectedDefinition ?? raw.selecteddefinition ?? '',
    ruleMismatch: raw.ruleMismatch ?? raw.rulemismatch ?? false,
    hasOther: raw.hasOther ?? raw.hasother ?? false,
    language: raw.language ?? '',
    semanticAmbiguity: raw.semanticAmbiguity ?? raw.semanticambiguity ?? false,
    answerIsOther: raw.answerIsOther ?? raw.answerisother ?? false,
    answeredWithRule: raw.answeredWithRule ?? raw.answeredwithrule ?? false,
  };
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function unwrapResponse(raw: any): any {
  // The API may wrap the payload inside a "data" envelope (ClassyVue2 reads r.data.data).
  // Detect this by checking if raw.data exists and looks like a classification response.
  if (raw && typeof raw.data === 'object' && raw.data !== null && !Array.isArray(raw.data)) {
    const d = raw.data;
    if (d.txId !== undefined || d.txid !== undefined
      || d.hsCode !== undefined || d.hscode !== undefined
      || d.currentQuestionInteraction !== undefined
      || d.currentquestioninteraction !== undefined) {
      console.debug('[SelfServe] unwrapping response from data envelope');
      return d;
    }
  }
  return raw;
}

/** Convert boolean/string/null error fields to a consistent string | null. */
function coerceError(val: unknown, fallbackLabel: string): string | null {
  if (val === null || val === undefined || val === false) return null;
  if (val === true) return fallbackLabel;
  if (typeof val === 'string' && val.trim().length > 0) return val;
  return null;
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function normalizeSelfServeResponse(raw: any): SelfServeResponse {
  const d = unwrapResponse(raw);

  console.debug('[SelfServe] normalized from:', {
    hsCode: d.hsCode ?? d.hscode,
    txId: d.txId ?? d.txid,
    hasQuestion: !!(d.currentQuestionInteraction ?? d.currentquestioninteraction),
    potentialHeadings: d.potentialHeadings ?? d.potentialheadings,
    keys: Object.keys(d).slice(0, 15),
  });

  return {
    txId: d.txId ?? d.txid ?? '',
    languageCode: d.languageCode ?? d.languagecode ?? '',
    productDescription: d.productDescription ?? d.productdescription ?? '',
    currentItemName: d.currentItemName ?? d.currentitemname ?? '',
    currentSIP: d.currentSIP ?? d.currentsip ?? '',
    currentItemDef: d.currentItemDef ?? d.currentitemdef ?? '',
    hsCode: d.hsCode ?? d.hscode ?? '',
    assumedInteractions: Array.isArray(d.assumedInteractions ?? d.assumedinteractions)
      ? (d.assumedInteractions ?? d.assumedinteractions).map(normalizeInteraction).filter(Boolean) as SelfServeInteraction[]
      : [],
    knownInteractions: Array.isArray(d.knownInteractions ?? d.knowninteractions)
      ? (d.knownInteractions ?? d.knowninteractions).map(normalizeInteraction).filter(Boolean) as SelfServeInteraction[]
      : [],
    orderedInteractions: Array.isArray(d.orderedInteractions ?? d.orderedinteractions)
      ? (d.orderedInteractions ?? d.orderedinteractions).map(normalizeInteraction).filter(Boolean) as SelfServeInteraction[]
      : [],
    currentItemInteraction: normalizeInteraction(d.currentItemInteraction ?? d.currentiteminteraction),
    currentQuestionInteraction: normalizeInteraction(d.currentQuestionInteraction ?? d.currentquestioninteraction),
    potentialHeadings: Array.isArray(d.potentialHeadings ?? d.potentialheadings)
      ? (d.potentialHeadings ?? d.potentialheadings)
      : [],
    rational: d.rational ?? '',
    duration: d.duration ?? 0,
    systemError: coerceError(d.systemError ?? d.systemerror, 'System error'),
    mixedContentError: coerceError(d.mixedContentError ?? d.mixedcontenterror, 'Mixed content error'),
    multiItemError: coerceError(d.multiItemError ?? d.multiitemerror, 'Multiple items detected'),
    itemOutOfScopeError: coerceError(d.itemOutOfScopeError ?? d.itemoutofscopeerror, 'Item out of scope'),
    errorDetail: d.errorDetail ?? d.errordetail ?? null,
    dataVersion: d.dataVersion ?? d.dataversion ?? '',
    schedule: d.schedule ?? '',
  };
}

/**
 * Start a SelfServe classification session via the Avalara SBX API.
 */
async function selfServeRequest(
  headers: Record<string, string>,
  payload: Record<string, unknown>,
  label: string,
): Promise<SelfServeResponse> {
  const doFetch = () => fetch('/api/selfclassify', {
    method: 'POST',
    headers,
    body: JSON.stringify(payload),
  });

  let response = await doFetch();

  // HTTP 401: get a fresh token and retry once
  if (response.status === 401) {
    console.warn(`[${label}] HTTP 401 — refreshing token and retrying`);
    clearTokenCache();
    try {
      headers.Authorization = `Bearer ${await getAccessToken()}`;
    } catch {
      throw new Error(`${label} failed: unable to refresh token. Please wait and try again.`);
    }
    response = await doFetch();
  }

  if (!response.ok) {
    const text = await response.text();
    throw new Error(`${label} failed (${response.status}): ${text}`);
  }

  const raw = await response.json();
  console.debug(`[${label}] raw response:`, JSON.stringify(raw).substring(0, 500));
  let data = normalizeSelfServeResponse(raw);

  // The API sometimes returns 201 with a body-level auth error even though
  // the token is valid (transient issue). Retry up to 2 times:
  //   1st retry: same token (handles transient glitches without hitting auth endpoint)
  //   2nd retry: fresh token  (handles genuinely expired token)
  if (data.systemError && data.errorDetail?.toLowerCase().includes('unauthorized')) {
    console.warn(`[${label}] body-level auth error — retrying with same token`);
    const sameTokenRetry = await doFetch();
    if (sameTokenRetry.ok) {
      const r1 = normalizeSelfServeResponse(await sameTokenRetry.json());
      if (!(r1.systemError && r1.errorDetail?.toLowerCase().includes('unauthorized'))) {
        return r1;
      }
      data = r1;
    }

    console.warn(`[${label}] same-token retry failed — refreshing token`);
    clearTokenCache();
    try {
      headers.Authorization = `Bearer ${await getAccessToken()}`;
    } catch {
      markAuthFailure();
      return data;
    }
    const freshRetry = await doFetch();
    if (!freshRetry.ok) {
      markAuthFailure();
      return data;
    }
    const r2 = normalizeSelfServeResponse(await freshRetry.json());
    if (r2.systemError && r2.errorDetail?.toLowerCase().includes('unauthorized')) {
      markAuthFailure();
    }
    return r2;
  }

  return data;
}

export async function startSelfServeClassification(
  description: string,
  destinationCountryCode: string,
): Promise<SelfServeResponse> {
  const headers = await getHeaders();

  const payload = {
    state: 'START',
    proddesc: description,
    destination: (destinationCountryCode || 'US').toUpperCase(),
    origin: DEFAULT_ORIGIN,
    lang: 'EN',
  };

  console.debug('[SelfServe START] payload:', JSON.stringify(payload));
  return selfServeRequest(headers, payload, 'SelfServe START');
}

/**
 * Continue a SelfServe classification session with the user's answer.
 * For SELECTION questions: values = [{ first: attrId, second: attrName }]
 * For VALUED questions:    values = [{ first: percentage, second: attrId }, ...] (all attrs)
 */
export async function continueSelfServeClassification(
  txId: string,
  interactionId: string,
  values: { first: string | number; second: string }[],
): Promise<SelfServeResponse> {
  const headers = await getHeaders();

  const payload = {
    state: 'CONTINUE',
    txid: txId,
    interactionid: interactionId,
    values,
  };

  console.debug('[SelfServe CONTINUE] payload:', JSON.stringify(payload));
  return selfServeRequest(headers, payload, 'SelfServe CONTINUE');
}

import type { ScheduleNode } from '../types';

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function mapScheduleChildren(children: any[]): ScheduleNode[] {
  if (!Array.isArray(children)) return [];
  return children.map(c => {
    const kids = mapScheduleChildren(c.children || []);
    const rawDesc = c.desc || c.description || '';
    const rawSelf = c.selfDesc || c.selfText || c.selfDescription || '';
    return {
      code: String(c.code || c.hsCode || '').replace(/\./g, ''),
      description: rawDesc.replace(/<[^>]*>/g, '').trim(),
      selfDescription: rawSelf.replace(/<[^>]*>/g, '').trim(),
      children: kids,
      isLeaf: kids.length === 0,
    };
  });
}

function collectLeaves(nodes: ScheduleNode[]): ScheduleNode[] {
  const leaves: ScheduleNode[] = [];
  for (const node of nodes) {
    if (node.isLeaf && node.code) {
      leaves.push(node);
    } else {
      leaves.push(...collectLeaves(node.children));
    }
  }
  return leaves;
}

/**
 * Fetch the import schedule for an HS code from the SBX tradedata endpoint.
 * URL: /importschedule/{HSCode}/{origin}/{destination}?language=EN
 * The hsCode comes from potentialHeadings in the classification response.
 * Returns flattened leaf nodes (final selectable HS codes).
 */
export async function getImportSchedule(
  hsCode: string,
  originCountryCode: string,
  destinationCountryCode: string,
): Promise<ScheduleNode[]> {
  const headers = await getHeaders('GET');
  const origin = (originCountryCode || DEFAULT_ORIGIN).toUpperCase();
  const dest = (destinationCountryCode || 'US').toUpperCase();
  const code = hsCode.replace(/\./g, '');

  const url = `/api/schedule/${code}/${origin}/${dest}?language=EN`;

  console.debug('[ImportSchedule] fetching:', url);

  try {
    let response = await fetch(url, {
      method: 'GET',
      headers,
    });

    if (response.status === 401) {
      console.warn('[ImportSchedule] 401 — refreshing token and retrying');
      clearTokenCache();
      headers.Authorization = `Bearer ${await getAccessToken()}`;
      response = await fetch(url, { method: 'GET', headers });
    }

    if (!response.ok) {
      console.warn('[ImportSchedule] request failed:', response.status);
      return [];
    }

    const data = await response.json();
    console.debug('[ImportSchedule] raw response keys:', data ? Object.keys(data) : 'null');

    if (!data || !Array.isArray(data.children) || data.children.length === 0) {
      return [];
    }

    const tree = mapScheduleChildren(data.children);
    return collectLeaves(tree);
  } catch (err) {
    console.error('Import schedule fetch failed:', err);
    return [];
  }
}
