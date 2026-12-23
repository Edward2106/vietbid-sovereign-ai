import { createFileRoute, useNavigate } from '@tanstack/react-router';
import { useState, type FormEvent } from 'react';
import {
  ShieldCheck,
  Server,
  Scale,
  LockKeyhole,
  Eye,
  EyeOff,
  Mail,
  KeyRound,
  Building2,
  FileBadge2,
  Sparkles,
  ArrowRight,
  CheckCircle2,
} from 'lucide-react';
import { toast } from 'sonner';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { useAuth } from '@/components/vietbid/auth';
import { useProcurement } from '@/components/vietbid/context';
import { metadata } from '@/lib/procurement';

export const Route = createFileRoute('/login')({
  head: () => metadata('Đăng nhập Hệ thống'),
  component: LoginScreen,
});

const SECURITY_HIGHLIGHTS = [
  {
    icon: Server,
    text: 'Xử lý khép kín trên VNPT Sovereign Cloud / On-Premise',
  },
  {
    icon: Scale,
    text: 'Tuân thủ Nghị định 13/2023/NĐ-CP & Luật Đấu thầu 2023',
  },
  {
    icon: LockKeyhole,
    text: 'Không gửi dữ liệu giá thầu & tài chính ra máy chủ nước ngoài',
  },
] as const;

function LoginScreen() {
  const { loginDemo, loginWithCredentials } = useAuth();
  const { setCompany } = useProcurement();
  const navigate = useNavigate();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(true);
  const [formError, setFormError] = useState('');

  // Account Request Modal State
  const [requestOpen, setRequestOpen] = useState(false);
  const [reqCompany, setReqCompany] = useState('');
  const [reqTaxCode, setReqTaxCode] = useState('');
  const [reqEmail, setReqEmail] = useState('');
  const [reqError, setReqError] = useState('');

  function handleQuickDemoLogin() {
    const loggedIn = loginDemo();
    setCompany('saoviet');
    toast.success(
      `Chào mừng ${loggedIn.fullName}! Đã kích hoạt không gian thẩm định ${loggedIn.companyName}.`
    );
    void navigate({ to: '/', replace: true });
  }

  function handleCredentialsSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setFormError('');
    if (!email.trim() || !password.trim()) {
      setFormError('Vui lòng nhập đầy đủ Email doanh nghiệp và Mật khẩu.');
      return;
    }
    const loggedIn = loginWithCredentials(email);
    setCompany('saoviet');
    toast.success(`Đăng nhập thành công! Xin chào ${loggedIn.fullName} • ${loggedIn.role}.`);
    void navigate({ to: '/', replace: true });
  }

  function handleRequestAccountSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setReqError('');
    if (!reqCompany.trim() || !reqTaxCode.trim() || !reqEmail.trim()) {
      setReqError('Vui lòng điền đầy đủ Tên doanh nghiệp, Mã số thuế (MST) và Email liên hệ.');
      return;
    }
    setRequestOpen(false);
    setReqCompany('');
    setReqTaxCode('');
    setReqEmail('');
    toast.success('Đã ghi nhận yêu cầu! Quản trị viên VNPT Sovereign sẽ liên hệ trong 24h.');
  }

  return (
    <div className="min-h-screen w-full flex flex-col lg:flex-row bg-[#F8FAFC] text-[#0F172A]">
      {/* Left Branding & Sovereign Security Panel (45% width on desktop, hidden on mobile) */}
      <aside className="hidden lg:flex lg:w-[45%] relative overflow-hidden flex-col justify-between p-11 xl:p-14 text-white login-brand-panel">
        <div className="login-grid-overlay" aria-hidden="true" />
        <div className="login-radial-glow" aria-hidden="true" />

        {/* Top: Brand Logo & Hackathon Sovereign Badge */}
        <div className="relative z-10">
          <div className="flex items-center gap-3.5">
            <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-white/12 border border-white/20 backdrop-blur-md shadow-lg">
              <ShieldCheck size={25} strokeWidth={1.9} className="text-sky-300" />
            </span>
            <div>
              <div className="text-[22px] font-extrabold tracking-tight leading-none text-white">
                VietBid <span className="text-sky-300">Sovereign AI</span>
              </div>
              <div className="mt-1 text-[10px] font-semibold tracking-[0.18em] text-sky-200/80 uppercase">
                Sovereign Procurement Intelligence
              </div>
            </div>
          </div>

          <div className="mt-6 inline-flex items-center gap-2 rounded-full border border-sky-300/30 bg-white/10 px-3.5 py-1.5 text-[11px] font-semibold tracking-wider text-sky-100 backdrop-blur-sm">
            <Sparkles size={13} className="text-emerald-300" />
            <span>VNPT AI HACKATHON • SOVEREIGN AI</span>
          </div>
        </div>

        {/* Center: Executive Headline & 3 Sovereign Security Highlights */}
        <div className="relative z-10 my-auto py-10">
          <h1 className="text-[30px] xl:text-[34px] font-extrabold leading-[1.26] tracking-tight text-white">
            Thẩm định E-HSMT có chủ quyền.{' '}
            <span className="text-sky-300">An toàn tuyệt đối cho doanh nghiệp Việt.</span>
          </h1>
          <p className="mt-4 text-[14px] leading-relaxed text-slate-200/85 max-w-lg">
            Tự động hóa bóc tách hồ sơ mời thầu, chấm điểm Go / No-Go, lập Ma trận Tuân thủ (.docx) và kiểm toán
            Pre-flight trước giờ đóng thầu trên hạ tầng AI nội địa.
          </p>

          <ul className="mt-8 space-y-4">
            {SECURITY_HIGHLIGHTS.map(({ icon: Icon, text }) => (
              <li
                key={text}
                className="flex items-center gap-3.5 rounded-xl border border-white/12 bg-white/[0.06] px-4 py-3.5 backdrop-blur-sm"
              >
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-sky-400/20 text-sky-200 border border-sky-300/25">
                  <Icon size={18} strokeWidth={1.9} />
                </span>
                <span className="text-[13.5px] font-medium leading-snug text-white/95">{text}</span>
              </li>
            ))}
          </ul>
        </div>

        {/* Bottom: Trust Footer */}
        <div className="relative z-10 flex items-center justify-between border-t border-white/15 pt-5 text-xs text-sky-100/75">
          <span className="flex items-center gap-2 font-medium">
            <span className="h-2 w-2 rounded-full bg-emerald-400 shadow-[0_0_0_4px_rgba(52,211,153,0.2)]" />
            Hạ tầng VNPT Sovereign Cloud sẵn sàng
          </span>
          <span>© 2026 VietBid Sovereign AI</span>
        </div>
      </aside>

      {/* Right Authentication Panel (55% width on desktop, full width on mobile) */}
      <main className="w-full lg:w-[55%] flex flex-col items-center justify-center px-5 py-10 sm:px-10 bg-[#F8FAFC]">
        {/* Mobile Brand Header (shown only when left panel is hidden) */}
        <div className="mb-6 flex flex-col items-center text-center lg:hidden">
          <div className="flex items-center gap-2.5">
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#0052CC] text-white shadow-md">
              <ShieldCheck size={22} />
            </span>
            <span className="text-xl font-extrabold tracking-tight text-[#0F172A]">
              VietBid <span className="text-[#0052CC]">Sovereign AI</span>
            </span>
          </div>
          <span className="mt-2.5 inline-flex items-center gap-1.5 rounded-full border border-blue-200 bg-blue-50 px-3 py-1 text-[10.5px] font-semibold tracking-wide text-[#0052CC]">
            <Sparkles size={12} />
            VNPT AI HACKATHON • SOVEREIGN AI
          </span>
        </div>

        {/* Crisp White Enterprise Login Card */}
        <div className="w-full max-w-[460px] rounded-2xl border border-slate-200/90 bg-white p-7 sm:p-9 shadow-[0_12px_36px_rgba(15,23,42,0.06)]">
          <div>
            <h2 className="text-[24px] font-extrabold tracking-tight text-[#0F172A]">
              Đăng nhập Hệ thống
            </h2>
            <p className="mt-1.5 text-[13.5px] text-slate-500">
              Dành cho chuyên viên đấu thầu &amp; doanh nghiệp được cấp quyền
            </p>
          </div>

          {/* Prominent 1-Click Demo Button for Judges */}
          <div className="mt-6">
            <button
              type="button"
              onClick={handleQuickDemoLogin}
              className="login-demo-cta group w-full rounded-xl px-4 py-3.5 text-white font-semibold text-[14px] flex items-center justify-center gap-2.5 shadow-[0_6px_18px_rgba(0,82,204,0.25)]"
            >
              <span>🚀 Trải nghiệm nhanh (Tài khoản Demo)</span>
              <ArrowRight
                size={16}
                className="transition-transform duration-200 group-hover:translate-x-0.5"
              />
            </button>
            <p className="mt-2 text-center text-[11.5px] text-slate-500">
              Đăng nhập tức thì với hồ sơ{' '}
              <strong className="font-semibold text-slate-700">Nguyễn Ngọc Kỳ • Công ty CP Sao Việt</strong>
            </p>
          </div>

          {/* Divider */}
          <div className="relative my-6 flex items-center">
            <div className="flex-grow border-t border-slate-200" />
            <span className="mx-3 shrink-0 text-[11.5px] font-medium text-slate-400">
              hoặc đăng nhập bằng tài khoản doanh nghiệp
            </span>
            <div className="flex-grow border-t border-slate-200" />
          </div>

          {/* Enterprise Credentials Form */}
          <form onSubmit={handleCredentialsSubmit} className="space-y-4" noValidate>
            <div>
              <label
                htmlFor="vietbid-email"
                className="block text-[12.5px] font-semibold text-slate-700 mb-1.5"
              >
                Email doanh nghiệp
              </label>
              <div className="relative">
                <Mail
                  size={16}
                  className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400"
                />
                <input
                  id="vietbid-email"
                  type="email"
                  autoComplete="email"
                  placeholder="ky.nguyen@saoviet.vn"
                  value={email}
                  onChange={(e) => {
                    setEmail(e.target.value);
                    if (formError) setFormError('');
                  }}
                  className="w-full rounded-xl border border-slate-200 bg-slate-50/60 pl-10 pr-3.5 py-2.5 text-[13.5px] text-[#0F172A] placeholder:text-slate-400 transition-colors focus:border-[#0052CC] focus:bg-white focus:outline-none"
                />
              </div>
            </div>

            <div>
              <label
                htmlFor="vietbid-password"
                className="block text-[12.5px] font-semibold text-slate-700 mb-1.5"
              >
                Mật khẩu
              </label>
              <div className="relative">
                <KeyRound
                  size={16}
                  className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400"
                />
                <input
                  id="vietbid-password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="current-password"
                  placeholder="••••••••••••"
                  value={password}
                  onChange={(e) => {
                    setPassword(e.target.value);
                    if (formError) setFormError('');
                  }}
                  className="w-full rounded-xl border border-slate-200 bg-slate-50/60 pl-10 pr-11 py-2.5 text-[13.5px] text-[#0F172A] placeholder:text-slate-400 transition-colors focus:border-[#0052CC] focus:bg-white focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
                >
                  {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                </button>
              </div>
            </div>

            <div className="flex items-center justify-between pt-0.5">
              <label className="inline-flex cursor-pointer items-center gap-2 text-[12.5px] font-medium text-slate-600 select-none">
                <input
                  type="checkbox"
                  checked={rememberMe}
                  onChange={(e) => setRememberMe(e.target.checked)}
                  className="h-4 w-4 rounded border-slate-300 accent-[#0052CC] cursor-pointer"
                />
                <span>Ghi nhớ đăng nhập</span>
              </label>
              <span className="inline-flex items-center gap-1 text-[11.5px] font-medium text-emerald-700">
                <CheckCircle2 size={13} />
                Kết nối TLS nội địa
              </span>
            </div>

            {formError && (
              <div
                role="alert"
                className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-[12.5px] font-medium text-red-700"
              >
                {formError}
              </div>
            )}

            <button
              type="submit"
              className="w-full rounded-xl border border-slate-300 bg-[#0F172A] px-4 py-2.5 text-[13.5px] font-semibold text-white transition-all hover:bg-[#1E293B]"
            >
              Đăng nhập
            </button>
          </form>

          {/* Footer Link -> Account Provisioning Modal */}
          <div className="mt-6 border-t border-slate-100 pt-5 text-center text-[13px] text-slate-600">
            Chưa có tài khoản doanh nghiệp?{' '}
            <button
              type="button"
              onClick={() => {
                setReqError('');
                setRequestOpen(true);
              }}
              className="font-semibold text-[#0052CC] hover:underline"
            >
              Yêu cầu cấp tài khoản
            </button>
          </div>
        </div>
      </main>

      {/* Lightweight Account Provisioning Request Modal */}
      <Dialog open={requestOpen} onOpenChange={setRequestOpen}>
        <DialogContent className="sm:max-w-[460px] rounded-2xl border-slate-200 bg-white p-6 sm:p-7">
          <DialogHeader>
            <div className="mb-2 inline-flex h-10 w-10 items-center justify-center rounded-xl bg-blue-50 text-[#0052CC] border border-blue-100">
              <Building2 size={20} />
            </div>
            <DialogTitle className="text-lg font-bold text-[#0F172A]">
              Yêu cầu cấp tài khoản Doanh nghiệp
            </DialogTitle>
            <DialogDescription className="text-[13px] text-slate-500">
              Đăng ký không gian thẩm định E-HSMT riêng biệt trên hạ tầng VNPT Sovereign Cloud dành cho tổ chuyên gia đấu thầu.
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleRequestAccountSubmit} className="mt-2 space-y-4">
            <div>
              <label
                htmlFor="req-company"
                className="block text-[12.5px] font-semibold text-slate-700 mb-1.5"
              >
                Tên doanh nghiệp
              </label>
              <div className="relative">
                <Building2
                  size={15}
                  className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400"
                />
                <input
                  id="req-company"
                  type="text"
                  placeholder="VD: Công ty Cổ phần Hạ tầng Số Việt Nam"
                  value={reqCompany}
                  onChange={(e) => setReqCompany(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 bg-slate-50/70 pl-10 pr-3.5 py-2.5 text-[13.5px] text-[#0F172A] placeholder:text-slate-400 focus:border-[#0052CC] focus:bg-white focus:outline-none"
                />
              </div>
            </div>

            <div>
              <label
                htmlFor="req-tax"
                className="block text-[12.5px] font-semibold text-slate-700 mb-1.5"
              >
                Mã số thuế (MST)
              </label>
              <div className="relative">
                <FileBadge2
                  size={15}
                  className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400"
                />
                <input
                  id="req-tax"
                  type="text"
                  placeholder="VD: 0108923456"
                  value={reqTaxCode}
                  onChange={(e) => setReqTaxCode(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 bg-slate-50/70 pl-10 pr-3.5 py-2.5 text-[13.5px] text-[#0F172A] placeholder:text-slate-400 focus:border-[#0052CC] focus:bg-white focus:outline-none"
                />
              </div>
            </div>

            <div>
              <label
                htmlFor="req-email"
                className="block text-[12.5px] font-semibold text-slate-700 mb-1.5"
              >
                Email liên hệ
              </label>
              <div className="relative">
                <Mail
                  size={15}
                  className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400"
                />
                <input
                  id="req-email"
                  type="email"
                  placeholder="dauthau@doanhnghiep.vn"
                  value={reqEmail}
                  onChange={(e) => setReqEmail(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 bg-slate-50/70 pl-10 pr-3.5 py-2.5 text-[13.5px] text-[#0F172A] placeholder:text-slate-400 focus:border-[#0052CC] focus:bg-white focus:outline-none"
                />
              </div>
            </div>

            {reqError && (
              <div
                role="alert"
                className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-[12.5px] font-medium text-red-700"
              >
                {reqError}
              </div>
            )}

            <DialogFooter className="pt-2 gap-2 sm:gap-2">
              <button
                type="button"
                onClick={() => setRequestOpen(false)}
                className="rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-[13px] font-semibold text-slate-700 hover:bg-slate-50"
              >
                Hủy
              </button>
              <button
                type="submit"
                className="login-demo-cta rounded-xl px-5 py-2.5 text-[13px] font-semibold text-white"
              >
                Gửi yêu cầu cấp tài khoản
              </button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
