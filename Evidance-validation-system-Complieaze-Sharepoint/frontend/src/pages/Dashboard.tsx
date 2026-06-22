import { useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { Upload, FileText, CheckCircle, AlertCircle, MinusCircle, Download, Eye } from 'lucide-react';
import { format } from 'date-fns';
import { useAuth } from '../hooks/useAuth';
import { Sidebar } from '../components/Layout/Sidebar';
import { Button } from '../components/ui/Button';
import { SessionStatusBadge } from '../components/ui/Badge';
import { sessionsApi } from '../api/sessions';
import { UploadSession } from '../types';

function StatCard({ label, value, icon: Icon, color }: {
  label: string; value: number; icon: any; color: string;
}) {
  return (
    <div className="bg-white rounded-xl border border-gray-200 p-6 flex items-center gap-4">
      <div className={`h-12 w-12 rounded-xl flex items-center justify-center ${color}`}>
        <Icon className="h-6 w-6" />
      </div>
      <div>
        <p className="text-2xl font-bold text-gray-900">{value.toLocaleString()}</p>
        <p className="text-sm text-gray-500">{label}</p>
      </div>
    </div>
  );
}

export default function Dashboard() {
  const { user } = useAuth();
  const navigate = useNavigate();

  const { data, isLoading } = useQuery({
    queryKey: ['my-sessions'],
    queryFn: () => sessionsApi.getMySessions(1, 10),
    select: (r) => r.data,
  });

  const sessions = data?.sessions || [];

  const totalRows = sessions.reduce((s, x) => s + (x.total_rows || 0), 0);
  const totalMatched = sessions.reduce((s, x) => s + (x.matched_count || 0), 0);
  const totalPartial = sessions.reduce((s, x) => s + (x.partial_match_count || 0), 0);
  const totalMismatched = sessions.reduce((s, x) => s + (x.mismatched_count || 0), 0);

  const handleDownload = async (session: UploadSession, e: React.MouseEvent) => {
    e.stopPropagation();
    try {
      const resp = await sessionsApi.downloadReport(session.id);
      const url = URL.createObjectURL(new Blob([resp.data], { type: 'application/pdf' }));
      const a = document.createElement('a');
      a.href = url;
      a.download = `EVS_Report_${session.original_filename.replace('.xlsx', '')}.pdf`;
      a.click();
      URL.revokeObjectURL(url);
    } catch {}
  };

  return (
    <div className="flex h-screen bg-[#F8FAFC]">
      <Sidebar />
      <main className="flex-1 overflow-y-auto">
        <div className="p-8">
          <div className="flex items-center justify-between mb-8">
            <div>
              <h1 className="text-2xl font-bold text-gray-900">
                Welcome back, {user?.name?.split(' ')[0] || 'User'}
              </h1>
              <p className="text-gray-500 text-sm mt-1">
                {format(new Date(), "EEEE, dd MMMM yyyy")}
              </p>
            </div>
            <Button
              onClick={() => navigate('/upload')}
              leftIcon={<Upload className="h-4 w-4" />}
              size="lg"
            >
              Upload New RCM File
            </Button>
          </div>

          <div className="grid grid-cols-2 lg:grid-cols-5 gap-4 mb-8">
            <StatCard label="Total Sessions" value={data?.total || 0} icon={FileText} color="bg-blue-50 text-blue-600" />
            <StatCard label="Total Rows" value={totalRows} icon={FileText} color="bg-purple-50 text-purple-600" />
            <StatCard label="Matched" value={totalMatched} icon={CheckCircle} color="bg-green-50 text-green-600" />
            <StatCard label="Partial Match" value={totalPartial} icon={MinusCircle} color="bg-amber-50 text-amber-600" />
            <StatCard label="Mismatched" value={totalMismatched} icon={AlertCircle} color="bg-red-50 text-red-600" />
          </div>

          <div className="bg-white rounded-xl border border-gray-200">
            <div className="px-6 py-4 border-b border-gray-200 flex items-center justify-between">
              <h2 className="font-semibold text-gray-900">Recent Sessions</h2>
              <Button variant="ghost" size="sm" onClick={() => navigate('/sessions')}>
                View all
              </Button>
            </div>

            {isLoading ? (
              <div className="p-8 text-center text-gray-400">Loading...</div>
            ) : sessions.length === 0 ? (
              <div className="p-12 text-center">
                <FileText className="h-12 w-12 text-gray-300 mx-auto mb-3" />
                <p className="text-gray-500 font-medium">No sessions yet</p>
                <p className="text-gray-400 text-sm mt-1">Upload your first RCM file to get started</p>
                <Button
                  onClick={() => navigate('/upload')}
                  className="mt-4"
                  leftIcon={<Upload className="h-4 w-4" />}
                >
                  Upload RCM File
                </Button>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="bg-gray-50 border-b border-gray-200">
                      {['Audit Name', 'Filename', 'Uploaded', 'Status', 'Rows', 'Matched', 'Partial', 'Mismatched', 'Actions'].map(h => (
                        <th key={h} className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                          {h}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100">
                    {sessions.map((session) => (
                      <tr key={session.id} className="hover:bg-gray-50 cursor-pointer" onClick={() => navigate(`/sessions/${session.id}`)}>
                        <td className="px-4 py-3 text-gray-700 max-w-[140px] truncate">
                          {session.audit_name || '—'}
                        </td>
                        <td className="px-4 py-3 font-medium text-gray-900 max-w-[180px] truncate">
                          {session.original_filename}
                        </td>
                        <td className="px-4 py-3 text-gray-500 whitespace-nowrap">
                          {format(new Date(session.uploaded_at), 'dd MMM yyyy')}
                        </td>
                        <td className="px-4 py-3">
                          <SessionStatusBadge status={session.status} />
                        </td>
                        <td className="px-4 py-3 text-gray-700">{session.total_rows}</td>
                        <td className="px-4 py-3 text-green-700 font-medium">{session.matched_count}</td>
                        <td className="px-4 py-3 text-amber-700 font-medium">{session.partial_match_count}</td>
                        <td className="px-4 py-3 text-red-700 font-medium">{session.mismatched_count}</td>
                        <td className="px-4 py-3">
                          <div className="flex items-center gap-2">
                            <button
                              onClick={(e) => { e.stopPropagation(); navigate(`/sessions/${session.id}`); }}
                              className="text-[#1B4B8A] hover:underline text-xs font-medium"
                            >
                              <Eye className="h-4 w-4" />
                            </button>
                            {session.status === 'completed' && (
                              <button
                                onClick={(e) => handleDownload(session, e)}
                                className="text-gray-500 hover:text-gray-700"
                                title="Download Report"
                              >
                                <Download className="h-4 w-4" />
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
        </div>
      </main>
    </div>
  );
}
