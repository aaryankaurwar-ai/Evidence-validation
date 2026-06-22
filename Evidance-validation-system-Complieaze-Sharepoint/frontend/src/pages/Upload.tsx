import { useState, useCallback, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useDropzone } from 'react-dropzone';
import {
  FileSpreadsheet, CheckCircle, AlertTriangle,
  ArrowRight, Loader2, ClipboardList, Plus, Eye,
} from 'lucide-react';
import clsx from 'clsx';
import { Sidebar } from '../components/Layout/Sidebar';
import { Button } from '../components/ui/Button';
import { sessionsApi } from '../api/sessions';
import { ParseStatus } from '../types';

interface UploadedRcm {
  sessionId: string;
  filename: string;
  parseStatus: ParseStatus | null;
}

export default function UploadPage() {
  const navigate = useNavigate();

  // Step 1: enter audit name; Step 2: upload RCMs
  const [step, setStep] = useState<'audit' | 'upload'>('audit');
  const [auditName, setAuditName] = useState('');
  const [auditNameError, setAuditNameError] = useState('');

  // Per-file upload state
  const [uploading, setUploading] = useState(false);
  const [currentSessionId, setCurrentSessionId] = useState<string | null>(null);
  const [currentFilename, setCurrentFilename] = useState('');
  const [parseStatus, setParseStatus] = useState<ParseStatus | null>(null);
  const [uploadError, setUploadError] = useState('');

  // All RCMs uploaded under this audit
  const [uploadedRcms, setUploadedRcms] = useState<UploadedRcm[]>([]);

  const handleAuditSubmit = () => {
    if (!auditName.trim()) {
      setAuditNameError('Audit name is required');
      return;
    }
    setAuditNameError('');
    setStep('upload');
  };

  const resetForNextUpload = () => {
    setCurrentSessionId(null);
    setCurrentFilename('');
    setParseStatus(null);
    setUploadError('');
    setUploading(false);
  };

  const onDrop = useCallback(async (acceptedFiles: File[]) => {
    const file = acceptedFiles[0];
    if (!file) return;

    if (!file.name.endsWith('.xlsx')) {
      setUploadError('Only .xlsx files are accepted.');
      return;
    }
    if (file.size > 50 * 1024 * 1024) {
      setUploadError('File size must be under 50MB.');
      return;
    }

    setUploadError('');
    setUploading(true);
    setCurrentFilename(file.name);
    setParseStatus(null);

    try {
      const resp = await sessionsApi.uploadRcm(file, auditName);
      setCurrentSessionId(resp.data.session_id);
    } catch (err: any) {
      setUploadError(err.response?.data?.error || 'Upload failed. Please try again.');
      setUploading(false);
    }
  }, [auditName]);

  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    onDrop,
    accept: { 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet': ['.xlsx'] },
    maxFiles: 1,
    disabled: uploading || !!currentSessionId,
  });

  // Poll parse status for current upload
  useEffect(() => {
    if (!currentSessionId) return;
    let timeout: ReturnType<typeof setTimeout>;

    const poll = async () => {
      try {
        const resp = await sessionsApi.getParseStatus(currentSessionId);
        setParseStatus(resp.data);
        if (resp.data.status === 'parsing' || resp.data.status === 'uploaded') {
          timeout = setTimeout(poll, 1500);
        } else {
          setUploading(false);
          if (resp.data.status !== 'failed') {
            setUploadedRcms(prev => [...prev, {
              sessionId: currentSessionId,
              filename: currentFilename,
              parseStatus: resp.data,
            }]);
          }
        }
      } catch {
        timeout = setTimeout(poll, 2000);
      }
    };

    poll();
    return () => clearTimeout(timeout);
  }, [currentSessionId, currentFilename]);

  return (
    <div className="flex h-screen bg-[#F8FAFC]">
      <Sidebar />
      <main className="flex-1 overflow-y-auto p-8">
        <div className="max-w-2xl mx-auto">

          {/* Step 1 — Audit Name */}
          {step === 'audit' && (
            <>
              <div className="mb-8">
                <h1 className="text-2xl font-bold text-gray-900">New Audit</h1>
                <p className="text-gray-500 mt-1 text-sm">Enter an audit name first. You can upload multiple RCM files under the same audit.</p>
              </div>

              <div className="bg-white rounded-2xl border border-gray-200 p-8">
                <div className="flex items-center gap-3 mb-6">
                  <div className="h-10 w-10 rounded-xl bg-blue-50 flex items-center justify-center">
                    <ClipboardList className="h-5 w-5 text-[#1B4B8A]" />
                  </div>
                  <div>
                    <p className="font-semibold text-gray-900">Audit Details</p>
                    <p className="text-xs text-gray-400">Step 1 of 2</p>
                  </div>
                </div>

                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Audit Name <span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  value={auditName}
                  onChange={(e) => { setAuditName(e.target.value); setAuditNameError(''); }}
                  onKeyDown={(e) => e.key === 'Enter' && handleAuditSubmit()}
                  placeholder="e.g. Q1 2026 Internal Audit — Procurement"
                  className={clsx(
                    'w-full px-4 py-3 border rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-[#1B4B8A]',
                    auditNameError ? 'border-red-400' : 'border-gray-300',
                  )}
                />
                {auditNameError && (
                  <p className="mt-1 text-xs text-red-600">{auditNameError}</p>
                )}

                <Button
                  onClick={handleAuditSubmit}
                  size="lg"
                  className="w-full mt-6"
                  rightIcon={<ArrowRight className="h-4 w-4" />}
                >
                  Continue to Upload
                </Button>
              </div>
            </>
          )}

          {/* Step 2 — Upload RCMs */}
          {step === 'upload' && (
            <>
              <div className="mb-6">
                <div className="flex items-center gap-2 mb-1">
                  <span className="text-xs font-medium text-[#1B4B8A] bg-blue-50 px-2 py-0.5 rounded-full">
                    Audit: {auditName}
                  </span>
                  <button
                    onClick={() => { setStep('audit'); resetForNextUpload(); setUploadedRcms([]); }}
                    className="text-xs text-gray-400 hover:text-gray-600 underline"
                  >
                    Change
                  </button>
                </div>
                <h1 className="text-2xl font-bold text-gray-900">Upload RCM File</h1>
                <p className="text-gray-500 mt-1 text-sm">Upload one or more Excel (.xlsx) RCM files for this audit.</p>
              </div>

              {/* Previously uploaded RCMs under this audit */}
              {uploadedRcms.length > 0 && (
                <div className="mb-4 bg-green-50 border border-green-200 rounded-xl p-4 space-y-2">
                  <p className="text-xs font-semibold text-green-700 uppercase tracking-wide">Uploaded under this audit</p>
                  {uploadedRcms.map((rcm) => (
                    <div key={rcm.sessionId} className="flex items-center justify-between bg-white rounded-lg px-3 py-2 border border-green-100">
                      <div className="flex items-center gap-2">
                        <CheckCircle className="h-4 w-4 text-green-600 flex-shrink-0" />
                        <span className="text-sm text-gray-700 font-medium truncate max-w-[260px]">{rcm.filename}</span>
                        <span className="text-xs text-gray-400">{rcm.parseStatus?.total_rows} rows</span>
                      </div>
                      <button
                        onClick={() => navigate(`/sessions/${rcm.sessionId}`)}
                        className="text-[#1B4B8A] hover:underline text-xs flex items-center gap-1"
                      >
                        <Eye className="h-3 w-3" /> View
                      </button>
                    </div>
                  ))}
                </div>
              )}

              {/* Dropzone or parse result */}
              {!currentSessionId ? (
                <>
                  <div
                    {...getRootProps()}
                    className={clsx(
                      'border-2 border-dashed rounded-2xl p-12 text-center cursor-pointer transition-all',
                      isDragActive
                        ? 'border-[#1B4B8A] bg-blue-50'
                        : 'border-gray-300 hover:border-[#1B4B8A] hover:bg-gray-50',
                      uploading && 'pointer-events-none opacity-60',
                    )}
                  >
                    <input {...getInputProps()} />
                    <div className="flex flex-col items-center gap-4">
                      <div className={clsx(
                        'w-20 h-20 rounded-2xl flex items-center justify-center',
                        isDragActive ? 'bg-[#1B4B8A]' : 'bg-gray-100',
                      )}>
                        <FileSpreadsheet className={clsx('h-10 w-10', isDragActive ? 'text-white' : 'text-gray-400')} />
                      </div>
                      {isDragActive ? (
                        <p className="text-[#1B4B8A] font-semibold text-lg">Drop the file here</p>
                      ) : (
                        <>
                          <div>
                            <p className="font-semibold text-gray-700 text-lg">
                              {uploadedRcms.length > 0 ? 'Upload another RCM file' : 'Drag & drop your RCM file here'}
                            </p>
                            <p className="text-gray-400 text-sm mt-1">or click to browse files</p>
                          </div>
                          <div className="flex items-center gap-3 text-xs text-gray-400">
                            <span className="bg-gray-100 px-2 py-1 rounded">Excel .xlsx</span>
                            <span className="bg-gray-100 px-2 py-1 rounded">Max 50MB</span>
                          </div>
                        </>
                      )}
                    </div>
                  </div>

                  {uploadError && (
                    <div className="mt-4 flex items-center gap-2 bg-red-50 border border-red-200 rounded-lg p-4">
                      <AlertTriangle className="h-4 w-4 text-red-500 flex-shrink-0" />
                      <p className="text-red-700 text-sm">{uploadError}</p>
                    </div>
                  )}
                </>
              ) : (
                <div className="bg-white rounded-2xl border border-gray-200 p-8">
                  {uploading || parseStatus?.status === 'parsing' || parseStatus?.status === 'uploaded' ? (
                    <div className="text-center">
                      <Loader2 className="h-12 w-12 text-[#1B4B8A] animate-spin mx-auto mb-4" />
                      <p className="font-semibold text-gray-900">
                        {!parseStatus ? 'Uploading file...' : 'Parsing Excel file...'}
                      </p>
                      <p className="text-gray-400 text-sm mt-2">Scanning rows for evidence data</p>
                    </div>
                  ) : parseStatus?.status === 'failed' ? (
                    <div className="text-center">
                      <AlertTriangle className="h-12 w-12 text-red-500 mx-auto mb-4" />
                      <p className="font-semibold text-red-700">Parsing Failed</p>
                      <p className="text-gray-500 text-sm mt-2">{parseStatus.error_message || 'Could not parse the file.'}</p>
                      <Button variant="secondary" className="mt-4" onClick={resetForNextUpload}>
                        Try Again
                      </Button>
                    </div>
                  ) : parseStatus && (
                    <div>
                      <div className="flex items-center gap-3 mb-6">
                        <CheckCircle className="h-8 w-8 text-green-600" />
                        <div>
                          <p className="font-semibold text-gray-900 text-lg">Parsing Complete</p>
                          <p className="text-gray-500 text-sm">{currentFilename}</p>
                        </div>
                      </div>

                      <div className="grid grid-cols-3 gap-4 mb-6">
                        <div className="bg-blue-50 rounded-xl p-4 text-center">
                          <p className="text-2xl font-bold text-[#1B4B8A]">{parseStatus.total_rows}</p>
                          <p className="text-xs text-gray-500 mt-1">Total Rows Found</p>
                        </div>
                        <div className="bg-green-50 rounded-xl p-4 text-center">
                          <p className="text-2xl font-bold text-green-700">{parseStatus.rows_with_links}</p>
                          <p className="text-xs text-gray-500 mt-1">With Evidence Links</p>
                        </div>
                        <div className="bg-amber-50 rounded-xl p-4 text-center">
                          <p className="text-2xl font-bold text-amber-700">{parseStatus.rows_missing_links}</p>
                          <p className="text-xs text-gray-500 mt-1">Missing Links</p>
                        </div>
                      </div>

                      <div className="flex gap-3">
                        <Button
                          onClick={() => navigate(`/sessions/${currentSessionId}`)}
                          rightIcon={<ArrowRight className="h-4 w-4" />}
                          size="lg"
                          className="flex-1"
                        >
                          Proceed to Link Check
                        </Button>
                        <Button
                          variant="secondary"
                          size="lg"
                          onClick={resetForNextUpload}
                          leftIcon={<Plus className="h-4 w-4" />}
                        >
                          Upload Another RCM
                        </Button>
                      </div>
                    </div>
                  )}
                </div>
              )}
            </>
          )}
        </div>
      </main>
    </div>
  );
}
