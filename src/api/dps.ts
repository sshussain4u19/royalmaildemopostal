// Typed client for the standalone Denied Party Screening service.
// All calls go through the Node proxy at /api/dps/* so the browser
// never talks directly to the DPS origin (keeps CORS + auth simple).
//
// Wire matches app/models.py in the DPS service.

export type DpsPartyType =
  | 'supplier'
  | 'buyer'
  | 'manufacturer'
  | 'ior'
  | 'ship_to'
  | 'individual_seller'
  | 'individual_buyer'
  | 'sender'
  | 'recipient'
  | 'unknown';

export type DpsCheckStatus = 'passed' | 'manual_review' | 'failed';

export interface DpsCheckPartyRequest {
  name: string;
  country?: string; // ISO 3166-1 alpha-2
  address?: string;
  party_type?: DpsPartyType | string;
}

export interface DpsMatch {
  matched_name: string;
  match_score: number; // 0.0 – 1.0
  source: string;
  list_type: string | null;
  country: string | null;
  programs: string;
  source_info_url: string | null;
}

export interface DpsCheckPartyResponse {
  party_name: string;
  party_type: string;
  check_status: DpsCheckStatus;
  requires_manual_review: boolean;
  matches: DpsMatch[];
  screened_at: string;
  data_source: string;
}

export interface DpsCheckBatchResponse {
  results: DpsCheckPartyResponse[];
  count: number;
  any_failed: boolean;
  any_manual_review: boolean;
}

export interface DpsAdapterSummary {
  short_code: string;
  name: string;
  status: string;
  entry_count: number;
  loaded_at: string | null;
}

export interface DpsListSummary {
  source: string;
  entry_count: number;
}

export interface DpsListsResponse {
  data_source: string;
  loaded_at: string;
  total_entries: number;
  adapters: DpsAdapterSummary[];
  lists: DpsListSummary[];
}

export interface DpsHealthResponse {
  status: 'ok' | 'degraded';
  version: string;
  data_source: string;
  total_entries: number;
}

// Thrown when the proxy/upstream returns non-OK. Callers decide whether
// to surface the error or treat it as a degraded check.
export class DpsError extends Error {
  status: number;
  body: string;
  constructor(status: number, body: string) {
    super(`DPS request failed (${status}): ${body.slice(0, 200)}`);
    this.status = status;
    this.body = body;
  }
}

async function dpsFetch<T>(
  path: string,
  init: RequestInit & { signal?: AbortSignal } = {}
): Promise<T> {
  const resp = await fetch(`/api/dps${path}`, {
    ...init,
    headers: {
      Accept: 'application/json',
      ...(init.body ? { 'Content-Type': 'application/json' } : {}),
      ...(init.headers || {}),
    },
  });
  if (!resp.ok) {
    const text = await resp.text().catch(() => '');
    throw new DpsError(resp.status, text);
  }
  return (await resp.json()) as T;
}

export async function checkParty(
  req: DpsCheckPartyRequest,
  signal?: AbortSignal
): Promise<DpsCheckPartyResponse> {
  return dpsFetch<DpsCheckPartyResponse>('/check-party', {
    method: 'POST',
    body: JSON.stringify(req),
    signal,
  });
}

export async function checkBatch(
  parties: DpsCheckPartyRequest[],
  signal?: AbortSignal
): Promise<DpsCheckBatchResponse> {
  return dpsFetch<DpsCheckBatchResponse>('/check-batch', {
    method: 'POST',
    body: JSON.stringify({ parties }),
    signal,
  });
}

export async function getLists(signal?: AbortSignal): Promise<DpsListsResponse> {
  return dpsFetch<DpsListsResponse>('/lists', { method: 'GET', signal });
}

export async function getHealth(signal?: AbortSignal): Promise<DpsHealthResponse> {
  return dpsFetch<DpsHealthResponse>('/health', { method: 'GET', signal });
}

// Convenience helpers for UI code.

export function statusColor(status: DpsCheckStatus): 'green' | 'amber' | 'red' {
  switch (status) {
    case 'passed':
      return 'green';
    case 'manual_review':
      return 'amber';
    case 'failed':
      return 'red';
  }
}

export function statusLabel(status: DpsCheckStatus): string {
  switch (status) {
    case 'passed':
      return 'Passed';
    case 'manual_review':
      return 'Manual review';
    case 'failed':
      return 'Failed — do not ship';
  }
}

export function formatMatchScore(score: number): string {
  return `${(score * 100).toFixed(0)}%`;
}
