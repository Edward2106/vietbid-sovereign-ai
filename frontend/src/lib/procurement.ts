export type CompanyId = 'saoviet' | 'dongdo';
export type Status = 'Đạt' | 'Cần bổ sung' | 'Không đạt';
export const companies = {
  saoviet: { name: 'Công ty CP Công nghệ & Hạ tầng Số Sao Việt', short: 'Sao Việt', initials: 'SV', tax: '0108923456', score: 96, guarantee: 'Vietcombank · 1,5 tỷ VNĐ', validity: '120 ngày · Còn hiệu lực', certificates: 'PMP, CISSP, ISO 27001', pillars: [25, 19, 19, 19, 14] },
  dongdo: { name: 'Công ty TNHH Giải pháp Tích hợp Đông Đô', short: 'Đông Đô', initials: 'ĐĐ', tax: '0109988776', score: 48, guarantee: 'Bảo lãnh dự thầu hết hạn', validity: 'Đã hết hiệu lực', certificates: 'PMP, ISO 27001 · Thiếu CISSP', pillars: [8, 16, 12, 4, 8] },
} satisfies Record<CompanyId, { name: string; short: string; initials: string; tax: string; score: number; guarantee: string; validity: string; certificates: string; pillars: number[] }>;
export const criteria = [
  { title: 'Tư cách hợp lệ của nhà thầu', requirement: 'Đăng ký doanh nghiệp còn hiệu lực; MST thống nhất.', valid: 'MST 0108923456 · Thông tin thống nhất', invalid: 'MST 0109988776 · Đơn dự thầu không khớp', badStatus: 'Không đạt', note: 'Đối chiếu MST trên ĐKDN và đơn dự thầu.', reference: 'Chương II · Mục 5' },
  { title: 'Bảo lãnh dự thầu', requirement: 'Giá trị ≥ 1,5 tỷ VNĐ; hiệu lực ≥ 120 ngày.', valid: 'Vietcombank · 1,5 tỷ · 120 ngày', invalid: 'Bảo lãnh đã hết hạn', badStatus: 'Không đạt', note: 'Phát hành lại thư bảo lãnh còn hiệu lực.', reference: 'Chương II · Mục 18.1' },
  { title: 'Năng lực tài chính', requirement: 'Doanh thu bình quân 3 năm ≥ 30 tỷ VNĐ.', valid: 'Doanh thu bình quân: 48,2 tỷ VNĐ', invalid: 'Doanh thu bình quân: 35,6 tỷ VNĐ', badStatus: 'Đạt', note: 'Đính kèm báo cáo tài chính đã kiểm toán.', reference: 'Chương III · Mục 2.1' },
  { title: 'Hợp đồng tương tự', requirement: '02 hợp đồng phần mềm, giá trị ≥ 10 tỷ VNĐ.', valid: '03 hợp đồng · 12–18 tỷ VNĐ', invalid: '02 hợp đồng · Thiếu biên bản nghiệm thu', badStatus: 'Cần bổ sung', note: 'Bổ sung biên bản nghiệm thu hợp đồng số 02.', reference: 'Chương III · Mục 2.2' },
  { title: 'Nhân sự chủ chốt', requirement: 'Kỹ sư trưởng có chứng chỉ CISSP/CKS.', valid: 'Kỹ sư trưởng · CISSP còn hiệu lực', invalid: 'Thiếu chứng chỉ Kỹ sư trưởng (CISSP/CKS)', badStatus: 'Không đạt', note: 'Bổ sung chứng chỉ hoặc thay thế nhân sự.', reference: 'Chương III · Mục 2.3' },
  { title: 'Quản lý dự án', requirement: 'Quản lý dự án có PMP và ≥ 5 năm kinh nghiệm.', valid: 'PMP · 08 năm kinh nghiệm', invalid: 'PMP · 06 năm kinh nghiệm', badStatus: 'Đạt', note: 'Đính kèm CV và chứng chỉ PMP.', reference: 'Chương III · Mục 2.3.2' },
  { title: 'Tiêu chuẩn kỹ thuật & ISO', requirement: 'Chứng nhận ISO 27001 còn hiệu lực.', valid: 'ISO 27001:2022 · Còn hiệu lực', invalid: 'Cần xác minh phạm vi chứng nhận ISO', badStatus: 'Cần bổ sung', note: 'Bổ sung phụ lục phạm vi chứng nhận ISO.', reference: 'Chương III · Mục 3.1' },
  { title: 'Hiệu lực hồ sơ dự thầu', requirement: 'Hiệu lực HSDT ≥ 90 ngày kể từ ngày đóng thầu.', valid: 'Hồ sơ có hiệu lực 120 ngày', invalid: 'Hồ sơ có hiệu lực 90 ngày', badStatus: 'Đạt', note: 'Kiểm tra ngày ký và ngày đóng thầu.', reference: 'Chương II · Mục 17' },
] as const;
export function getCriteria(id: CompanyId) {
  return criteria.map((c, index) => ({ ...c, index: index + 1, capability: id === 'saoviet' ? c.valid : c.invalid, status: (id === 'saoviet' ? 'Đạt' : c.badStatus) as Status, action: id === 'saoviet' ? 'Đáp ứng yêu cầu E-HSMT.' : c.note }));
}
export function getCounts(id: CompanyId) {
  const rows = getCriteria(id);
  return { total: rows.length, passed: rows.filter(r => r.status === 'Đạt').length, supplement: rows.filter(r => r.status === 'Cần bổ sung').length, failed: rows.filter(r => r.status === 'Không đạt').length };
}
export const rules = [
  { code: 'PF-01', title: 'Tính thống nhất của mã số thuế', detail: 'MST trên ĐKDN, đơn dự thầu và hồ sơ kê khai phải thống nhất.', reference: 'Điều 5 · Luật Đấu thầu 2023', fails: true, blocker: 'Sai lệch Mã số thuế giữa Đơn dự thầu và ĐKDN' },
  { code: 'PF-02', title: 'Hiệu lực bảo lãnh dự thầu', detail: 'Bảo lãnh còn hiệu lực và đáp ứng thời hạn theo E-HSMT.', reference: 'Điều 14 · Luật Đấu thầu 2023', fails: true, blocker: 'Bảo lãnh dự thầu đã hết hạn' },
  { code: 'PF-03', title: 'Chứng chỉ nhân sự chủ chốt', detail: 'Kỹ sư trưởng có chứng chỉ CISSP/CKS theo tiêu chí mời thầu.', reference: 'Điều 44 · Luật Đấu thầu 2023; Chương III E-HSMT', fails: true, blocker: 'Thiếu chứng chỉ Kỹ sư trưởng (CISSP/CKS)' },
  { code: 'PF-04', title: 'Tư cách độc lập của nhà thầu', detail: 'Nhà thầu đáp ứng các điều kiện về bảo đảm cạnh tranh.', reference: 'Điều 6 · Luật Đấu thầu 2023', fails: false, blocker: '' },
  { code: 'PF-05', title: 'Thời hạn hiệu lực hồ sơ', detail: 'Hồ sơ dự thầu có hiệu lực tối thiểu 90 ngày.', reference: 'Điều 44 · Luật Đấu thầu 2023; Chương II E-HSMT', fails: false, blocker: '' },
  { code: 'PF-06', title: 'Tính đầy đủ của hồ sơ ký số', detail: 'Đơn dự thầu, biểu mẫu và chứng thư số sẵn sàng kiểm tra.', reference: 'Điều 50 · Luật Đấu thầu 2023', fails: false, blocker: '' },
] as const;
export function getAudit(id: CompanyId) {
  const checks = rules.map(r => ({ ...r, passed: id === 'saoviet' || !r.fails }));
  return { checks, blockers: checks.filter(r => !r.passed).map(r => r.blocker), passed: checks.filter(r => r.passed).length };
}
export function filterCriteria(id: CompanyId, status: string, search: string) {
  const normalize = (text: string) => text.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd').toLowerCase();
  return getCriteria(id).filter(r => (!status || status === 'Tất cả' || r.status === status) && normalize(`${r.title} ${r.requirement} ${r.capability}`).includes(normalize(search)));
}
export function metadata(title: string) {
  const description = 'VietBid Sovereign AI — Copilot thẩm định E-HSMT, đánh giá năng lực và kiểm toán hồ sơ dự thầu. Bản trình diễn VNPT AI Hackathon.';
  return { meta: [{ title: `${title} | VietBid Sovereign AI` }, { name: 'description', content: description }, { property: 'og:title', content: `${title} | VietBid Sovereign AI` }, { property: 'og:description', content: description }, { property: 'og:type', content: 'website' }, { name: 'twitter:card', content: 'summary_large_image' }] };
}
