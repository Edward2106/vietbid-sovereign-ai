import { Check, ArrowRight, ArrowUpRight, Building2, FileUp, ShieldCheck } from 'lucide-react';
import { Link } from '@tanstack/react-router';
import { companies, type Status } from '@/lib/procurement';
import { useProcurement } from './context';
import type { ReactNode } from 'react';

export function Badge({
  children,
  tone = 'blue',
}: {
  children: ReactNode;
  tone?: 'green' | 'red' | 'amber' | 'blue' | 'neutral';
}) {
  return (
    <span className={`status-badge ${tone}`}>
      {tone === 'green' && <Check size={12} />}
      {children}
    </span>
  );
}

export function StatusBadge({ status }: { status: Status }) {
  return (
    <Badge tone={status === 'Đạt' ? 'green' : status === 'Không đạt' ? 'red' : 'amber'}>
      {status}
    </Badge>
  );
}

export function PageHeading({
  eyebrow,
  title,
  description,
  children,
}: {
  eyebrow: string;
  title: string;
  description: string;
  children?: ReactNode;
}) {
  return (
    <div className="page-heading">
      <div>
        <div className="eyebrow">{eyebrow}</div>
        <h1>{title}</h1>
        <p>{description}</p>
      </div>
      {children}
    </div>
  );
}

export function EmptyTenderState() {
  return (
    <section
      className="panel mx-auto my-6 max-w-xl bg-white p-10 text-center"
      data-testid="empty-tender-state"
    >
      <div className="mx-auto mb-5 flex h-14 w-14 items-center justify-center rounded-2xl border border-blue-100 bg-blue-50 text-[#0052CC]">
        <FileUp size={26} strokeWidth={1.8} />
      </div>
      <h2 className="text-lg font-bold tracking-tight text-[#0F172A]">
        Chưa có dữ liệu Hồ sơ Mời thầu (E-HSMT)
      </h2>
      <p className="mx-auto mt-2.5 max-w-md text-[13.5px] leading-relaxed text-slate-500">
        Vui lòng tải lên tệp PDF/DOCX tại Bước 1 để hệ thống trích xuất và phân tích trực tiếp qua FastAPI.
      </p>
      <div className="mt-6 flex justify-center">
        <Link to="/upload" className="primary-button">
          Đi tới Bước 1: Tải &amp; Trích xuất HSMT
          <ArrowRight size={15} />
        </Link>
      </div>
    </section>
  );
}

export function ProfileCard() {
  const { company } = useProcurement();
  const c = companies[company];
  return (
    <section className="panel profile-summary">
      <div className="panel-title">
        <Building2 size={18} />
        <h2>Hồ sơ nhà thầu đang xét</h2>
      </div>
      <div className="profile-name">
        <span className="company-avatar">{c.initials}</span>
        <strong>{c.name}</strong>
      </div>
      <Badge tone={company === 'saoviet' ? 'green' : 'red'}>
        {company === 'saoviet' ? 'Hồ sơ đạt chuẩn' : 'Có 3 lỗi nghiêm trọng'}
      </Badge>
      <dl>
        {[
          ['Mã số thuế', c.tax],
          ['Bảo lãnh dự thầu', c.guarantee],
          ['Thời hạn hiệu lực', c.validity],
          ['Chứng chỉ', c.certificates],
        ].map(([k, v]) => (
          <div key={k}>
            <dt>{k}</dt>
            <dd>{v}</dd>
          </div>
        ))}
      </dl>
      <div className="small-note">
        <ShieldCheck size={15} />
        Đối chiếu trực tiếp qua FastAPI Sovereign AI
      </div>
    </section>
  );
}

export const steps = [
  {
    title: 'Tải & Trích xuất HSMT',
    description: 'Số hóa tài liệu PDF/DOCX, nhận diện điều khoản và tiêu chuẩn đánh giá.',
    icon: 'upload',
    path: '/upload',
  },
  {
    title: 'Phân tích Go / No-Go',
    description: 'Đánh giá năng lực, chấm điểm phù hợp và nhận diện rủi ro trực tiếp từ FastAPI.',
    icon: 'score',
    path: '/analysis',
  },
  {
    title: 'Ma trận Tuân thủ',
    description: 'Đối chiếu từng tiêu chí với hồ sơ năng lực doanh nghiệp và xuất file .docx.',
    icon: 'matrix',
    path: '/compliance',
  },
  {
    title: 'Kiểm toán Pre-flight',
    description: 'Kiểm tra 6 quy tắc pháp lý, phát hiện lỗi loại trực tiếp trước khi ký số nộp thầu.',
    icon: 'audit',
    path: '/preflight',
  },
] as const;

export function StepLink({ index, children }: { index: number; children: ReactNode }) {
  const step = steps[index];
  return step ? (
    <Link to={step.path} className="text-link">
      {children}
      <ArrowUpRight size={15} />
    </Link>
  ) : null;
}
