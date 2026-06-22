export interface User {
  id: string;
  email: string;
  name: string | null;
  role: 'admin' | 'user';
  is_active: boolean;
  last_login: string | null;
  created_at: string;
  session_count?: number;
}

export interface Invitation {
  id: string;
  email: string;
  role: 'admin' | 'user';
  invited_by: string;
  inviter_name: string | null;
  status: 'pending' | 'accepted' | 'expired';
  expires_at: string;
  created_at: string;
}

export interface UploadSession {
  id: string;
  user_id: string;
  audit_name: string | null;
  filename: string;
  original_filename: string;
  status: SessionStatus;
  total_rows: number;
  processed_rows: number;
  matched_count: number;
  partial_match_count: number;
  mismatched_count: number;
  skipped_count: number;
  error_message: string | null;
  uploaded_at: string;
  completed_at: string | null;
  user?: { id: string; name: string; email: string };
}

export type SessionStatus =
  | 'uploaded'
  | 'parsing'
  | 'parsed'
  | 'link_checking'
  | 'links_checked'
  | 'validating'
  | 'completed'
  | 'failed';

export type LinkStatus = 'unchecked' | 'accessible' | 'inaccessible' | 'missing';
export type ValidationStatus = 'pending' | 'matched' | 'partial_match' | 'mismatched' | 'skipped' | 'error';

export interface RcmRow {
  id: string;
  session_id: string;
  row_number: number;
  sr_no: string | null;
  process: string | null;
  sub_process: string | null;
  risk_description: string | null;
  control_description: string | null;
  sample_size: string | null;
  suggestive_test_performed: string | null;
  evidence_link: string | null;
  evidence_link_status: LinkStatus;
  edited_evidence_link: string | null;
  edited_link_status: LinkStatus | null;
  validation_status: ValidationStatus;
  validation_score: number | null;
  validation_reasoning: string | null;
  key_findings: string[] | null;
  matched_elements: string | null;
  missing_elements: string | null;
  extra_elements: string | null;
  created_at: string;
  updated_at: string;
}

export interface LinkCheckStatus {
  session_status: string;
  total: number;
  checked: number;
  accessible: number;
  inaccessible: number;
  missing: number;
  unchecked: number;
  progress_percent: number;
}

export interface ValidationStatusResponse {
  session_status: string;
  total_rows: number;
  validated: number;
  matched: number;
  partial_match: number;
  mismatched: number;
  skipped: number;
  error: number;
  progress_percent: number;
  current_row_number: number | null;
}

export interface ParseStatus {
  status: SessionStatus;
  total_rows: number;
  rows_with_links: number;
  rows_missing_links: number;
  error_message: string | null;
}
