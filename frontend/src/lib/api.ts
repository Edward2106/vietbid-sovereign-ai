import type { CompanyId, Status } from './procurement';

export type BackendProfileId = 'profile_valid' | 'profile_seeded_errors';

export function toBackendProfileId(company: CompanyId): BackendProfileId {
  return company === 'saoviet' ? 'profile_valid' : 'profile_seeded_errors';
}

const rawApiBase = import.meta.env['VITE_API_BASE_URL'];
const API_BASE = typeof rawApiBase === 'string' ? rawApiBase.replace(/\/$/, '') : '';
const DEFAULT_TIMEOUT_MS = 30_000;

export class ApiError extends Error {
  readonly status: number | null;
  readonly isNetworkOrTimeout: boolean;

  constructor(message: string, status: number | null = null, isNetworkOrTimeout = false) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.isNetworkOrTimeout = isNetworkOrTimeout;
  }
}

async function fetchWithTimeout(
  url: string,
  init: RequestInit = {},
  timeoutMs: number = DEFAULT_TIMEOUT_MS,
  externalSignal?: AbortSignal
): Promise<Response> {
  const controller = new AbortController();
  const timer = globalThis.setTimeout(() => controller.abort('timeout'), timeoutMs);

  const onExternalAbort = () => controller.abort(externalSignal?.reason ?? 'aborted');
  if (externalSignal) {
    if (externalSignal.aborted) {
      globalThis.clearTimeout(timer);
      throw new ApiError('Yêu cầu đã bị hủy.', null, true);
    }
    externalSignal.addEventListener('abort', onExternalAbort, { once: true });
  }

  try {
    return await fetch(url, {
      ...init,
      signal: controller.signal,
    });
  } catch (err) {
    if (externalSignal?.aborted) {
      throw new ApiError('Yêu cầu đã bị hủy.', null, true);
    }
    if (controller.signal.aborted) {
      throw new ApiError(
        'Hết thời gian chờ phản hồi từ máy chủ phân tích (30 giây). Vui lòng thử lại.',
        null,
        true
      );
    }
    throw new ApiError(
      'Không thể kết nối tới máy chủ FastAPI nội địa. Kiểm tra dịch vụ backend.',
      null,
      true
    );
  } finally {
    globalThis.clearTimeout(timer);
    if (externalSignal) {
      externalSignal.removeEventListener('abort', onExternalAbort);
    }
  }
}

async function extractErrorMessage(res: Response, fallback: string): Promise<string> {
  try {
    const ct = res.headers.get('content-type') ?? '';
    if (ct.includes('application/json')) {
      const payload = (await res.json()) as { detail?: unknown };
      if (typeof payload.detail === 'string' && payload.detail.trim()) {
        return payload.detail;
      }
    } else {
      const text = (await res.text()).trim();
      if (text && text.length < 300) return text;
    }
  } catch {
    // Fall through to status-based Vietnamese message
  }
  if (res.status === 413) {
    return 'Kích thước tệp vượt quá giới hạn cho phép (25 MB).';
  }
  if (res.status >= 500) {
    return 'Máy chủ phân tích đang gặp sự cố tạm thời (HTTP 5xx). Vui lòng thử lại sau.';
  }
  return `${fallback} (HTTP ${res.status})`;
}

export interface BackendHealthResponse {
  status: string;
  service: string;
  version: string;
  sovereign_mode?: string;
  use_mock_llm: boolean;
  postgres_connected: boolean;
  redis_connected: boolean;
}

export interface BackendTenderSummary {
  tender_id: number;
  filename: string;
  status: string;
  job_status: string;
  page_count: number;
  character_count: number;
  table_count: number;
  chunk_count: number;
  preview_snippet: string;
  detected_domain: string;
  detected_keywords: string[];
  package_name: string;
  package_code: string;
  procuring_entity: string;
  budget_vnd: number;
  bid_security_vnd: number;
  bid_validity_days: number;
  bid_closing_date: string;
  ocr_engine: string;
}

export interface BackendUploadResponse {
  message: string;
  page_count: number;
  character_count: number;
  preview_snippet: string;
  tender: BackendTenderSummary;
}

export interface BackendRiskAlert {
  severity: 'CRITICAL' | 'HIGH' | 'MEDIUM' | 'LOW';
  category: string;
  clause_ref: string;
  message: string;
  recommendation: string;
}

export interface BackendGoNoGoResponse {
  score: number;
  decision: 'NÊN THAM GIA' | 'CÂN NHẮC' | 'KHÔNG NÊN';
  risk_alerts: BackendRiskAlert[];
  rationale: string;
  category_scores: Record<string, number>;
}

export interface BackendComplianceRow {
  clause_ref: string;
  requirement: string;
  company_evidence: string;
  status: Status;
  gap_note: string;
}

export interface BackendAuditCheckItem {
  rule_code: string;
  title: string;
  status: 'PASS' | 'WARN' | 'FAIL';
  detail: string;
}

export interface BackendAuditReport {
  passed: boolean;
  critical_errors: string[];
  warnings: string[];
  checklist: BackendAuditCheckItem[];
  audit_log_id: number | null;
}

export interface BackendAnalyzeResponse {
  tender: BackendTenderSummary;
  profile_id: string;
  company_name: string;
  go_nogo: BackendGoNoGoResponse;
  compliance_matrix: BackendComplianceRow[];
  preflight_audit?: BackendAuditReport | null;
}

export async function fetchBackendHealth(signal?: AbortSignal): Promise<BackendHealthResponse> {
  const res = await fetchWithTimeout(`${API_BASE}/health`, { method: 'GET' }, 8_000, signal);
  if (!res.ok) {
    throw new ApiError(await extractErrorMessage(res, 'Kiểm tra trạng thái thất bại'), res.status);
  }
  return (await res.json()) as BackendHealthResponse;
}

export async function uploadHsmtDocument(options: {
  file?: File | null;
  useSample?: boolean;
}): Promise<BackendUploadResponse> {
  const formData = new FormData();
  if (options.file) {
    formData.append('file', options.file);
    formData.append('use_sample', 'false');
  } else {
    formData.append('use_sample', options.useSample !== false ? 'true' : 'false');
  }

  const res = await fetchWithTimeout(
    `${API_BASE}/api/upload-hsmt`,
    { method: 'POST', body: formData },
    DEFAULT_TIMEOUT_MS
  );
  if (!res.ok) {
    throw new ApiError(await extractErrorMessage(res, 'Tải lên E-HSMT thất bại'), res.status);
  }
  return (await res.json()) as BackendUploadResponse;
}

export async function analyzeTenderWithBackend(params: {
  tenderId?: number | null;
  company: CompanyId;
  signal?: AbortSignal;
}): Promise<BackendAnalyzeResponse> {
  const res = await fetchWithTimeout(
    `${API_BASE}/api/analyze`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        tender_id: params.tenderId ?? null,
        profile_id: toBackendProfileId(params.company),
      }),
    },
    DEFAULT_TIMEOUT_MS,
    params.signal
  );
  if (!res.ok) {
    throw new ApiError(await extractErrorMessage(res, 'Phân tích AI thất bại'), res.status);
  }
  return (await res.json()) as BackendAnalyzeResponse;
}

export async function runPreflightAuditApi(params: {
  tenderId?: number | null;
  company: CompanyId;
  referenceDate?: string;
  signal?: AbortSignal;
}): Promise<BackendAuditReport> {
  const res = await fetchWithTimeout(
    `${API_BASE}/api/audit`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        tender_id: params.tenderId ?? null,
        profile_id: toBackendProfileId(params.company),
        reference_date: params.referenceDate ?? '2026-12-22',
      }),
    },
    DEFAULT_TIMEOUT_MS,
    params.signal
  );
  if (!res.ok) {
    throw new ApiError(await extractErrorMessage(res, 'Kiểm toán Pre-flight thất bại'), res.status);
  }
  return (await res.json()) as BackendAuditReport;
}

export async function downloadBackendComplianceDocx(params: {
  tenderId?: number | null;
  company: CompanyId;
}): Promise<string> {
  const profileId = toBackendProfileId(params.company);
  const resolvedTenderId = params.tenderId ?? 1;
  const url = `${API_BASE}/api/matrix/export/${resolvedTenderId}?profile_id=${encodeURIComponent(profileId)}`;

  const res = await fetchWithTimeout(url, { method: 'GET' }, DEFAULT_TIMEOUT_MS);
  if (!res.ok) {
    throw new ApiError(await extractErrorMessage(res, 'Xuất báo cáo Word (.docx) thất bại'), res.status);
  }

  const blob = await res.blob();
  const disposition = res.headers.get('content-disposition') ?? '';
  let filename = `Compliance_Matrix_T${resolvedTenderId}_${profileId}.docx`;
  const match = disposition.match(/filename="?([^";]+)"?/i);
  if (match?.[1]) {
    filename = match[1].trim();
  }

  const objectUrl = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = objectUrl;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  window.setTimeout(() => URL.revokeObjectURL(objectUrl), 30000);
  return filename;
}
