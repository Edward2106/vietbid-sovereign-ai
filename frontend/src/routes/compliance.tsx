import { createFileRoute, Link } from '@tanstack/react-router';
import { useMemo, useRef, useState } from 'react';
import { Download, Search, LoaderCircle, Table2 } from 'lucide-react';
import { toast } from 'sonner';
import { ApiError, downloadBackendComplianceDocx } from '@/lib/api';
import { metadata, getCounts, filterCriteria, companies, criteria as defaultCriteria } from '@/lib/procurement';
import { exportCompliance } from '@/lib/report';
import { useProcurement } from '@/components/vietbid/context';
import { PageHeading, StatusBadge } from '@/components/vietbid/shared';

export const Route = createFileRoute('/compliance')({
  validateSearch: (s: Record<string, unknown>): { status?: string; q?: string } => ({
    ...(typeof s['status'] === 'string' ? { status: s['status'] } : {}),
    ...(typeof s['q'] === 'string' ? { q: s['q'] } : {}),
  }),
  head: () => metadata('Ma trận Tuân thủ'),
  component: Compliance,
});

function normalizeVi(text: string): string {
  return text
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'd')
    .toLowerCase();
}

function Compliance() {
  const { company, tenderId, analysisData } = useProcurement();
  const { status, q } = Route.useSearch();
  const navigate = Route.useNavigate();
  const [busy, setBusy] = useState(false);
  const downloadInFlight = useRef(false);

  const liveMatrix = analysisData?.compliance_matrix ?? null;

  const mappedLiveRows = useMemo(() => {
    if (!liveMatrix || liveMatrix.length === 0) return null;
    return liveMatrix.map((row, idx) => ({
      index: idx + 1,
      title: defaultCriteria[idx]?.title ?? `Tiêu chí đánh giá #${idx + 1}`,
      requirement: row.requirement,
      reference: row.clause_ref || defaultCriteria[idx]?.reference || `Mục ${idx + 1}`,
      capability: row.company_evidence,
      status: row.status,
      action: row.gap_note,
    }));
  }, [liveMatrix]);

  const counts = useMemo(() => {
    if (!mappedLiveRows) return getCounts(company);
    return {
      total: mappedLiveRows.length,
      passed: mappedLiveRows.filter((r) => r.status === 'Đạt').length,
      supplement: mappedLiveRows.filter((r) => r.status === 'Cần bổ sung').length,
      failed: mappedLiveRows.filter((r) => r.status === 'Không đạt').length,
    };
  }, [mappedLiveRows, company]);

  const rows = useMemo(() => {
    if (!mappedLiveRows) {
      return filterCriteria(company, status ?? '', q ?? '');
    }
    const qNorm = normalizeVi(q ?? '');
    return mappedLiveRows.filter(
      (r) =>
        (!status || status === 'Tất cả' || r.status === status) &&
        normalizeVi(`${r.title} ${r.requirement} ${r.capability} ${r.reference}`).includes(qNorm)
    );
  }, [mappedLiveRows, company, status, q]);

  async function download() {
    if (busy || downloadInFlight.current) return;
    downloadInFlight.current = true;
    setBusy(true);
    try {
      try {
        const downloadedName = await downloadBackendComplianceDocx({
          tenderId: analysisData?.tender.tender_id ?? tenderId ?? 1,
          company,
        });
        toast.success(`Đã tải xuống báo cáo Word từ Backend (${downloadedName})!`);
      } catch (apiErr) {
        if (apiErr instanceof ApiError && !apiErr.isNetworkOrTimeout) {
          toast.error(apiErr.message);
          return;
        }
        // Offline standalone fallback when backend is unreachable
        await exportCompliance(company);
        toast.warning('Máy chủ Backend tạm gián đoạn — đã tạo tệp .docx dự phòng ngay trên trình duyệt.');
      }
    } catch {
      toast.error('Không thể xuất báo cáo Ma trận Tuân thủ. Vui lòng thử lại.');
    } finally {
      downloadInFlight.current = false;
      setBusy(false);
    }
  }

  return (
    <>
      <PageHeading
        eyebrow="BƯỚC 03 · COMPLIANCE INTELLIGENCE"
        title="Ma trận Tuân thủ"
        description={`Đối chiếu từng yêu cầu E-HSMT với năng lực của ${companies[company].short}.`}
      >
        <button className="primary-button" disabled={busy} onClick={download}>
          {busy ? <LoaderCircle size={15} className="spin" /> : <Download size={15} />}
          Tải xuống Ma trận Tuân thủ (.docx)
        </button>
      </PageHeading>

      <div className="metric-grid">
        {(
          [
            ['Tổng tiêu chí', counts.total],
            ['Đạt', counts.passed],
            ['Cần bổ sung', counts.supplement],
            ['Không đạt', counts.failed],
          ] as const
        ).map(([label, count], i) => (
          <section className="panel metric-card" key={label}>
            <small>{label}</small>
            <strong
              style={{
                color:
                  i === 1
                    ? 'var(--success)'
                    : i === 2
                      ? 'var(--warning)'
                      : i === 3
                        ? 'var(--danger)'
                        : 'var(--foreground)',
              }}
            >
              {count}
            </strong>
          </section>
        ))}
      </div>

      <section className="panel">
        <div className="toolbar">
          <div className="filter-pills" aria-label="Lọc theo trạng thái">
            {['Tất cả', 'Đạt', 'Cần bổ sung', 'Không đạt'].map((s) => (
              <Link
                key={s}
                to="/compliance"
                search={{ ...(q ? { q } : {}), ...(s === 'Tất cả' ? {} : { status: s }) }}
                className={`filter-pill ${(status ?? 'Tất cả') === s ? 'active' : ''}`}
              >
                {s}
              </Link>
            ))}
          </div>
          <label className="search-field">
            <Search size={14} />
            <input
              aria-label="Tìm kiếm tiêu chí"
              placeholder="Tìm kiếm tiêu chí, năng lực..."
              value={q ?? ''}
              onChange={(e) => {
                void navigate({
                  to: '.',
                  search: {
                    ...(status ? { status } : {}),
                    ...(e.target.value ? { q: e.target.value } : {}),
                  },
                  replace: true,
                });
              }}
            />
          </label>
        </div>

        <div className="table-container">
          <table className="compliance-table">
            <thead>
              <tr>
                {['STT', 'YÊU CẦU E-HSMT', 'NĂNG LỰC DOANH NGHIỆP', 'TRẠNG THÁI', 'GHI CHÚ / HÀNH ĐỘNG'].map(
                  (t) => (
                    <th key={t} scope="col">
                      {t}
                    </th>
                  )
                )}
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.index}>
                  <td>{String(r.index).padStart(2, '0')}</td>
                  <td>
                    <strong>{r.title}</strong>
                    <small>
                      {r.requirement}
                      <br />
                      {r.reference}
                    </small>
                  </td>
                  <td>{r.capability}</td>
                  <td>
                    <StatusBadge status={r.status} />
                  </td>
                  <td>{r.action}</td>
                </tr>
              ))}
              {rows.length === 0 && (
                <tr>
                  <td colSpan={5} className="empty-state">
                    <Table2 size={24} className="mx-auto mb-3" />
                    Không tìm thấy tiêu chí phù hợp.
                    <br />
                    <Link to="/compliance" search={{}} className="text-link mt-3">
                      Xóa bộ lọc
                    </Link>
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
        <div className="table-footer">
          <span>
            Hiển thị {rows.length} / {counts.total} tiêu chí
          </span>
          <span>
            {mappedLiveRows
              ? `Đánh giá trực tiếp qua FastAPI · Tender #${analysisData?.tender.tender_id}`
              : 'Đánh giá theo dữ liệu mẫu'}
          </span>
        </div>
      </section>
      <p className="small-note">
        Nút tải xuống kết xuất tệp .docx định dạng chuẩn bằng python-docx trực tiếp từ FastAPI (`/api/matrix/export/{tenderId ?? 1}`).
      </p>
    </>
  );
}
