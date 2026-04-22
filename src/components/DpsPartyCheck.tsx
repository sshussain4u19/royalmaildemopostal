import { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Loader2,
  ShieldCheck,
  ShieldOff,
  ShieldAlert,
  ExternalLink,
} from 'lucide-react';
import {
  checkBatch,
  DpsError,
  formatMatchScore,
  statusLabel,
  type DpsCheckPartyRequest,
  type DpsCheckPartyResponse,
  type DpsCheckStatus,
} from '../api/dps';

export interface DpsPartyInput {
  name: string;
  companyName?: string;
  country?: string; // ISO alpha-2
  address?: string;
  partyType: string; // label only — echoed back by DPS
}

interface DpsPartyCheckProps {
  parties: DpsPartyInput[]; // 1..N parties that should be screened together
  // Caller-defined label shown above the badge, e.g. "Sender screening".
  label?: string;
  // Fired whenever the overall check status changes so the parent can
  // gate actions like "Confirm & Calculate" / "Add to basket".
  onStatusChange?: (result: DpsCheckAggregate | null) => void;
  // Debounce before firing the check when inputs change.
  debounceMs?: number;
  // If false, the component stays idle until the parent sets this to true.
  // Useful for running a final check only when the user hits Submit.
  autoScreen?: boolean;
}

export interface DpsCheckAggregate {
  status: DpsCheckStatus;
  results: DpsCheckPartyResponse[];
  checkedAt: string;
}

function worstStatus(results: DpsCheckPartyResponse[]): DpsCheckStatus {
  if (results.some((r) => r.check_status === 'failed')) return 'failed';
  if (results.some((r) => r.check_status === 'manual_review')) return 'manual_review';
  return 'passed';
}

function partiesToRequests(parties: DpsPartyInput[]): DpsCheckPartyRequest[] {
  const out: DpsCheckPartyRequest[] = [];
  for (const p of parties) {
    const name = (p.name || '').trim();
    const company = (p.companyName || '').trim();
    const country = p.country && p.country.length === 2 ? p.country : undefined;
    if (name) {
      out.push({
        name,
        country,
        address: p.address,
        party_type: p.partyType,
      });
    }
    if (company && company !== name) {
      out.push({
        name: company,
        country,
        address: p.address,
        party_type: `${p.partyType}_company`,
      });
    }
  }
  return out;
}

function StatusIcon({ status }: { status: DpsCheckStatus }) {
  if (status === 'passed') return <ShieldCheck className="w-5 h-5 text-green-600" />;
  if (status === 'manual_review') return <ShieldAlert className="w-5 h-5 text-amber-600" />;
  return <ShieldOff className="w-5 h-5 text-red-600" />;
}

function StatusBadge({ status }: { status: DpsCheckStatus }) {
  const tone =
    status === 'passed'
      ? 'bg-green-50 text-green-800 border-green-200'
      : status === 'manual_review'
      ? 'bg-amber-50 text-amber-800 border-amber-200'
      : 'bg-red-50 text-red-800 border-red-200';
  return (
    <span className={`inline-flex items-center gap-1.5 border rounded-full px-2.5 py-0.5 text-xs font-bold ${tone}`}>
      <StatusIcon status={status} />
      {statusLabel(status)}
    </span>
  );
}

export default function DpsPartyCheck({
  parties,
  label,
  onStatusChange,
  debounceMs = 800,
  autoScreen = true,
}: DpsPartyCheckProps) {
  const [loading, setLoading] = useState(false);
  const [aggregate, setAggregate] = useState<DpsCheckAggregate | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [expanded, setExpanded] = useState(false);

  const timeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const abortRef = useRef<AbortController | null>(null);
  const onStatusChangeRef = useRef(onStatusChange);
  onStatusChangeRef.current = onStatusChange;

  // Serialize the parties into a key — re-fire the check only when the
  // actual screen-relevant fields change (not on unrelated renders).
  const partiesKey = JSON.stringify(
    parties.map((p) => [p.name?.trim() || '', p.companyName?.trim() || '', p.country || '', p.partyType])
  );

  useEffect(() => {
    if (!autoScreen) return;

    const requests = partiesToRequests(parties);

    // Cancel any pending debounce + in-flight request.
    if (timeoutRef.current) {
      clearTimeout(timeoutRef.current);
      timeoutRef.current = null;
    }
    if (abortRef.current) {
      abortRef.current.abort();
      abortRef.current = null;
    }

    if (requests.length === 0) {
      setAggregate(null);
      setError(null);
      setLoading(false);
      onStatusChangeRef.current?.(null);
      return;
    }

    timeoutRef.current = setTimeout(async () => {
      const controller = new AbortController();
      abortRef.current = controller;

      setLoading(true);
      setError(null);

      try {
        const res = await checkBatch(requests, controller.signal);

        if (controller.signal.aborted || abortRef.current !== controller) return;

        const agg: DpsCheckAggregate = {
          status: worstStatus(res.results),
          results: res.results,
          checkedAt: new Date().toISOString(),
        };
        setAggregate(agg);
        onStatusChangeRef.current?.(agg);
      } catch (err) {
        if (controller.signal.aborted || (err instanceof DOMException && err.name === 'AbortError')) {
          return;
        }
        const msg =
          err instanceof DpsError
            ? `DPS unavailable (${err.status})`
            : err instanceof Error
            ? err.message
            : 'Screening failed';
        setError(msg);
        setAggregate(null);
        onStatusChangeRef.current?.(null);
      } finally {
        if (abortRef.current === controller) {
          abortRef.current = null;
          setLoading(false);
        }
      }
    }, debounceMs);

    return () => {
      if (timeoutRef.current) {
        clearTimeout(timeoutRef.current);
        timeoutRef.current = null;
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [partiesKey, autoScreen, debounceMs]);

  useEffect(() => {
    return () => {
      if (abortRef.current) abortRef.current.abort();
      if (timeoutRef.current) clearTimeout(timeoutRef.current);
    };
  }, []);

  const hasAnyInput = parties.some((p) => (p.name || p.companyName || '').trim().length > 0);
  if (!hasAnyInput && !loading) return null;

  return (
    <div className="mt-4 border border-rm-border rounded-lg bg-white overflow-hidden">
      <div className="flex items-center justify-between px-4 py-3">
        <div className="flex items-center gap-2">
          <span className="text-sm font-bold text-rm-dark">
            {label || 'Denied Party Screening'}
          </span>
          {loading && <Loader2 className="w-4 h-4 text-rm-dark animate-spin" />}
        </div>
        <div className="flex items-center gap-2">
          {!loading && aggregate && <StatusBadge status={aggregate.status} />}
          {!loading && !aggregate && !error && (
            <span className="text-xs text-rm-gray">Waiting for input…</span>
          )}
          {error && (
            <span className="inline-flex items-center gap-1.5 text-xs text-amber-700">
              <AlertTriangle className="w-4 h-4" /> {error}
            </span>
          )}
          {aggregate && aggregate.results.some((r) => r.matches.length > 0) && (
            <button
              type="button"
              onClick={() => setExpanded((v) => !v)}
              className="text-xs text-rm-dark underline underline-offset-2 inline-flex items-center gap-1"
            >
              {expanded ? (
                <>
                  <ChevronDown className="w-3.5 h-3.5" /> Hide matches
                </>
              ) : (
                <>
                  <ChevronRight className="w-3.5 h-3.5" /> Show matches
                </>
              )}
            </button>
          )}
        </div>
      </div>

      {aggregate && expanded && (
        <div className="border-t border-rm-border bg-gray-50 px-4 py-3 space-y-3">
          {aggregate.results.map((r, idx) => (
            <div key={`${r.party_name}-${idx}`} className="bg-white border border-rm-border rounded p-3">
              <div className="flex items-center justify-between mb-2">
                <div className="text-sm">
                  <span className="font-bold text-rm-dark">{r.party_name}</span>
                  <span className="text-rm-gray ml-2 text-xs">({r.party_type})</span>
                </div>
                <StatusBadge status={r.check_status} />
              </div>

              {r.matches.length === 0 ? (
                <div className="inline-flex items-center gap-1.5 text-xs text-green-700">
                  <CheckCircle2 className="w-3.5 h-3.5" /> No matches found.
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-xs">
                    <thead>
                      <tr className="text-left text-rm-gray border-b border-rm-border">
                        <th className="py-1.5 pr-3 font-semibold">Matched name</th>
                        <th className="py-1.5 pr-3 font-semibold">Score</th>
                        <th className="py-1.5 pr-3 font-semibold">Source</th>
                        <th className="py-1.5 pr-3 font-semibold">List</th>
                        <th className="py-1.5 pr-3 font-semibold">Country</th>
                        <th className="py-1.5 pr-3 font-semibold">Programs</th>
                        <th className="py-1.5 font-semibold">Link</th>
                      </tr>
                    </thead>
                    <tbody>
                      {r.matches.map((m, i) => (
                        <tr key={i} className="border-b border-rm-border last:border-b-0">
                          <td className="py-1.5 pr-3 text-rm-dark">{m.matched_name}</td>
                          <td className="py-1.5 pr-3 font-mono text-rm-dark">{formatMatchScore(m.match_score)}</td>
                          <td className="py-1.5 pr-3 text-rm-gray">{m.source}</td>
                          <td className="py-1.5 pr-3 text-rm-gray">{m.list_type || '—'}</td>
                          <td className="py-1.5 pr-3 text-rm-gray">{m.country || '—'}</td>
                          <td className="py-1.5 pr-3 text-rm-gray">{m.programs || '—'}</td>
                          <td className="py-1.5">
                            {m.source_info_url ? (
                              <a
                                href={m.source_info_url}
                                target="_blank"
                                rel="noreferrer noopener"
                                className="inline-flex items-center gap-1 text-rm-dark underline underline-offset-2"
                              >
                                View <ExternalLink className="w-3 h-3" />
                              </a>
                            ) : (
                              '—'
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          ))}

          <div className="text-[11px] text-rm-gray pt-1">
            Screened {new Date(aggregate.checkedAt).toLocaleString()} via {aggregate.results[0]?.data_source ?? 'DPS'}.
          </div>
        </div>
      )}
    </div>
  );
}
