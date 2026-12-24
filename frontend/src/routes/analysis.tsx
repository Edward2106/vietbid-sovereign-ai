import { createFileRoute, Link } from '@tanstack/react-router';
import { Sparkles, ArrowRight, ChartNoAxesCombined, TriangleAlert, LoaderCircle } from 'lucide-react';
import { metadata, companies } from '@/lib/procurement';
import { useProcurement } from '@/components/vietbid/context';
import { Badge, EmptyTenderState, PageHeading } from '@/components/vietbid/shared';

export const Route = createFileRoute('/analysis')({
  head: () => metadata('Phân tích Go / No-Go'),
  component: Analysis,
});

const defaultPillarMax = [25, 20, 20, 20, 15];

function Analysis() {
  const { company, analysisData, auditData, analyzingBackend } = useProcurement();
  const c = companies[company];

  if (!analysisData && !analyzingBackend) {
    return (
      <>
        <PageHeading
          eyebrow="BƯỚC 02 · DECISION INTELLIGENCE"
          title="Phân tích Go / No-Go"
          description={`Đánh giá mức độ phù hợp của ${c.short} với yêu cầu gói thầu trực tiếp qua FastAPI.`}
        />
        <EmptyTenderState />
      </>
    );
  }

  if (!analysisData && analyzingBackend) {
    return (
      <>
        <PageHeading
          eyebrow="BƯỚC 02 · DECISION INTELLIGENCE"
          title="Phân tích Go / No-Go"
          description={`Đang đồng bộ điểm Go / No-Go cho hồ sơ ${c.short}...`}
        />
        <section className="panel mx-auto my-6 max-w-xl bg-white p-10 text-center">
          <LoaderCircle size={28} className="spin mx-auto text-[#0052CC]" />
          <p className="mt-3 text-sm font-medium text-slate-600">
            Đang tính toán điểm Go / No-Go và rủi ro từ FastAPI Backend...
          </p>
        </section>
      </>
    );
  }

  const live = analysisData!;
  const liveGoNoGo = live.go_nogo;
  const displayScore = liveGoNoGo.score;
  const displayDecision = liveGoNoGo.decision;
  const isPositiveDecision = liveGoNoGo.decision === 'NÊN THAM GIA';
  const decisionTone: 'green' | 'amber' | 'red' =
    liveGoNoGo.decision === 'NÊN THAM GIA'
      ? 'green'
      : liveGoNoGo.decision === 'CÂN NHẮC'
        ? 'amber'
        : 'red';

  const pillarEntries = Object.entries(liveGoNoGo.category_scores);
  const blockerCount = auditData
    ? auditData.critical_errors.length
    : (live.preflight_audit?.critical_errors.length ?? 0);

  const riskItems = liveGoNoGo.risk_alerts.map((a) => ({
    title: a.category,
    reference: a.clause_ref,
    description: a.message,
    action: a.recommendation,
    tone: (a.severity === 'CRITICAL' || a.severity === 'HIGH'
      ? 'red'
      : a.severity === 'MEDIUM'
        ? 'amber'
        : 'blue') as 'blue' | 'amber' | 'red',
  }));

  return (
    <>
      <PageHeading
        eyebrow="BƯỚC 02 · DECISION INTELLIGENCE"
        title="Phân tích Go / No-Go"
        description={`Đánh giá mức độ phù hợp của ${c.short} cho gói thầu ${live.tender.package_code}.`}
      >
        <Link to="/compliance" className="primary-button">
          Xem ma trận tuân thủ
          <ArrowRight size={15} />
        </Link>
      </PageHeading>

      <div className="demo-disclaimer flex items-center justify-between gap-3">
        <span>
          Kết quả phân tích trực tiếp từ FastAPI Backend cho tệp <strong>{live.tender.filename}</strong> (
          {live.tender.page_count} trang · {live.tender.character_count.toLocaleString('en-US')} ký tự ·{' '}
          {live.tender.detected_domain}).
        </span>
        {analyzingBackend && (
          <span className="inline-flex items-center gap-1.5 font-semibold text-[#0052CC]">
            <LoaderCircle size={14} className="spin" />
            Đang cập nhật hồ sơ {c.short}...
          </span>
        )}
      </div>

      <div className="analysis-columns">
        <section className="panel score-panel">
          <div className="panel-title">
            <ChartNoAxesCombined size={18} />
            <h2>Điểm phù hợp tổng thể</h2>
            <Badge tone="neutral">GO / NO-GO</Badge>
          </div>
          <div className="gauge" role="img" aria-label={`Điểm phù hợp ${displayScore}/100`}>
            <svg viewBox="0 0 200 200">
              <circle className="gauge-track" cx="100" cy="100" r="83" />
              <circle
                className={`gauge-value ${isPositiveDecision ? '' : 'failed'}`}
                cx="100"
                cy="100"
                r="83"
                strokeDasharray={`${(displayScore / 100) * 521.5} 521.5`}
              />
            </svg>
            <div className="gauge-center">
              <strong>{displayScore}</strong>
              <small>/ 100 điểm</small>
            </div>
          </div>
          <Badge tone={decisionTone}>{displayDecision}</Badge>
          <p className="score-caption">
            {isPositiveDecision
              ? 'Năng lực đáp ứng tốt các tiêu chí đánh giá.'
              : 'Hồ sơ có lỗi loại trực tiếp hoặc thiếu hụt cần khắc phục.'}
            <br />
            {blockerCount} lỗi nghiêm trọng · Hồ sơ {c.short}
          </p>
        </section>

        <section className="panel executive-panel">
          <div className="panel-title">
            <Sparkles size={18} />
            <h2>Tóm tắt điều hành AI</h2>
            <Badge tone="green">VNPT Sovereign AI</Badge>
          </div>
          <div className="executive-summary">{liveGoNoGo.rationale}</div>
          {pillarEntries.map(([label, pts], i) => {
            const maxMatch = label.match(/\((\d+)đ\)/);
            const maxVal = maxMatch ? Number(maxMatch[1]) : (defaultPillarMax[i] ?? 20);
            const pct = Math.min(100, Math.max(0, (pts / Math.max(1, maxVal)) * 100));
            return (
              <div className="pillar" key={label}>
                <div className="pillar-header">
                  <span>{label}</span>
                  <strong>
                    {pts} / {maxVal}đ
                  </strong>
                </div>
                <div className="pillar-track">
                  <span style={{ width: `${pct}%` }} />
                </div>
              </div>
            );
          })}
        </section>
      </div>

      <div className="section-heading">
        <h2>Cảnh báo Rủi ro Đặc thù</h2>
        <span>
          <TriangleAlert size={13} />
          {riskItems.length} điểm cần lưu ý
        </span>
      </div>
      <div className="risk-grid">
        {riskItems.map((r) => (
          <article key={`${r.title}-${r.reference}`} className={`panel risk-card ${r.tone}`}>
            <div>
              <Badge tone={r.tone}>
                {r.tone === 'red' ? 'Lỗi nghiêm trọng' : r.tone === 'amber' ? 'Cần lưu ý' : 'Khuyến nghị'}
              </Badge>
              <span className="risk-reference">{r.reference}</span>
            </div>
            <h3>{r.title}</h3>
            <p>{r.description}</p>
            <p className="risk-action">
              <strong>Hành động: </strong>
              {r.action}
            </p>
          </article>
        ))}
      </div>
    </>
  );
}
