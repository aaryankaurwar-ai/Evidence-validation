import { useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { format } from 'date-fns';
import { FileText, Eye, Download } from 'lucide-react';
import { Sidebar } from '../components/Layout/Sidebar';
import { SessionStatusBadge } from '../components/ui/Badge';
import { sessionsApi } from '../api/sessions';

export default function SessionsPage() {
  const navigate = useNavigate();

  const { data, isLoading } = useQuery({
    queryKey: ['my-sessions-all'],
    queryFn: () => sessionsApi.getMySessions(1, 100),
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
      <Sidebar />
      <main className="flex-1 overflow-y-auto p-8">
        <h1 className="text-2xl font-bold text-gray-900 mb-6">My Sessions</h1>

        <div className="bg-white rounded-xl border border-gray-200">
          {isLoading ? (
            <div className="p-8 text-center text-gray-400">Loading...</div>
          ) : sessions.length === 0 ? (
            <div className="p-12 text-center">
              <FileText className="h-12 w-12 text-gray-300 mx-auto mb-3" />
              <p className="text-gray-500">No sessions found</p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="bg-gray-50 border-b border-gray-200">
                    {['Audit Name', 'Filename', 'Uploaded', 'Status', 'Total Rows', 'Matched', 'Partial', 'Mismatched', 'Skipped', 'Actions'].map(h => (
                      <th key={h} className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                        {h}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {sessions.map(session => (
                    <tr key={session.id}
                      className="hover:bg-gray-50 cursor-pointer"
                      onClick={() => navigate(`/sessions/${session.id}`)}>
                      <td className="px-4 py-3 text-gray-700 max-w-[160px] truncate">
                        {session.audit_name || '—'}
                      </td>
                      <td className="px-4 py-3 font-medium text-gray-900 max-w-[200px] truncate">
                        {session.original_filename}
                      </td>
                      <td className="px-4 py-3 text-gray-500 whitespace-nowrap">
                        {format(new Date(session.uploaded_at), 'dd MMM yyyy')}
                      </td>
                      <td className="px-4 py-3"><SessionStatusBadge status={session.status} /></td>
                      <td className="px-4 py-3 text-gray-700">{session.total_rows}</td>
                      <td className="px-4 py-3 text-green-700 font-medium">{session.matched_count}</td>
                      <td className="px-4 py-3 text-amber-700 font-medium">{session.partial_match_count}</td>
                      <td className="px-4 py-3 text-red-700 font-medium">{session.mismatched_count}</td>
                      <td className="px-4 py-3 text-gray-500">{session.skipped_count}</td>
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
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </main>
    </div>
  );
}
