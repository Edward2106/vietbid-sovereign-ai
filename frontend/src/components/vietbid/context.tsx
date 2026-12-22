import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import {
  analyzeTenderWithBackend,
  fetchBackendHealth,
  type BackendAnalyzeResponse,
  type BackendAuditReport,
  type BackendHealthResponse,
} from '@/lib/api';
import type { CompanyId } from '@/lib/procurement';

export type Extraction = {
  name: string;
  pages: number | null;
  characters: number;
  text: string;
  sample: boolean;
  tenderId?: number | null;
  chunks?: number | null;
  tables?: number | null;
  jobStatus?: string;
  packageCode?: string;
  packageName?: string;
  fromBackend?: boolean;
};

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
};

const Context = createContext<ProcurementContextValue | null>(null);

export function ProcurementProvider({ children }: { children: ReactNode }) {
  const [company, setCompany] = useState<CompanyId>('saoviet');
  const [extraction, setExtraction] = useState<Extraction | null>(null);
  const [backendHealth, setBackendHealth] = useState<BackendHealthResponse | null>(null);
  const [tenderId, setTenderId] = useState<number | null>(null);
  const [analysisData, setAnalysisData] = useState<BackendAnalyzeResponse | null>(null);
  const [auditData, setAuditData] = useState<BackendAuditReport | null>(null);
  const [analyzingBackend, setAnalyzingBackend] = useState(false);

  // Check FastAPI backend health once on client mount
  useEffect(() => {
    const controller = new AbortController();
    fetchBackendHealth(controller.signal)
      .then((health) => setBackendHealth(health))
      .catch(() => setBackendHealth(null));
    return () => controller.abort();
  }, []);

  // Re-run backend analysis automatically when switching company profile after an HSMT has been uploaded
  useEffect(() => {
    if (tenderId === null) return;
    const controller = new AbortController();
    setAnalyzingBackend(true);
    analyzeTenderWithBackend({ tenderId, company, signal: controller.signal })
      .then((res) => {
        setAnalysisData(res);
        if (res.preflight_audit) {
          setAuditData(res.preflight_audit);
        }
      })
      .catch(() => {
        // Keep graceful fallback if backend becomes unreachable
      })
      .finally(() => {
        if (!controller.signal.aborted) {
          setAnalyzingBackend(false);
        }
      });
    return () => controller.abort();
  }, [company, tenderId]);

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
        setAnalysisData,
        auditData,
        setAuditData,
        analyzingBackend,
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
