import { createFileRoute, Link } from '@tanstack/react-router';
import { useEffect, useRef, useState } from 'react';
import {
  FileUp,
  UploadCloud,
  FileText,
  Check,
  LockKeyhole,
  LoaderCircle,
  ArrowRight,
  ScanText,
} from 'lucide-react';
import { toast } from 'sonner';
import { ApiError, analyzeTenderWithBackend, uploadHsmtDocument } from '@/lib/api';
import { metadata, criteria } from '@/lib/procurement';
import { useProcurement, type Extraction } from '@/components/vietbid/context';
import { PageHeading, ProfileCard, Badge } from '@/components/vietbid/shared';

export const Route = createFileRoute('/upload')({
  validateSearch: (s: Record<string, unknown>): { tab?: string } =>
    typeof s['tab'] === 'string' ? { tab: s['tab'] } : {},
  head: () => metadata('Tải & Trích xuất HSMT'),
  component: UploadView,
});

const stages = ['Đọc OCR tiếng Việt', 'Tách bảng biểu', 'Lưu pgvector', 'Chấm điểm VNPT LLM'];
const sampleName = 'Chương III - Tiêu chuẩn đánh giá HSDT.pdf';

function UploadView() {
  const { company, extraction, setExtraction, setTenderId, setAnalysisData, setAuditData } = useProcurement();
  const { tab } = Route.useSearch();
  const [file, setFile] = useState<File | null>(null);
  const [sample, setSample] = useState(true);
  const [dragging, setDragging] = useState(false);
  const [busy, setBusy] = useState(false);
  const [stage, setStage] = useState(-1);
  const [error, setError] = useState('');
  const input = useRef<HTMLInputElement>(null);
  const cancelled = useRef(false);
  const inFlight = useRef(false);
  const interval = useRef<ReturnType<typeof setInterval> | null>(null);

  useEffect(() => {
    cancelled.current = false;
    return () => {
      cancelled.current = true;
      if (interval.current) clearInterval(interval.current);
    };
  }, []);

  function selectFile(value: File | undefined) {
    if (!value) return;
    setError('');
    if (!/\.(pdf|docx)$/i.test(value.name)) {
      setError('Định dạng không hỗ trợ. Vui lòng chọn tài liệu PDF hoặc DOCX.');
      toast.error('Chỉ chấp nhận tài liệu E-HSMT định dạng .pdf hoặc .docx.');
      return;
    }
    if (value.size > 25 * 1024 * 1024) {
      setError('Tài liệu vượt quá giới hạn 25 MB. Vui lòng chọn tệp nhỏ hơn.');
      toast.error('Tài liệu vượt quá giới hạn 25 MB.');
      return;
    }
    setFile(value);
    setSample(false);
    setExtraction(null);
    setStage(-1);
  }

  async function extractWithBrowserFallback(): Promise<Extraction> {
    if (sample) {
      await new Promise((resolve) => setTimeout(resolve, 1200));
      return {
        name: sampleName,
        pages: 42,
        characters: 68420,
        text: criteria.map((c) => `${c.reference}\n${c.title}\n${c.requirement}`).join('\n\n'),
        sample: true,
        fromBackend: false,
      };
    }
    if (!file) {
      throw new Error('Vui lòng chọn tài liệu hoặc dùng bộ E-HSMT mẫu.');
    }
    const data = await file.arrayBuffer();
    let text = '';
    let pages: number | null = null;
    if (/\.pdf$/i.test(file.name)) {
      const pdfjs = await import('pdfjs-dist');
      const worker = await import('pdfjs-dist/build/pdf.worker.min.mjs?url');
      pdfjs.GlobalWorkerOptions.workerSrc = worker.default;
      const loadingTask = pdfjs.getDocument({ data });
      const pdf = await loadingTask.promise;
      pages = pdf.numPages;
      try {
        for (let i = 1; i <= pdf.numPages; i++) {
          if (cancelled.current) break;
          const p = await pdf.getPage(i);
          const content = await p.getTextContent();
          text += content.items.map((item) => ('str' in item ? item.str : '')).join(' ') + '\n\n';
        }
      } finally {
        await loadingTask.destroy();
      }
    } else if (/\.docx$/i.test(file.name)) {
      const mammoth = await import('mammoth');
      text = (await mammoth.extractRawText({ arrayBuffer: data })).value;
    } else {
      text = new TextDecoder('utf-8').decode(data);
      pages = 1;
    }
    if (!text.trim()) {
      throw new Error(
        'Tài liệu không có lớp văn bản. Hãy khởi chạy FastAPI Backend hoặc dùng bộ mẫu để xem quy trình demo.'
      );
    }
    return {
      name: file.name,
      pages,
      characters: text.length,
      text,
      sample: false,
      fromBackend: false,
    };
  }

  async function extract() {
    if (busy || inFlight.current) return;
    if (!sample && !file) {
      setError('Vui lòng chọn tài liệu hoặc dùng bộ E-HSMT mẫu.');
      return;
    }
    inFlight.current = true;
    setBusy(true);
    setError('');
    setStage(0);
    interval.current = setInterval(() => setStage((s) => Math.min(s + 1, 3)), 420);

    try {
      let result: Extraction;
      try {
        // Primary path: Real FastAPI pdfplumber + PostgreSQL/pgvector + Redis + VNPT AI pipeline
        const uploaded = await uploadHsmtDocument({
          file: sample ? null : file,
          useSample: sample,
        });
        const analyzed = await analyzeTenderWithBackend({
          tenderId: uploaded.tender.tender_id,
          company,
        });

        if (!cancelled.current) {
          setTenderId(uploaded.tender.tender_id);
          setAnalysisData(analyzed);
          if (analyzed.preflight_audit) {
            setAuditData(analyzed.preflight_audit);
          }
        }

        result = {
          name: uploaded.tender.filename,
          pages: uploaded.page_count,
          characters: uploaded.character_count,
          text: uploaded.preview_snippet || 'Đã trích xuất nội dung HSMT thành công.',
          sample,
          tenderId: uploaded.tender.tender_id,
          chunks: uploaded.tender.chunk_count,
          tables: uploaded.tender.table_count,
          jobStatus: uploaded.tender.job_status || 'COMPLETED',
          packageCode: uploaded.tender.package_code,
          packageName: uploaded.tender.package_name,
          fromBackend: true,
        };
      } catch (apiErr) {
        // Surface real backend 4xx/5xx validation errors (e.g. spoofed PDF 400 or >25MB 413) directly
        if (apiErr instanceof ApiError && !apiErr.isNetworkOrTimeout) {
          throw apiErr;
        }
        toast.warning('Máy chủ Backend tạm không phản hồi — chuyển sang chế độ trích xuất cục bộ.');
        result = await extractWithBrowserFallback();
      }

      if (!cancelled.current) {
        setExtraction(result);
        setStage(4);
        toast.success(
          result.fromBackend
            ? `Đã trích xuất (${result.pages ?? 1} trang) & phân tích qua FastAPI + pgvector!`
            : result.sample
              ? 'Đã hoàn tất trích xuất bộ E-HSMT mẫu!'
              : 'Đã trích xuất văn bản tại trình duyệt!'
        );
      }
    } catch (e) {
      if (!cancelled.current) {
        const msg =
          e instanceof Error
            ? e.message
            : 'Không thể đọc tài liệu. Tệp có thể bị hỏng hoặc được bảo vệ bằng mật khẩu.';
        setError(msg);
        toast.error(msg);
        setStage(-1);
      }
    } finally {
      if (interval.current) clearInterval(interval.current);
      inFlight.current = false;
      if (!cancelled.current) setBusy(false);
    }
  }

  return (
    <>
      <PageHeading
        eyebrow="BƯỚC 01 · DOCUMENT INTELLIGENCE"
        title="Tải & Trích xuất HSMT"
        description="Số hóa tài liệu mời thầu bằng pdfplumber, phân đoạn vào PostgreSQL pgvector và chấm điểm với VNPT AI."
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
            <strong>{file ? 'Tài liệu đã sẵn sàng' : 'Kéo thả tài liệu E-HSMT tại đây'}</strong>
            <p>
              {file ? (
                <span className="file-name">{file.name}</span>
              ) : (
                <>
                  hoặc <span className="text-primary">chọn tệp từ máy tính</span>
                </>
              )}
            </p>
            <p>Hỗ trợ PDF, DOCX · Tối đa 25 MB</p>
          </button>
          <button
            className={`sample-button ${sample ? 'selected' : ''}`}
            disabled={busy}
            onClick={() => {
              setSample(true);
              setFile(null);
              setError('');
              setStage(-1);
              setExtraction(null);
              if (input.current) input.current.value = '';
            }}
          >
            <FileText size={21} />
            <span>
              Dùng bộ E-HSMT mẫu
              <small>{sampleName}</small>
            </span>
            {sample && <Check size={16} />}
          </button>
          <button className="primary-button full-width" disabled={busy || (!sample && !file)} onClick={extract}>
            {busy ? <LoaderCircle size={16} className="spin" /> : <ScanText size={16} />}
            {busy ? 'Đang trích xuất & phân tích AI...' : 'Trích xuất PDF & Phân tích AI'}
          </button>
          <div className="privacy-note">
            <LockKeyhole size={12} />
            Xử lý nội địa qua VNPT Sovereign AI / Local Docker · Không gửi dữ liệu ra ngoài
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
          <p className="small-note">
            Tệp tải lên được trích xuất văn bản & bảng biểu trực tiếp bằng pdfplumber trên FastAPI, lưu vector 1536d vào PostgreSQL và đồng bộ trạng thái qua Redis.
          </p>
        </section>
        <ProfileCard />
      </div>

      {extraction && (
        <>
          <div className="metric-grid">
            {[
              ['Số trang', extraction.pages ?? '—'],
              ['Số ký tự', extraction.characters.toLocaleString('en-US')],
              [
                extraction.fromBackend ? 'Phân đoạn pgvector' : 'Điều khoản trích xuất',
                extraction.fromBackend
                  ? `${extraction.chunks ?? 8} chunks (${extraction.tables ?? 0} bảng)`
                  : extraction.sample
                    ? 28
                    : 'Văn bản thô',
              ],
              [
                'Trạng thái Redis',
                extraction.fromBackend
                  ? extraction.jobStatus ?? 'COMPLETED'
                  : extraction.sample
                    ? 'COMPLETED'
                    : 'LOCAL ONLY',
              ],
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
              <h2>Kết quả trích xuất{extraction.tenderId ? ` · Tender #${extraction.tenderId}` : ''}</h2>
              <Badge tone={extraction.fromBackend ? 'green' : 'blue'}>
                {extraction.fromBackend
                  ? 'pdfplumber + PostgreSQL/Redis'
                  : extraction.sample
                    ? 'Bộ E-HSMT mẫu'
                    : 'Tài liệu của bạn'}
              </Badge>
            </div>
            <div className="tab-bar">
              <Link to="/upload" search={{ tab: 'raw' }} className={tab !== 'clauses' ? 'active' : ''}>
                Văn bản trích xuất (Preview)
              </Link>
              <Link to="/upload" search={{ tab: 'clauses' }} className={tab === 'clauses' ? 'active' : ''}>
                Điều khoản & Tiêu chuẩn
              </Link>
            </div>
            {tab !== 'clauses' ? (
              <div className="raw-text">{extraction.text}</div>
            ) : (
              criteria
                .filter((_, i) => [1, 3, 4, 6].includes(i))
                .map((c) => (
                  <article className="clause-card" key={c.title}>
                    <div>
                      <Badge tone="blue">{c.title}</Badge>
                      <small className="text-muted-foreground">{c.reference}</small>
                    </div>
                    <p>{c.requirement}</p>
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
