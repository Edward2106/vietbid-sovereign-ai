import { createFileRoute, Link } from '@tanstack/react-router';
import { Sparkles, ArrowRight, ChartNoAxesCombined, TriangleAlert } from 'lucide-react';
import { metadata, companies, getAudit } from '@/lib/procurement';
import { useProcurement } from '@/components/vietbid/context';
import { Badge, PageHeading } from '@/components/vietbid/shared';

export const Route = createFileRoute('/analysis')({
  head: () => metadata('Phân tích Go / No-Go'),
  component: Analysis,
});

const pillars = [
  'Pháp lý & Bảo lãnh',
  'Năng lực Tài chính',
  'Hợp đồng Tương tự',
  'Nhân sự Chủ chốt',
  'Tiêu chuẩn Kỹ thuật & ISO',
];
const maximum = [25, 20, 20, 20, 15];

function Analysis() {
  const { company, analysisData } = useProcurement();
  const c = companies[company];
  const valid = company === 'saoviet';
  const fallbackAudit = getAudit(company);

  // Live FastAPI results when a PDF/tender has been analyzed, with graceful fallback to built-in sample data
  const liveGoNoGo = analysisData?.go_nogo ?? null;
  const displayScore = liveGoNoGo ? liveGoNoGo.score : c.score;
  const displayDecision = liveGoNoGo
    ? liveGoNoGo.decision
    : valid
      ? 'NÊN THAM GIA'
      : 'KHÔNG NÊN / RỦI RO CAO';
  const isPositiveDecision = liveGoNoGo ? liveGoNoGo.decision === 'NÊN THAM GIA' : valid;
  const decisionTone: 'green' | 'amber' | 'red' = liveGoNoGo
    ? liveGoNoGo.decision === 'NÊN THAM GIA'
      ? 'green'
      : liveGoNoGo.decision === 'CÂN NHẮC'
        ? 'amber'
        : 'red'
    : valid
      ? 'green'
      : 'red';

  const livePillarValues = liveGoNoGo
    ? Object.values(liveGoNoGo.category_scores)
    : null;
  const displayPillars =
    livePillarValues && livePillarValues.length >= 5 ? livePillarValues.slice(0, 5) : c.pillars;

  const blockerCount = analysisData?.preflight_audit
    ? analysisData.preflight_audit.critical_errors.length
    : fallbackAudit.blockers.length;

  const fallbackRiskItems = [
    {
      title: valid ? 'Kiểm tra thời hạn bảo lãnh' : 'Bảo lãnh dự thầu đã hết hạn',
      reference: 'Chương II - Mục 18.1',
      description: valid
        ? 'Bảo lãnh Vietcombank đáp ứng giá trị 1,5 tỷ VNĐ và thời hạn 120 ngày. Cần theo dõi nếu gia hạn thời điểm đóng thầu.'
        : 'Thư bảo lãnh không còn hiệu lực; đây là lỗi có thể dẫn đến loại trực tiếp.',
      action: valid
        ? 'Xác nhận lại hiệu lực bảo lãnh trước khi nộp hồ sơ.'
        : 'Yêu cầu ngân hàng phát hành lại bảo lãnh dự thầu.',
      tone: (valid ? 'blue' : 'red') as 'blue' | 'amber' | 'red',
    },
    {
      title: valid ? 'Hoàn thiện minh chứng hợp đồng' : 'Thiếu biên bản nghiệm thu hợp đồng',
      reference: 'Chương III - Mục 2.2',
      description: valid
        ? '03 hợp đồng tương tự đáp ứng quy mô. Sắp xếp đủ hợp đồng và biên bản nghiệm thu theo từng tiêu chí.'
        : 'Hợp đồng số 02 chưa có đủ minh chứng hoàn thành để đối chiếu.',
      action: 'Đính kèm bản sao hợp đồng và biên bản nghiệm thu đầy đủ.',
      tone: 'amber' as const,
    },
    {
      title: valid ? 'Rà soát chứng chỉ nhân sự' : 'Thiếu chứng chỉ Kỹ sư trưởng',
      reference: 'Chương III - Mục 2.3',
      description: valid
        ? 'Nhân sự đáp ứng PMP và CISSP. Kiểm tra thời hạn chứng chỉ khi hoàn thiện hồ sơ.'
        : 'Kỹ sư trưởng chưa có chứng chỉ CISSP/CKS theo E-HSMT.',
      action: valid
        ? 'Đính kèm chứng chỉ còn hiệu lực và cam kết nhân sự.'
        : 'Bổ sung chứng chỉ hoặc thay thế nhân sự phù hợp.',
      tone: (valid ? 'blue' : 'red') as 'blue' | 'amber' | 'red',
    },
    {
      title: valid ? 'Đối chiếu thông tin pháp lý' : 'Sai lệch mã số thuế',
      reference: 'Chương II - Mục 5',
      description: valid
        ? 'Thông tin doanh nghiệp thống nhất trên các tài liệu. Không thay đổi dữ liệu khi ký số.'
        : 'MST giữa đơn dự thầu và đăng ký doanh nghiệp không thống nhất.',
      action: valid
        ? 'Thực hiện kiểm toán Pre-flight trước khi ký số.'
        : 'Sửa đơn dự thầu để khớp MST trên ĐKDN.',
      tone: (valid ? 'blue' : 'red') as 'blue' | 'amber' | 'red',
    },
  ];

  const riskItems =
    liveGoNoGo && liveGoNoGo.risk_alerts.length > 0
      ? liveGoNoGo.risk_alerts.map((a) => ({
          title: a.category,
          reference: a.clause_ref,
          description: a.message,
          action: a.recommendation,
          tone: (a.severity === 'CRITICAL' || a.severity === 'HIGH'
            ? 'red'
            : a.severity === 'MEDIUM'
              ? 'amber'
              : 'blue') as 'blue' | 'amber' | 'red',
        }))
      : fallbackRiskItems;

  return (
    <>
      <PageHeading
        eyebrow="BƯỚC 02 · DECISION INTELLIGENCE"
        title="Phân tích Go / No-Go"
        description={`Đánh giá mức độ phù hợp của ${c.short} với yêu cầu gói thầu${analysisData ? ` (${analysisData.tender.package_code})` : ''}.`}
      >
        <Link to="/compliance" className="primary-button">
          Xem ma trận tuân thủ
          <ArrowRight size={15} />
        </Link>
      </PageHeading>

      {analysisData ? (
        <div className="demo-disclaimer">
          Kết quả phân tích trực tiếp từ FastAPI Backend cho tệp <strong>{analysisData.tender.filename}</strong> (
          {analysisData.tender.page_count} trang · {analysisData.tender.character_count.toLocaleString('en-US')} ký tự ·{' '}
          {analysisData.tender.detected_domain}).
        </div>
      ) : (
        <div className="demo-disclaimer">
          Đang hiển thị dữ liệu trình diễn mẫu. Tải tệp PDF thực tế tại Bước 1 để chấm điểm trực tiếp qua FastAPI & VNPT Sovereign AI.
        </div>
      )}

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
              : 'Hồ sơ có lỗi loại trực tiếp cần khắc phục.'}
            <br />
            {blockerCount} lỗi nghiêm trọng · Hồ sơ {c.short}
          </p>
        </section>

        <section className="panel executive-panel">
          <div className="panel-title">
            <Sparkles size={18} />
            <h2>Tóm tắt điều hành AI</h2>
            <Badge tone={liveGoNoGo ? 'green' : 'blue'}>{liveGoNoGo ? 'VNPT Sovereign AI' : 'Mô phỏng'}</Badge>
          </div>
          <div className="executive-summary">
            {liveGoNoGo && liveGoNoGo.rationale ? (
              <>{liveGoNoGo.rationale}</>
            ) : valid ? (
              <>
                <strong>Khuyến nghị: Nên tham gia dự thầu.</strong> Sao Việt có năng lực tài chính vững, kinh nghiệm triển khai tương tự và nhân sự đáp ứng yêu cầu. Hồ sơ mẫu không có lỗi loại trực tiếp. Hoàn thiện minh chứng và kiểm tra lần cuối trước khi nộp.
              </>
            ) : (
              <>
                <strong>Khuyến nghị: Chưa nên nộp hồ sơ.</strong> Đông Đô có 3 lỗi loại trực tiếp: bảo lãnh hết hạn, thiếu chứng chỉ Kỹ sư trưởng và sai lệch MST. Khắc phục toàn bộ lỗi, bổ sung minh chứng rồi đánh giá lại.
              </>
            )}
          </div>
          {pillars.map((p, i) => (
            <div className="pillar" key={p}>
              <div className="pillar-header">
                <span>{p}</span>
                <strong>
                  {displayPillars[i] ?? 0} / {maximum[i] ?? 0}đ
                </strong>
              </div>
              <div className="pillar-track">
                <span style={{ width: `${Math.min(100, ((displayPillars[i] ?? 0) / (maximum[i] ?? 1)) * 100)}%` }} />
              </div>
            </div>
          ))}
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
