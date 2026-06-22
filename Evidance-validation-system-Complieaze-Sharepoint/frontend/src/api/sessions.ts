import api from './client';
import {
  UploadSession, RcmRow, LinkCheckStatus, ValidationStatusResponse, ParseStatus
} from '../types';

export const sessionsApi = {
  uploadRcm: (file: File, auditName: string) => {
    const form = new FormData();
    form.append('file', file);
    form.append('audit_name', auditName);
    return api.post<{ session_id: string; status: string; message: string }>(
      '/upload/rcm', form,
      { headers: { 'Content-Type': 'multipart/form-data' } }
    );
  },

  getMySessions: (page = 1, perPage = 20) =>
    api.get<{ sessions: UploadSession[]; total: number; pages: number }>('/upload/sessions', {
      params: { page, per_page: perPage },
    }),

  getSession: (sessionId: string) =>
    api.get<{ session: UploadSession }>(`/upload/sessions/${sessionId}`),

  getParseStatus: (sessionId: string) =>
    api.get<ParseStatus>(`/upload/sessions/${sessionId}/parse-status`),

  getRows: (sessionId: string, page = 1, perPage = 100, filters?: Record<string, string>) =>
    api.get<{ rows: RcmRow[]; total: number }>(`/upload/sessions/${sessionId}/rows`, {
      params: { page, per_page: perPage, ...filters },
    }),

  checkLinks: (sessionId: string) =>
    api.post(`/upload/sessions/${sessionId}/check-links`),

  getLinkCheckStatus: (sessionId: string) =>
    api.get<LinkCheckStatus>(`/upload/sessions/${sessionId}/link-check-status`),

  updateRow: (rowId: string, editedLink: string) =>
    api.put<{ row: RcmRow }>(`/upload/rows/${rowId}`, { edited_evidence_link: editedLink }),

  recheckLink: (rowId: string) =>
    api.post<{ status: string; row: RcmRow }>(`/upload/rows/${rowId}/recheck-link`),

  startValidation: (sessionId: string) =>
    api.post(`/validation/sessions/${sessionId}/start`),

  getValidationStatus: (sessionId: string) =>
    api.get<ValidationStatusResponse>(`/validation/sessions/${sessionId}/status`),

  getResults: (sessionId: string, page = 1, perPage = 100, status?: string) =>
    api.get<{ rows: RcmRow[]; total: number }>(`/validation/sessions/${sessionId}/results`, {
      params: { page, per_page: perPage, status },
    }),

  downloadReport: (sessionId: string) =>
    api.get(`/report/sessions/${sessionId}/pdf`, { responseType: 'blob' }),
};
