import { createFileRoute, Link } from '@tanstack/react-router';
import { useEffect, useRef, useState } from 'react';
import {
  FileUp,
  UploadCloud,
  Check,
  LockKeyhole,
  LoaderCircle,
  ArrowRight,
  ScanText,
} from 'lucide-react';
import { toast } from 'sonner';
import {
  ApiError,
  analyzeTenderWithBackend,
  runPreflightAuditApi,
  uploadHsmtDocument,
} from '@/lib/api';
import { metadata } from '@/lib/procurement';
import { useProcurement, type Extraction } from '@/components/vietbid/context';
import { PageHeading, ProfileCard, Badge } from '@/components/vietbid/shared';

export const Route = createFileRoute('/upload')({
  validateSearch: (s: Record<string, unknown>): { tab?: string } =>
    typeof s['tab'] === 'string' ? { tab: s['tab'] } : {},
  head: () => metadata('Tải & Trích xuất HSMT'),
  component: UploadView,
});

const stages = ['Tải & kiểm tra chữ ký tệp', 'Trích xuất pdfplumber', 'Lưu pgvector & Redis', 'Chấm điểm & Kiểm toán AI'];

function UploadView() {
  const {
    company,
    extraction,
    setExtraction,
    analysisData,
    setTenderId,
    setAnalysisData,
    setAuditData,
  } = useProcurement();
  const { tab } = Route.useSearch();
  const [file, setFile] = useState<File | null>(null);
  const [dragging, setDragging] = useState(false);
  const [busy, setBusy] = useState(false);
  const [stage, setStage] = useState(-1);
  const [error, setError] = useState('');
  const input = useRef<HTMLInputElement>(null);
  const cancelled = useRef(false);
  const inFlight = useRef(false);

  useEffect(() => {
    cancelled.current = false;
    return () => {
      cancelled.current = true;
    };
  }, []);

  function selectFile(value: File | undefined) {
    if (!value) return;
    setError('');
    if (!/\.(pdf|docx)$/i.test(value.name)) {
      const msg = 'Định dạng không hỗ trợ. Vui lòng chọn tài liệu PDF hoặc DOCX.';
      setError(msg);
      toast.error(msg);
      return;
    }
    if (value.size > 25 * 1024 * 1024) {
      const msg = 'Tài liệu vượt quá giới hạn 25 MB. Vui lòng chọn tệp nhỏ hơn.';
      setError(msg);
      toast.error(msg);
      return;
    }
    setFile(value);
    setStage(-1);
  }

  async function extract() {
    if (busy || inFlight.current) return;
    if (!file) {
      const msg = 'Vui lòng chọn tệp E-HSMT (.pdf hoặc .docx) từ máy tính để bắt đầu phân tích.';
      setError(msg);
      toast.error(msg);
      return;
    }

    inFlight.current = true;
    setBusy(true);
    setError('');
    setStage(0);

    try {
      // 1. Upload & parse real PDF/DOCX on FastAPI (pdfplumber + PostgreSQL pgvector + Redis)
      const uploaded = await uploadHsmtDocument({ file, useSample: false });
      if (cancelled.current) return;
      setStage(2);

      // 2. Run real Go/No-Go + Compliance Matrix + Pre-flight Audit against active contractor profile
      const [analyzed, audited] = await Promise.all([
        analyzeTenderWithBackend({ tenderId: uploaded.tender.tender_id, company }),
        runPreflightAuditApi({ tenderId: uploaded.tender.tender_id, company }),
      ]);
      if (cancelled.current) return;
      setStage(3);

      const nextExtraction: Extraction = {
        name: uploaded.tender.filename,
        pages: uploaded.page_count,
        characters: uploaded.character_count,
        text: uploaded.preview_snippet || 'Đã trích xuất nội dung E-HSMT thành công.',
        tenderId: uploaded.tender.tender_id,
        chunks: uploaded.tender.chunk_count,
        tables: uploaded.tender.table_count,
        jobStatus: uploaded.tender.job_status || 'COMPLETED',
        packageCode: uploaded.tender.package_code,
        packageName: uploaded.tender.package_name,
        detectedDomain: uploaded.tender.detected_domain,
      };

      setTenderId(uploaded.tender.tender_id);
      setExtraction(nextExtraction);
      setAnalysisData(analyzed);
      setAuditData(audited);
      setStage(4);

      toast.success(
        `Đã trích xuất (${uploaded.page_count} trang, ${uploaded.character_count.toLocaleString('en-US')} ký tự) & phân tích thành công qua FastAPI!`
      );
    } catch (e) {
      if (!cancelled.current) {
        const msg =
          e instanceof ApiError
            ? e.message
            : e instanceof Error
              ? e.message
              : 'Không thể xử lý tài liệu E-HSMT qua FastAPI Backend.';
        setError(msg);
        toast.error(msg);
        setStage(-1);
      }
    } finally {
      inFlight.current = false;
      if (!cancelled.current) setBusy(false);
    }
  }

  return (
    <>
      <PageHeading
        eyebrow="BƯỚC 01 · DOCUMENT INTELLIGENCE"
        title="Tải & Trích xuất HSMT"
        description="Tải lên tệp PDF/DOCX thực tế để trích xuất bằng pdfplumber, lưu vector 1536d vào PostgreSQL và phân tích trực tiếp qua FastAPI."
      />
      <div className="two-column">
        <section className="panel upload-panel">
          <div className="panel-title">
            <FileUp size={18} />
            <h2>Tài liệu E-HSMT</h2>
            <Badge tone="neutral">PDF / DOCX</Badge>
          </div>
          <input
            ref={input}
            type="file"
            accept=".pdf,.docx"
            className="sr-only"
            aria-label="Chọn tài liệu E-HSMT"
            disabled={busy}
            onChange={(e) => selectFile(e.target.files?.[0])}
          />
          <button
            type="button"
            className={`drop-zone full-width ${dragging ? 'dragging' : ''}`}
            disabled={busy}
            onClick={() => input.current?.click()}
            onDragOver={(e) => {
              e.preventDefault();
              setDragging(true);
            }}
            onDragLeave={() => setDragging(false)}
            onDrop={(e) => {
              e.preventDefault();
              setDragging(false);
              if (!busy) selectFile(e.dataTransfer.files[0]);
            }}
          >
            <UploadCloud size={36} strokeWidth={1.4} />
            <strong>{file ? 'Tài liệu đã sẵn sàng phân tích' : 'Kéo thả tài liệu E-HSMT tại đây'}</strong>
            <p>
              {file ? (
                <span className="file-name">{file.name}</span>
              ) : (
                <>
                  hoặc <span className="text-primary">chọn tệp từ máy tính</span>
                </>
              )}
            </p>
            <p>Hỗ trợ PDF, DOCX · Tối đa 25 MB · Xác thực chữ ký tệp (%PDF / DOCX)</p>
          </button>

          <button
            type="button"
            className="primary-button full-width mt-4"
            disabled={busy || !file}
            onClick={extract}
          >
            {busy ? <LoaderCircle size={16} className="spin" /> : <ScanText size={16} />}
            {busy ? 'Đang trích xuất & phân tích qua FastAPI...' : 'Trích xuất PDF & Phân tích AI'}
          </button>

          <div className="privacy-note">
            <LockKeyhole size={12} />
            Xử lý khép kín trên VNPT Sovereign AI / Local Docker · Không gửi dữ liệu ra ngoài
          </div>

          {error && (
            <div role="alert" className="inline-error">
              {error}
            </div>
          )}

          {stage >= 0 && (
            <div className="progress-list" aria-label="Tiến trình trích xuất">
              {stages.map((label, i) => (
                <div
                  key={label}
                  className={`progress-step ${stage > i ? 'done' : stage === i ? 'current' : ''}`}
                >
                  <div className="progress-circle">
                    {stage > i ? (
                      <Check size={13} />
                    ) : stage === i ? (
                      <LoaderCircle size={13} className="spin" />
                    ) : (
                      i + 1
                    )}
                  </div>
                  {label}
                </div>
              ))}
            </div>
          )}
        </section>
        <ProfileCard />
      </div>

      {extraction && (
        <>
          <div className="metric-grid">
            {[
              ['Số trang', extraction.pages ?? '—'],
              ['Số ký tự', extraction.characters.toLocaleString('en-US')],
              ['Phân đoạn pgvector', `${extraction.chunks} chunks (${extraction.tables} bảng)`],
              ['Trạng thái Redis', extraction.jobStatus],
            ].map(([k, v]) => (
              <div className="panel metric-card" key={String(k)}>
                <small>{k}</small>
                <strong className={k === 'Trạng thái Redis' ? 'green' : ''}>{v}</strong>
              </div>
            ))}
          </div>

          <section className="panel preview-panel">
            <div className="panel-title">
              <ScanText size={18} />
              <h2>Kết quả trích xuất · Tender #{extraction.tenderId}</h2>
              <Badge tone="green">pdfplumber + PostgreSQL/Redis</Badge>
            </div>
            <div className="tab-bar">
              <Link to="/upload" search={{ tab: 'raw' }} className={tab !== 'clauses' ? 'active' : ''}>
                Văn bản trích xuất (Preview)
              </Link>
              <Link to="/upload" search={{ tab: 'clauses' }} className={tab === 'clauses' ? 'active' : ''}>
                Tiêu chí đánh giá đã bóc tách ({analysisData?.compliance_matrix.length ?? 0})
              </Link>
            </div>
            {tab !== 'clauses' ? (
              <div className="raw-text">{extraction.text}</div>
            ) : (
              (analysisData?.compliance_matrix ?? []).map((row, idx) => (
                <article className="clause-card" key={`${row.clause_ref}-${idx}`}>
                  <div>
                    <Badge tone="blue">{row.clause_ref || `Tiêu chí #${idx + 1}`}</Badge>
                    <small className="text-muted-foreground">{row.status}</small>
                  </div>
                  <p>{row.requirement}</p>
                </article>
              ))
            )}
            <div className="mt-6 flex justify-end">
              <Link to="/analysis" className="primary-button">
                Tiếp tục phân tích Go / No-Go
                <ArrowRight size={15} />
              </Link>
            </div>
          </section>
        </>
      )}
    </>
  );
}
