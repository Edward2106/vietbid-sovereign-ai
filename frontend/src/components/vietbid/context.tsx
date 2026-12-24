import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { toast } from 'sonner';
import {
  ApiError,
  analyzeTenderWithBackend,
  fetchBackendHealth,
  runPreflightAuditApi,
  type BackendAnalyzeResponse,
  type BackendAuditReport,
  type BackendHealthResponse,
} from '@/lib/api';
import type { CompanyId } from '@/lib/procurement';

const SESSION_STORAGE_KEY = 'vietbid_analysis_session';

export type Extraction = {
  name: string;
  pages: number | null;
  characters: number;
  text: string;
  tenderId: number;
  chunks: number;
  tables: number;
  jobStatus: string;
  packageCode: string;
  packageName: string;
  detectedDomain: string;
};

interface PersistedSession {
  company: CompanyId;
  tenderId: number | null;
  extraction: Extraction | null;
  analysisData: BackendAnalyzeResponse | null;
  auditData: BackendAuditReport | null;
}

type ProcurementContextValue = {
  company: CompanyId;
  setCompany: (id: CompanyId) => void;
  extraction: Extraction | null;
  setExtraction: (value: Extraction | null) => void;
  backendHealth: BackendHealthResponse | null;
  backendOnline: boolean;
  tenderId: number | null;
  setTenderId: (id: number | null) => void;
  analysisData: BackendAnalyzeResponse | null;
  setAnalysisData: (value: BackendAnalyzeResponse | null) => void;
  auditData: BackendAuditReport | null;
  setAuditData: (value: BackendAuditReport | null) => void;
  analyzingBackend: boolean;
  auditingBackend: boolean;
  clearTenderSession: () => void;
};

const Context = createContext<ProcurementContextValue | null>(null);

function readPersistedSession(): PersistedSession | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.sessionStorage.getItem(SESSION_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<PersistedSession>;
    return {
      company: parsed.company === 'dongdo' ? 'dongdo' : 'saoviet',
      tenderId: typeof parsed.tenderId === 'number' ? parsed.tenderId : null,
      extraction: parsed.extraction ?? null,
      analysisData: parsed.analysisData ?? null,
      auditData: parsed.auditData ?? null,
    };
  } catch {
    return null;
  }
}

function writePersistedSession(state: PersistedSession): void {
  if (typeof window === 'undefined') return;
  try {
    window.sessionStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage quota errors
  }
}

export function ProcurementProvider({ children }: { children: ReactNode }) {
  const [company, setCompanyState] = useState<CompanyId>('saoviet');
  const [extraction, setExtraction] = useState<Extraction | null>(null);
  const [backendHealth, setBackendHealth] = useState<BackendHealthResponse | null>(null);
  const [tenderId, setTenderId] = useState<number | null>(null);
  const [analysisData, setAnalysisData] = useState<BackendAnalyzeResponse | null>(null);
  const [auditData, setAuditData] = useState<BackendAuditReport | null>(null);
  const [analyzingBackend, setAnalyzingBackend] = useState(false);
  const [auditingBackend, setAuditingBackend] = useState(false);
  const [sessionHydrated, setSessionHydrated] = useState(false);

  // Track which company+tender pair is already loaded so initial mount/upload doesn't double-fetch
  const lastFetchedPair = useRef<string | null>(null);

  // 1. Restore real session state from sessionStorage on client mount
  useEffect(() => {
    const saved = readPersistedSession();
    if (saved) {
      setCompanyState(saved.company);
      setTenderId(saved.tenderId);
      setExtraction(saved.extraction);
      setAnalysisData(saved.analysisData);
      setAuditData(saved.auditData);
      if (saved.tenderId !== null && saved.analysisData && saved.auditData) {
        lastFetchedPair.current = `${saved.tenderId}:${saved.company}`;
      }
    }
    setSessionHydrated(true);
  }, []);

  // 2. Persist active session state to sessionStorage whenever real backend data updates
  useEffect(() => {
    if (!sessionHydrated) return;
    writePersistedSession({
      company,
      tenderId,
      extraction,
      analysisData,
      auditData,
    });
  }, [sessionHydrated, company, tenderId, extraction, analysisData, auditData]);

  // 3. Check FastAPI backend health once on client mount
  useEffect(() => {
    const controller = new AbortController();
    fetchBackendHealth(controller.signal)
      .then((health) => setBackendHealth(health))
      .catch(() => setBackendHealth(null));
    return () => controller.abort();
  }, []);

  // 4. When company profile changes while a real tender_id is active, automatically re-call POST /api/analyze & POST /api/audit
  useEffect(() => {
    if (!sessionHydrated || tenderId === null) return;
    const pairKey = `${tenderId}:${company}`;
    if (lastFetchedPair.current === pairKey && analysisData && auditData) {
      return;
    }

    const controller = new AbortController();
    setAnalyzingBackend(true);
    setAuditingBackend(true);

    Promise.all([
      analyzeTenderWithBackend({ tenderId, company, signal: controller.signal }),
      runPreflightAuditApi({ tenderId, company, signal: controller.signal }),
    ])
      .then(([analyzeRes, auditRes]) => {
        if (controller.signal.aborted) return;
        lastFetchedPair.current = pairKey;
        setAnalysisData(analyzeRes);
        setAuditData(auditRes);
      })
      .catch((err) => {
        if (controller.signal.aborted) return;
        const msg =
          err instanceof ApiError
            ? err.message
            : 'Không thể cập nhật dữ liệu phân tích từ FastAPI Backend.';
        toast.error(msg);
      })
      .finally(() => {
        if (!controller.signal.aborted) {
          setAnalyzingBackend(false);
          setAuditingBackend(false);
        }
      });

    return () => controller.abort();
  }, [sessionHydrated, company, tenderId, analysisData, auditData]);

  function setCompany(next: CompanyId) {
    setCompanyState(next);
  }

  function handleSetAnalysisData(value: BackendAnalyzeResponse | null) {
    setAnalysisData(value);
    if (value && value.tender?.tender_id) {
      lastFetchedPair.current = `${value.tender.tender_id}:${company}`;
    }
  }

  function clearTenderSession() {
    lastFetchedPair.current = null;
    setTenderId(null);
    setExtraction(null);
    setAnalysisData(null);
    setAuditData(null);
    if (typeof window !== 'undefined') {
      try {
        window.sessionStorage.removeItem(SESSION_STORAGE_KEY);
      } catch {
        // Ignore storage errors
      }
    }
  }

  return (
    <Context.Provider
      value={{
        company,
        setCompany,
        extraction,
        setExtraction,
        backendHealth,
        backendOnline: backendHealth !== null,
        tenderId,
        setTenderId,
        analysisData,
        setAnalysisData: handleSetAnalysisData,
        auditData,
        setAuditData,
        analyzingBackend,
        auditingBackend,
        clearTenderSession,
      }}
    >
      {children}
    </Context.Provider>
  );
}

export function useProcurement() {
  const value = useContext(Context);
  if (!value) throw new Error('ProcurementProvider missing');
  return value;
}
