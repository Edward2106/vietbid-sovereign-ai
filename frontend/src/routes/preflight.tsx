import { createFileRoute, Link } from '@tanstack/react-router';
import { ShieldCheck, ShieldX, Scale, ArrowRight, ClipboardCheck, LoaderCircle } from 'lucide-react';
import { metadata, companies, rules as defaultRules } from '@/lib/procurement';
import { useProcurement } from '@/components/vietbid/context';
import { Badge, EmptyTenderState, PageHeading } from '@/components/vietbid/shared';

export const Route = createFileRoute('/preflight')({
  head: () => metadata('Kiểm toán Pre-flight'),
  component: Preflight,
});

function Preflight() {
  const { company, tenderId, auditData, auditingBackend } = useProcurement();

  if (tenderId === null && !auditData && !auditingBackend) {
    return (
      <>
        <PageHeading
          eyebrow="BƯỚC 04 · LEGAL PREFLIGHT"
          title="Kiểm toán Pre-flight"
          description={`Rà soát ${companies[company].short} trước khi hoàn thiện và ký số hồ sơ dự thầu.`}
        />
        <EmptyTenderState />
      </>
    );
  }

  if (!auditData && auditingBackend) {
    return (
      <>
        <PageHeading
          eyebrow="BƯỚC 04 · LEGAL PREFLIGHT"
          title="Kiểm toán Pre-flight"
          description={`Đang rà soát 6 quy tắc pháp lý cho hồ sơ ${companies[company].short}...`}
        />
        <section className="panel mx-auto my-6 max-w-xl bg-white p-10 text-center">
          <LoaderCircle size={28} className="spin mx-auto text-[#0052CC]" />
          <p className="mt-3 text-sm font-medium text-slate-600">
            Đang chạy kiểm toán Pre-flight qua FastAPI (`POST /api/audit`)...
          </p>
        </section>
      </>
    );
  }

  const report = auditData!;
  const valid = report.passed;
  const blockers = report.critical_errors;

  const checks = report.checklist.map((item, idx) => ({
    code: item.rule_code,
    title: item.title,
    detail: item.detail,
    reference: defaultRules[idx]?.reference ?? 'Luật Đấu thầu 2023 · E-HSMT',
    passed: item.status !== 'FAIL',
    blocker: item.status === 'FAIL' ? item.detail : '',
  }));

  const passedCount = checks.filter((c) => c.passed).length;

  return (
    <>
      <PageHeading
        eyebrow="BƯỚC 04 · LEGAL PREFLIGHT"
        title="Kiểm toán Pre-flight"
        description={`Rà soát ${companies[company].short} cho Tender #${tenderId} trước khi ký số hồ sơ dự thầu.`}
      >
        <Badge tone="blue">
          <ClipboardCheck size={12} />
          {checks.length} quy tắc pháp lý{report.audit_log_id ? ` · Audit #${report.audit_log_id}` : ''}
        </Badge>
      </PageHeading>

      {auditingBackend && (
        <div className="demo-disclaimer flex items-center gap-2 text-[#0052CC]">
          <LoaderCircle size={14} className="spin" />
          <span>Đang cập nhật kiểm toán Pre-flight cho hồ sơ {companies[company].short}...</span>
        </div>
      )}

      <section className={`verdict ${valid ? '' : 'failed'}`} role="status">
        <div className="verdict-top">
          {valid ? <ShieldCheck size={35} /> : <ShieldX size={35} />}
          <div>
            <h2>
              {valid
                ? 'ĐẠT (PASSED) — HỒ SƠ HỢP LỆ, ĐỦ ĐIỀU KIỆN KÝ SỐ NỘP THẦU E-GP'
                : `CHẶN NỘP (FAILED) — PHÁT HIỆN ${blockers.length} LỖI LOẠI TRỰC TIẾP`}
            </h2>
            <p>
              {valid
                ? 'Hồ sơ vượt qua tất cả quy tắc kiểm toán Pre-flight. Không phát hiện lỗi loại trực tiếp.'
                : 'Khắc phục đầy đủ các lỗi dưới đây trước khi tiếp tục ký số nộp hồ sơ trên e-GP.'}
            </p>
            {!valid && (
              <ul>
                {blockers.map((b) => (
                  <li key={b}>{b}</li>
                ))}
              </ul>
            )}
            <div className="verdict-metrics">
              <strong>{blockers.length} lỗi loại trực tiếp</strong>
              <strong>
                {passedCount}/{checks.length} quy tắc đạt chuẩn
              </strong>
              <span>Hồ sơ: {companies[company].short} · Đã đối soát qua FastAPI (/api/audit)</span>
            </div>
          </div>
        </div>
      </section>

      <div className="section-heading">
        <h2>Danh sách kiểm tra pháp lý</h2>
        <span>
          <Scale size={14} />
          Luật Đấu thầu 2023
        </span>
      </div>

      <div className="rule-grid">
        {checks.map((r) => (
          <article className="panel rule-card" key={r.code}>
            <div className="rule-card-top">
              <span className="rule-code">{r.code}</span>
              <Badge tone={r.passed ? 'green' : 'red'}>{r.passed ? 'ĐẠT' : 'VI PHẠM'}</Badge>
            </div>
            <h3>{r.title}</h3>
            <p>{r.detail}</p>
            {!r.passed && r.blocker && <div className="inline-error">{r.blocker}</div>}
            <div className="rule-reference">
              <Scale size={12} />
              {r.reference}
            </div>
          </article>
        ))}
      </div>

      <section className="panel audit-bottom">
        <p>
          <strong>
            Bản ghi kiểm toán đã được lưu vào PostgreSQL (audit_logs #{report.audit_log_id ?? 1})
          </strong>
          <br />
          Các tham chiếu pháp lý là định hướng kiểm tra tự động trước giờ đóng thầu, không thay thế tư vấn pháp lý chuyên sâu.
        </p>
        <Link to="/compliance" className="secondary-button">
          {valid ? 'Xem & xuất hồ sơ đối chiếu' : 'Xem các tiêu chí cần khắc phục'}
          <ArrowRight size={14} />
        </Link>
      </section>
    </>
  );
}
