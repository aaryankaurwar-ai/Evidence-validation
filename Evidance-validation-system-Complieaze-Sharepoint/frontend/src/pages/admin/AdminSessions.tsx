import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { format } from 'date-fns';
import { Search, Download, Eye } from 'lucide-react';
import { Sidebar } from '../../components/Layout/Sidebar';
import { SessionStatusBadge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { adminApi } from '../../api/admin';
import { sessionsApi } from '../../api/sessions';

export default function AdminSessions() {
  const navigate = useNavigate();
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [page, setPage] = useState(1);

  const { data, isLoading } = useQuery({
    queryKey: ['admin-sessions', page, search, statusFilter],
    queryFn: () => adminApi.getAllSessions({
      page,
      per_page: 20,
      search,
      status: statusFilter,
    }),
    select: r => r.data,
  });

  const { data: stats } = useQuery({
    queryKey: ['admin-stats'],
    queryFn: () => adminApi.getStats(),
    select: r => r.data,
  });

  const sessions = data?.sessions || [];

  const handleDownload = async (sessionId: string, filename: string, e: React.MouseEvent) => {
    e.stopPropagation();
    try {
      const resp = await sessionsApi.downloadReport(sessionId);
      const url = URL.createObjectURL(new Blob([resp.data], { type: 'application/pdf' }));
      const a = document.createElement('a');
      a.href = url;
      a.download = `EVS_Report_${filename.replace('.xlsx', '')}.pdf`;
      a.click();
      URL.revokeObjectURL(url);
    } catch {}
  };

  return (
    <div className="flex h-screen bg-[#F8FAFC]">
      <Sidebar admin />
      <main className="flex-1 overflow-y-auto p-8">
        <div className="flex items-center justify-between mb-6">
          <h1 className="text-2xl font-bold text-gray-900">All Sessions</h1>
          {stats && (
            <div className="flex items-center gap-4 text-sm text-gray-500">
              <span><strong className="text-gray-900">{stats.total_sessions}</strong> total</span>
              <span><strong className="text-green-700">{stats.completed_sessions}</strong> completed</span>
              <span><strong className="text-[#1B4B8A]">{stats.overall_match_rate}%</strong> match rate</span>
            </div>
          )}
        </div>

        {/* Filters */}
        <div className="flex items-center gap-3 mb-4">
          <div className="relative flex-1 max-w-xs">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400" />
            <input
              type="text"
              placeholder="Search by filename..."
              value={search}
              onChange={(e) => { setSearch(e.target.value); setPage(1); }}
              className="w-full pl-9 pr-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-[#1B4B8A]"
            />
          </div>
          <select
            value={statusFilter}
            onChange={(e) => { setStatusFilter(e.target.value); setPage(1); }}
            className="px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-[#1B4B8A] bg-white"
          >
            <option value="">All Statuses</option>
            <option value="uploaded">Uploaded</option>
            <option value="parsed">Parsed</option>
            <option value="links_checked">Links Checked</option>
            <option value="validating">Validating</option>
            <option value="completed">Completed</option>
            <option value="failed">Failed</option>
          </select>
        </div>

        <div className="bg-white rounded-xl border border-gray-200 overflow-hidden">
          {isLoading ? (
            <div className="p-8 text-center text-gray-400">Loading...</div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="bg-gray-50 border-b border-gray-200">
                    {['Audit Name', 'Session ID', 'Filename', 'Uploaded By', 'Date', 'Status', 'Rows', 'Validated', 'Matched %', 'Actions'].map(h => (
                      <th key={h} className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                        {h}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {sessions.map(session => {
                    const matchPct = session.total_rows > 0
                      ? Math.round((session.matched_count / session.total_rows) * 100)
                      : 0;
                    return (
                      <tr key={session.id} className="hover:bg-gray-50 cursor-pointer"
                        onClick={() => navigate(`/sessions/${session.id}`)}>
                        <td className="px-4 py-3 text-gray-700 max-w-[160px] truncate font-medium">
                          {session.audit_name || '—'}
                        </td>
                        <td className="px-4 py-3 font-mono text-xs text-gray-400">
                          {session.id.slice(0, 8)}...
                        </td>
                        <td className="px-4 py-3 font-medium text-gray-900 max-w-[180px] truncate">
                          {session.original_filename}
                        </td>
                        <td className="px-4 py-3 text-gray-600">
                          <div>
                            <p className="text-sm font-medium">{session.user?.name || '—'}</p>
                            <p className="text-xs text-gray-400">{session.user?.email}</p>
                          </div>
                        </td>
                        <td className="px-4 py-3 text-gray-500 whitespace-nowrap text-xs">
                          {format(new Date(session.uploaded_at), 'dd MMM yyyy')}
                        </td>
                        <td className="px-4 py-3"><SessionStatusBadge status={session.status} /></td>
                        <td className="px-4 py-3 text-gray-700">{session.total_rows}</td>
                        <td className="px-4 py-3 text-gray-700">{session.processed_rows}</td>
                        <td className="px-4 py-3">
                          {session.status === 'completed' ? (
                            <span className={matchPct >= 70 ? 'text-green-700 font-semibold' : matchPct >= 40 ? 'text-amber-700 font-semibold' : 'text-red-700 font-semibold'}>
                              {matchPct}%
                            </span>
                          ) : '—'}
                        </td>
                        <td className="px-4 py-3">
                          <div className="flex items-center gap-2">
                            <button onClick={(e) => { e.stopPropagation(); navigate(`/sessions/${session.id}`); }}>
                              <Eye className="h-4 w-4 text-[#1B4B8A]" />
                            </button>
                            {session.status === 'completed' && (
                              <button onClick={(e) => handleDownload(session.id, session.original_filename, e)}>
                                <Download className="h-4 w-4 text-gray-400 hover:text-gray-600" />
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>

              {sessions.length === 0 && (
                <div className="p-8 text-center text-gray-400">No sessions found</div>
              )}
            </div>
          )}

          {data && data.pages > 1 && (
            <div className="flex items-center justify-between px-4 py-3 border-t border-gray-200">
              <p className="text-xs text-gray-500">
                Page {page} of {data.pages} ({data.total} total)
              </p>
              <div className="flex gap-2">
                <Button variant="secondary" size="sm" onClick={() => setPage(p => Math.max(1, p - 1))} disabled={page === 1}>
                  Previous
                </Button>
                <Button variant="secondary" size="sm" onClick={() => setPage(p => p + 1)} disabled={page >= data.pages}>
                  Next
                </Button>
              </div>
            </div>
          )}
        </div>
      </main>
    </div>
  );
}
