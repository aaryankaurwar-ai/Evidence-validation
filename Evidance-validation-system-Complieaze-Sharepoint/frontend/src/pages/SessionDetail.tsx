import { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  Link2, RefreshCw, Play, Download, ChevronRight, ExternalLink,
  CheckCircle, XCircle, MinusCircle, AlertCircle, Loader2, Edit2, X, Check
} from 'lucide-react';
import clsx from 'clsx';
import { Sidebar } from '../components/Layout/Sidebar';
import { Button } from '../components/ui/Button';
import { ValidationBadge, LinkStatusBadge } from '../components/ui/Badge';
import { Drawer } from '../components/ui/Modal';
import { sessionsApi } from '../api/sessions';
import { RcmRow, ValidationStatus } from '../types';

type Phase = 'parse' | 'links' | 'validation';

function getPhase(status: string): Phase {
  if (['uploaded', 'parsing', 'parsed'].includes(status)) return 'parse';
  if (['link_checking', 'links_checked'].includes(status)) return 'links';
  return 'validation';
}

function ScoreRing({ score }: { score: number }) {
  const pct = Math.round(score * 100);
  const r = 28;
  const circ = 2 * Math.PI * r;
  const offset = circ - (pct / 100) * circ;
  const color = pct >= 75 ? '#16A34A' : pct >= 40 ? '#D97706' : '#DC2626';

  return (
    <div className="relative inline-flex items-center justify-center">
      <svg width={72} height={72} className="-rotate-90">
        <circle cx={36} cy={36} r={r} fill="none" stroke="#E5E7EB" strokeWidth={6} />
        <circle cx={36} cy={36} r={r} fill="none" stroke={color} strokeWidth={6}
          strokeDasharray={circ} strokeDashoffset={offset} strokeLinecap="round" />
      </svg>
      <span className="absolute text-sm font-bold" style={{ color }}>{pct}</span>
    </div>
  );
}

function RowDetailDrawer({ row, onClose }: { row: RcmRow | null; onClose: () => void }) {
  if (!row) return null;
  const link = row.edited_evidence_link || row.evidence_link;

  return (
    <Drawer isOpen={!!row} onClose={onClose}
      title={`Row ${row.row_number} — ${row.process || 'Details'}`}>
      <div className="space-y-5">
        {row.suggestive_test_performed && (
          <div>
            <h4 className="text-xs font-semibold text-gray-500 uppercase tracking-wider mb-2">
              Suggestive Test Performed
            </h4>
            <p className="text-sm text-gray-700 leading-relaxed bg-gray-50 rounded-lg p-3 whitespace-pre-wrap">
              {row.suggestive_test_performed}
            </p>
          </div>
        )}

        {link && (
          <div>
            <h4 className="text-xs font-semibold text-gray-500 uppercase tracking-wider mb-2">
              Evidence Link
            </h4>
            <a href={link} target="_blank" rel="noopener noreferrer"
              className="text-sm text-[#1B4B8A] hover:underline break-all font-mono flex items-start gap-1">
              {link}
              <ExternalLink className="h-3 w-3 flex-shrink-0 mt-0.5" />
            </a>
          </div>
        )}

        {row.validation_status !== 'pending' && (
          <>
            <div className="flex items-center justify-between bg-gray-50 rounded-xl p-4">
              <div>
                <h4 className="text-xs font-semibold text-gray-500 uppercase tracking-wider mb-2">
                  Validation Result
                </h4>
                <ValidationBadge status={row.validation_status} />
              </div>
              {row.validation_score !== null && row.validation_score !== undefined && (
                <ScoreRing score={row.validation_score} />
              )}
            </div>

            {row.validation_reasoning && (
              <div>
                <h4 className="text-xs font-semibold text-gray-500 uppercase tracking-wider mb-2">
                  AI Reasoning
                </h4>
                <p className="text-sm text-gray-700 leading-relaxed">{row.validation_reasoning}</p>
              </div>
            )}

            {row.key_findings && row.key_findings.length > 0 && (
              <div>
                <h4 className="text-xs font-semibold text-gray-500 uppercase tracking-wider mb-2">
                  Key Findings
                </h4>
                <ul className="space-y-1.5">
                  {row.key_findings.map((f, i) => (
                    <li key={i} className="flex items-start gap-2 text-sm text-gray-700">
                      <span className="text-gray-400 mt-0.5">•</span>
                      {f}
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {row.matched_elements && (
              <div>
                <h4 className="text-xs font-semibold text-green-700 uppercase tracking-wider mb-2">
                  Matched Elements
                </h4>
                <p className="text-sm text-gray-700 bg-green-50 rounded-lg p-3">{row.matched_elements}</p>
              </div>
            )}

            {row.missing_elements && (
              <div>
                <h4 className="text-xs font-semibold text-red-700 uppercase tracking-wider mb-2">
                  Missing Elements
                </h4>
                <p className="text-sm text-gray-700 bg-red-50 rounded-lg p-3">{row.missing_elements}</p>
              </div>
            )}
          </>
        )}
      </div>
    </Drawer>
  );
}

export default function SessionDetail() {
  const { sessionId } = useParams<{ sessionId: string }>();
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const [selectedRow, setSelectedRow] = useState<RcmRow | null>(null);
  const [editingRowId, setEditingRowId] = useState<string | null>(null);
  const [editedLink, setEditedLink] = useState('');
  const [linkFilter, setLinkFilter] = useState<string>('all');
  const [validationFilter, setValidationFilter] = useState<string>('all');
  const [isPolling, setIsPolling] = useState(false);

  const { data: sessionData, refetch: refetchSession } = useQuery({
    queryKey: ['session', sessionId],
    queryFn: () => sessionsApi.getSession(sessionId!),
    select: r => r.data.session,
    refetchInterval: isPolling ? 3000 : false,
  });

  const { data: rowsData, refetch: refetchRows } = useQuery({
    queryKey: ['session-rows', sessionId],
    queryFn: () => sessionsApi.getRows(sessionId!, 1, 200),
    select: r => r.data,
    enabled: !!sessionId,
    refetchInterval: isPolling ? 3000 : false,
  });

  const { data: linkStatus, refetch: refetchLinkStatus } = useQuery({
    queryKey: ['link-check-status', sessionId],
    queryFn: () => sessionsApi.getLinkCheckStatus(sessionId!),
    select: r => r.data,
    enabled: sessionData?.status === 'link_checking',
    refetchInterval: sessionData?.status === 'link_checking' ? 2000 : false,
  });

  const { data: valStatus } = useQuery({
    queryKey: ['validation-status', sessionId],
    queryFn: () => sessionsApi.getValidationStatus(sessionId!),
    select: r => r.data,
    enabled: sessionData?.status === 'validating',
    refetchInterval: sessionData?.status === 'validating' ? 3000 : false,
  });

  useEffect(() => {
    const status = sessionData?.status;
    if (status === 'validating' || status === 'link_checking' || status === 'parsing') {
      setIsPolling(true);
    } else {
      setIsPolling(false);
      if (status === 'links_checked' || status === 'completed') {
        refetchRows();
      }
    }
  }, [sessionData?.status]);

  const checkLinksMutation = useMutation({
    mutationFn: () => sessionsApi.checkLinks(sessionId!),
    onSuccess: () => {
      refetchSession();
      queryClient.invalidateQueries({ queryKey: ['link-check-status', sessionId] });
    },
  });

  const startValidationMutation = useMutation({
    mutationFn: () => sessionsApi.startValidation(sessionId!),
    onSuccess: () => {
      setIsPolling(true);
      refetchSession();
    },
  });

  const updateRowMutation = useMutation({
    mutationFn: ({ rowId, link }: { rowId: string; link: string }) =>
      sessionsApi.updateRow(rowId, link),
    onSuccess: () => {
      setEditingRowId(null);
      refetchRows();
    },
  });

  const recheckLinkMutation = useMutation({
    mutationFn: (rowId: string) => sessionsApi.recheckLink(rowId),
    onSuccess: () => refetchRows(),
  });

  const handleDownload = async () => {
    try {
      const resp = await sessionsApi.downloadReport(sessionId!);
      const url = URL.createObjectURL(new Blob([resp.data], { type: 'application/pdf' }));
      const a = document.createElement('a');
      a.href = url;
      a.download = `EVS_Report_${sessionData?.original_filename?.replace('.xlsx', '') || sessionId}.pdf`;
      a.click();
      URL.revokeObjectURL(url);
    } catch {}
  };

  const rows = rowsData?.rows || [];
  const session = sessionData;
  const phase = session ? getPhase(session.status) : 'parse';

  const filteredRows = rows.filter(row => {
    if (phase === 'links') {
      if (linkFilter === 'all') return true;
      return row.evidence_link_status === linkFilter;
    }
    if (phase === 'validation') {
      if (validationFilter === 'all') return true;
      return row.validation_status === validationFilter;
    }
    return true;
  });

  if (!session) return (
    <div className="flex h-screen bg-[#F8FAFC]">
      <Sidebar />
      <main className="flex-1 flex items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-[#1B4B8A]" />
      </main>
    </div>
  );

  return (
    <div className="flex h-screen bg-[#F8FAFC]">
      <Sidebar />
      <main className="flex-1 overflow-y-auto">
        <div className="p-6">
          {/* Header */}
          <div className="flex items-start justify-between mb-6">
            <div>
              <div className="flex items-center gap-2 text-sm text-gray-500 mb-1">
                <button onClick={() => navigate('/sessions')} className="hover:text-gray-700">Sessions</button>
                <ChevronRight className="h-3 w-3" />
                <span className="text-gray-900 font-medium">{session.original_filename}</span>
              </div>
              <p className="text-gray-500 text-sm">{session.total_rows} rows • {session.status}</p>
            </div>
            {session.status === 'completed' && (
              <Button onClick={handleDownload} leftIcon={<Download className="h-4 w-4" />}>
                Download PDF Report
              </Button>
            )}
          </div>

          {/* Progress Steps */}
          <div className="flex items-center gap-0 mb-6 bg-white rounded-xl border border-gray-200 p-4">
            {(['Upload & Parse', 'Link Check & Edit', 'AI Validation'] as const).map((label, i) => {
              const stepPhases: Phase[] = ['parse', 'links', 'validation'];
              const stepPhase = stepPhases[i];
              const isActive = phase === stepPhase;
              const isDone = stepPhases.indexOf(phase) > i;

              return (
                <div key={label} className="flex items-center flex-1">
                  <div className={clsx(
                    'flex items-center gap-2 flex-1',
                    i > 0 && 'ml-2'
                  )}>
                    <div className={clsx(
                      'w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold flex-shrink-0',
                      isDone ? 'bg-green-600 text-white' : isActive ? 'bg-[#1B4B8A] text-white' : 'bg-gray-200 text-gray-500'
                    )}>
                      {isDone ? <Check className="h-3.5 w-3.5" /> : i + 1}
                    </div>
                    <span className={clsx('text-sm font-medium', isActive ? 'text-[#1B4B8A]' : isDone ? 'text-green-700' : 'text-gray-400')}>
                      {label}
                    </span>
                  </div>
                  {i < 2 && <ChevronRight className="h-4 w-4 text-gray-300 flex-shrink-0" />}
                </div>
              );
            })}
          </div>

          {/* Phase: Parse */}
          {phase === 'parse' && (
            <div className="bg-white rounded-xl border border-gray-200 p-8 text-center">
              {session.status === 'parsing' || session.status === 'uploaded' ? (
                <>
                  <Loader2 className="h-12 w-12 text-[#1B4B8A] animate-spin mx-auto mb-4" />
                  <p className="font-semibold text-gray-900">Parsing Excel file...</p>
                  <p className="text-gray-400 text-sm mt-2">Extracting rows with evidence data</p>
                </>
              ) : session.status === 'parsed' ? (
                <>
                  <CheckCircle className="h-12 w-12 text-green-600 mx-auto mb-4" />
                  <p className="font-semibold text-gray-900">Parsing Complete — {session.total_rows} rows found</p>
                  <Button
                    onClick={() => checkLinksMutation.mutate()}
                    loading={checkLinksMutation.isPending}
                    className="mt-6"
                    leftIcon={<Link2 className="h-4 w-4" />}
                  >
                    Check Link Accessibility
                  </Button>
                </>
              ) : session.status === 'failed' ? (
                <>
                  <XCircle className="h-12 w-12 text-red-500 mx-auto mb-4" />
                  <p className="font-semibold text-red-700">Parsing Failed</p>
                  <p className="text-gray-500 text-sm mt-2">{session.error_message}</p>
                </>
              ) : null}
            </div>
          )}

          {/* Phase: Links */}
          {phase === 'links' && (
            <div>
              {/* Summary bar */}
              <div className="flex items-center justify-between mb-4">
                <div className="flex items-center gap-4 text-sm">
                  {session.status === 'link_checking' ? (
                    <div className="flex items-center gap-2 text-[#1B4B8A]">
                      <Loader2 className="h-4 w-4 animate-spin" />
                      <span>Checking {linkStatus?.checked || 0} of {linkStatus?.total || session.total_rows}...</span>
                      <span className="text-gray-400">({linkStatus?.progress_percent || 0}%)</span>
                    </div>
                  ) : (
                    <div className="flex items-center gap-4">
                      <span className="flex items-center gap-1.5 text-green-700">
                        <span className="h-2 w-2 rounded-full bg-green-500 inline-block" />
                        {rows.filter(r => r.evidence_link_status === 'accessible').length} Accessible
                      </span>
                      <span className="flex items-center gap-1.5 text-red-700">
                        <span className="h-2 w-2 rounded-full bg-red-500 inline-block" />
                        {rows.filter(r => r.evidence_link_status === 'inaccessible').length} Inaccessible
                      </span>
                      <span className="flex items-center gap-1.5 text-gray-500">
                        <span className="h-2 w-2 rounded-full bg-gray-400 inline-block" />
                        {rows.filter(r => r.evidence_link_status === 'missing').length} Missing
                      </span>
                    </div>
                  )}
                </div>

                <div className="flex items-center gap-2">
                  {session.status === 'links_checked' && (
                    <>
                      <Button
                        variant="secondary"
                        size="sm"
                        onClick={() => checkLinksMutation.mutate()}
                        loading={checkLinksMutation.isPending}
                        leftIcon={<RefreshCw className="h-3.5 w-3.5" />}
                      >
                        Re-check All
                      </Button>
                      <Button
                        size="sm"
                        onClick={() => startValidationMutation.mutate()}
                        loading={startValidationMutation.isPending}
                        leftIcon={<Play className="h-3.5 w-3.5" />}
                        disabled={rows.filter(r =>
                          r.evidence_link_status === 'accessible' || r.edited_link_status === 'accessible'
                        ).length === 0}
                      >
                        Start AI Validation
                      </Button>
                    </>
                  )}
                  {session.status === 'link_checking' && (
                    <Button variant="secondary" size="sm" onClick={() => checkLinksMutation.mutate()} disabled>
                      Checking...
                    </Button>
                  )}
                  {session.status === 'parsed' && (
                    <Button
                      size="sm"
                      onClick={() => checkLinksMutation.mutate()}
                      loading={checkLinksMutation.isPending}
                      leftIcon={<Link2 className="h-3.5 w-3.5" />}
                    >
                      Check All Links
                    </Button>
                  )}
                </div>
              </div>

              {/* Link filter tabs */}
              {session.status === 'links_checked' && (
                <div className="flex gap-1 mb-4">
                  {['all', 'accessible', 'inaccessible', 'missing'].map(f => (
                    <button
                      key={f}
                      onClick={() => setLinkFilter(f)}
                      className={clsx(
                        'px-3 py-1.5 text-xs font-medium rounded-lg transition-colors capitalize',
                        linkFilter === f ? 'bg-[#1B4B8A] text-white' : 'bg-white text-gray-600 border border-gray-200 hover:bg-gray-50'
                      )}
                    >
                      {f}
                    </button>
                  ))}
                </div>
              )}

              {/* Link check progress bar */}
              {session.status === 'link_checking' && linkStatus && (
                <div className="mb-4 h-2 bg-gray-100 rounded-full overflow-hidden">
                  <div
                    className="h-full bg-[#1B4B8A] rounded-full transition-all duration-300"
                    style={{ width: `${linkStatus.progress_percent}%` }}
                  />
                </div>
              )}

              <div className="bg-white rounded-xl border border-gray-200 overflow-hidden">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="bg-gray-50 border-b border-gray-200">
                      {['#', 'Process', 'Sub Process', 'Suggestive Test', 'Evidence Link', 'Status', 'Action'].map(h => (
                        <th key={h} className="px-3 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                          {h}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100">
                    {filteredRows.map((row) => {
                      const isEditing = editingRowId === row.id;
                      const displayLink = row.edited_evidence_link || row.evidence_link;
                      const displayStatus = row.edited_link_status || row.evidence_link_status;

                      return (
                        <tr key={row.id} className="hover:bg-gray-50">
                          <td className="px-3 py-3 text-gray-500 text-xs">{row.sr_no || row.row_number}</td>
                          <td className="px-3 py-3 text-gray-700 max-w-[120px]">
                            <span className="block truncate text-xs">{row.process || '—'}</span>
                          </td>
                          <td className="px-3 py-3 text-gray-500 max-w-[100px]">
                            <span className="block truncate text-xs">{row.sub_process || '—'}</span>
                          </td>
                          <td className="px-3 py-3 max-w-[200px]">
                            <span className="text-xs text-gray-600 line-clamp-2">
                              {row.suggestive_test_performed?.slice(0, 80) || '—'}
                              {(row.suggestive_test_performed?.length || 0) > 80 && '...'}
                            </span>
                          </td>
                          <td className="px-3 py-3 max-w-[160px]">
                            {isEditing ? (
                              <input
                                type="url"
                                value={editedLink}
                                onChange={(e) => setEditedLink(e.target.value)}
                                placeholder="Paste Google Drive URL"
                                className="w-full text-xs px-2 py-1.5 border border-[#1B4B8A] rounded-lg focus:outline-none focus:ring-1 focus:ring-[#1B4B8A] font-mono"
                                autoFocus
                              />
                            ) : (
                              <span className="text-xs font-mono text-[#1B4B8A] truncate block max-w-[140px]">
                                {displayLink ? (
                                  <a href={displayLink} target="_blank" rel="noopener noreferrer"
                                    className="hover:underline flex items-center gap-1">
                                    {displayLink.slice(0, 30)}...
                                    <ExternalLink className="h-3 w-3 flex-shrink-0" />
                                  </a>
                                ) : '—'}
                              </span>
                            )}
                          </td>
                          <td className="px-3 py-3">
                            <LinkStatusBadge status={displayStatus as any} />
                          </td>
                          <td className="px-3 py-3">
                            {isEditing ? (
                              <div className="flex items-center gap-1">
                                <button
                                  onClick={() => updateRowMutation.mutate({ rowId: row.id, link: editedLink })}
                                  className="text-green-600 hover:text-green-700 p-1"
                                  title="Save"
                                >
                                  <Check className="h-4 w-4" />
                                </button>
                                <button
                                  onClick={() => {
                                    recheckLinkMutation.mutate(row.id);
                                    updateRowMutation.mutate({ rowId: row.id, link: editedLink });
                                  }}
                                  className="text-[#1B4B8A] hover:text-blue-800 text-xs px-2 py-1 border border-[#1B4B8A] rounded whitespace-nowrap"
                                  title="Save & Re-check"
                                >
                                  Save & Check
                                </button>
                                <button
                                  onClick={() => setEditingRowId(null)}
                                  className="text-gray-400 hover:text-gray-600 p-1"
                                >
                                  <X className="h-4 w-4" />
                                </button>
                              </div>
                            ) : (
                              <div className="flex items-center gap-1">
                                {(displayStatus === 'inaccessible' || displayStatus === 'missing' || displayStatus === 'unchecked') && (
                                  <button
                                    onClick={() => {
                                      setEditingRowId(row.id);
                                      setEditedLink(row.edited_evidence_link || row.evidence_link || '');
                                    }}
                                    className="text-xs text-[#1B4B8A] hover:underline flex items-center gap-1"
                                  >
                                    <Edit2 className="h-3 w-3" />
                                    Edit
                                  </button>
                                )}
                                {displayStatus === 'accessible' && (
                                  <a href={displayLink || ''} target="_blank" rel="noopener noreferrer"
                                    className="text-xs text-gray-500 hover:text-gray-700">
                                    <ExternalLink className="h-3.5 w-3.5" />
                                  </a>
                                )}
                                {displayStatus !== 'missing' && displayLink && (
                                  <button
                                    onClick={() => recheckLinkMutation.mutate(row.id)}
                                    className="text-gray-400 hover:text-gray-600 p-1"
                                    title="Re-check link"
                                  >
                                    <RefreshCw className="h-3 w-3" />
                                  </button>
                                )}
                              </div>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
                {filteredRows.length === 0 && (
                  <div className="p-8 text-center text-gray-400 text-sm">No rows match the selected filter</div>
                )}
              </div>
            </div>
          )}

          {/* Phase: Validation */}
          {phase === 'validation' && (
            <div>
              {session.status === 'validating' && valStatus && (
                <div className="mb-4">
                  <div className="flex items-center justify-between mb-2 text-sm">
                    <div className="flex items-center gap-2 text-[#1B4B8A]">
                      <Loader2 className="h-4 w-4 animate-spin" />
                      <span>Validating row {valStatus.validated} of {valStatus.total_rows}...</span>
                    </div>
                    <span className="text-gray-500">{valStatus.progress_percent}%</span>
                  </div>
                  <div className="h-2 bg-gray-100 rounded-full overflow-hidden mb-4">
                    <div
                      className="h-full bg-[#1B4B8A] rounded-full transition-all duration-300"
                      style={{ width: `${valStatus.progress_percent}%` }}
                    />
                  </div>
                  <div className="grid grid-cols-5 gap-3">
                    {[
                      { label: 'Matched', value: valStatus.matched, color: 'text-green-700 bg-green-50' },
                      { label: 'Partial', value: valStatus.partial_match, color: 'text-amber-700 bg-amber-50' },
                      { label: 'Mismatched', value: valStatus.mismatched, color: 'text-red-700 bg-red-50' },
                      { label: 'Skipped', value: valStatus.skipped, color: 'text-gray-700 bg-gray-50' },
                      { label: 'Remaining', value: valStatus.total_rows - valStatus.validated, color: 'text-blue-700 bg-blue-50' },
                    ].map(stat => (
                      <div key={stat.label} className={`rounded-xl p-3 text-center ${stat.color}`}>
                        <p className="text-xl font-bold">{stat.value}</p>
                        <p className="text-xs mt-0.5">{stat.label}</p>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {session.status === 'completed' && (
                <div className="mb-4 flex items-center justify-between">
                  <div className="flex items-center gap-4 text-sm">
                    <span className="flex items-center gap-1.5 text-green-700 font-medium">
                      <CheckCircle className="h-4 w-4" /> {session.matched_count} Matched
                    </span>
                    <span className="flex items-center gap-1.5 text-amber-700 font-medium">
                      <MinusCircle className="h-4 w-4" /> {session.partial_match_count} Partial
                    </span>
                    <span className="flex items-center gap-1.5 text-red-700 font-medium">
                      <XCircle className="h-4 w-4" /> {session.mismatched_count} Mismatched
                    </span>
                    <span className="flex items-center gap-1.5 text-gray-500 font-medium">
                      <AlertCircle className="h-4 w-4" /> {session.skipped_count} Skipped
                    </span>
                  </div>
                  <Button onClick={handleDownload} leftIcon={<Download className="h-4 w-4" />} size="sm">
                    Download PDF Report
                  </Button>
                </div>
              )}

              {/* Validation filter tabs */}
              <div className="flex gap-1 mb-4">
                {['all', 'matched', 'partial_match', 'mismatched', 'skipped'].map(f => (
                  <button
                    key={f}
                    onClick={() => setValidationFilter(f)}
                    className={clsx(
                      'px-3 py-1.5 text-xs font-medium rounded-lg transition-colors',
                      validationFilter === f ? 'bg-[#1B4B8A] text-white' : 'bg-white text-gray-600 border border-gray-200 hover:bg-gray-50'
                    )}
                  >
                    {f === 'partial_match' ? 'Partial Match' : f.charAt(0).toUpperCase() + f.slice(1)}
                  </button>
                ))}
              </div>

              <div className="bg-white rounded-xl border border-gray-200 overflow-hidden">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="bg-gray-50 border-b border-gray-200">
                      {['#', 'Process', 'Suggestive Test', 'Evidence', 'Status', 'Score', 'Details'].map(h => (
                        <th key={h} className="px-3 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                          {h}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100">
                    {filteredRows.map((row) => (
                      <tr key={row.id} className="hover:bg-gray-50">
                        <td className="px-3 py-3 text-gray-500 text-xs">{row.sr_no || row.row_number}</td>
                        <td className="px-3 py-3 text-gray-700 max-w-[120px]">
                          <span className="block truncate text-xs">{row.process || '—'}</span>
                        </td>
                        <td className="px-3 py-3 max-w-[200px]">
                          <span className="text-xs text-gray-600">
                            {(row.suggestive_test_performed || '—').slice(0, 80)}
                            {(row.suggestive_test_performed?.length || 0) > 80 && '...'}
                          </span>
                        </td>
                        <td className="px-3 py-3 max-w-[100px]">
                          {(row.edited_evidence_link || row.evidence_link) ? (
                            <a
                              href={row.edited_evidence_link || row.evidence_link || ''}
                              target="_blank" rel="noopener noreferrer"
                              className="text-xs text-[#1B4B8A] hover:underline flex items-center gap-1 font-mono"
                            >
                              View <ExternalLink className="h-3 w-3" />
                            </a>
                          ) : '—'}
                        </td>
                        <td className="px-3 py-3">
                          {row.validation_status === 'pending' ? (
                            <Loader2 className="h-4 w-4 animate-spin text-gray-400" />
                          ) : (
                            <ValidationBadge status={row.validation_status} />
                          )}
                        </td>
                        <td className="px-3 py-3">
                          {row.validation_score !== null && row.validation_score !== undefined ? (
                            <span className={clsx(
                              'font-semibold text-sm',
                              row.validation_score >= 0.75 ? 'text-green-700' :
                              row.validation_score >= 0.4 ? 'text-amber-700' : 'text-red-700'
                            )}>
                              {Math.round(row.validation_score * 100)}
                            </span>
                          ) : '—'}
                        </td>
                        <td className="px-3 py-3">
                          {row.validation_status !== 'pending' && (
                            <button
                              onClick={() => setSelectedRow(row)}
                              className="text-xs text-[#1B4B8A] hover:underline font-medium"
                            >
                              Details
                            </button>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                {filteredRows.length === 0 && (
                  <div className="p-8 text-center text-gray-400 text-sm">No rows match the selected filter</div>
                )}
              </div>
            </div>
          )}
        </div>
      </main>

      <RowDetailDrawer row={selectedRow} onClose={() => setSelectedRow(null)} />
    </div>
  );
}
