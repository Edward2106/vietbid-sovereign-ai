import { Link, useNavigate, useRouterState } from '@tanstack/react-router';
import { useEffect, useState, type ReactNode } from 'react';
import {
  ShieldCheck,
  LayoutDashboard,
  FileUp,
  ChartNoAxesCombined,
  Table2,
  ClipboardCheck,
  ChevronDown,
  ChevronsUpDown,
  ArrowUpRight,
  Menu,
  X,
  Bell,
  ChevronRight,
  CircleHelp,
  LockKeyhole,
  Check,
  LogOut,
  Building2,
} from 'lucide-react';
import { toast } from 'sonner';
import {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
} from '@/components/ui/dropdown-menu';
import { useAuth } from './auth';
import { useProcurement } from './context';
import { companies, type CompanyId } from '@/lib/procurement';
import { Badge } from './shared';

const navigation = [
  { path: '/', title: 'Tổng quan Hệ thống', icon: LayoutDashboard },
  { path: '/upload', title: '1. Tải & Trích xuất HSMT', icon: FileUp },
  { path: '/analysis', title: '2. Phân tích Go / No-Go', icon: ChartNoAxesCombined },
  { path: '/compliance', title: '3. Ma trận Tuân thủ', icon: Table2 },
  { path: '/preflight', title: '4. Kiểm toán Pre-flight', icon: ClipboardCheck },
] as const;

export function AppShell({ children }: { children: ReactNode }) {
  const { user, logout } = useAuth();
  const { company, setCompany, backendOnline, backendHealth, analysisData, extraction } = useProcurement();
  const navigate = useNavigate();
  const c = companies[company];
  const path = useRouterState({ select: (s) => s.location.pathname });
  const [open, setOpen] = useState(false);
  const [hydrated, setHydrated] = useState(false);

  useEffect(() => setHydrated(true), []);
  useEffect(() => setOpen(false), [path]);

  const title = navigation.find((n) => n.path === path)?.title ?? 'VietBid Sovereign AI';
  const activeCode = analysisData?.tender.package_code ?? extraction?.packageCode ?? null;
  const activeName = analysisData?.tender.package_name ?? extraction?.packageName ?? null;
  const activeTenderId = analysisData?.tender.tender_id ?? extraction?.tenderId ?? null;
  const hasRealTender = Boolean(activeTenderId);

  const displayFullName = user?.fullName ?? 'Nguyễn Ngọc Kỳ';
  const displayRole = user?.role ?? 'Giám đốc Đấu thầu';
  const displayInitials = user?.initials ?? 'NK';
  const displayEmail = user?.email ?? 'ky.nguyen@saoviet.vn';

  function handleLogout() {
    logout();
    toast.success('Đã đăng xuất khỏi hệ thống VietBid Sovereign AI.');
    void navigate({ to: '/login', replace: true });
  }

  return (
    <div className="app-shell" data-hydrated={hydrated ? 'true' : 'false'}>
      {open && <button className="sidebar-backdrop" aria-label="Đóng menu" onClick={() => setOpen(false)} />}
      <aside className={`app-sidebar ${open ? 'is-open' : ''}`}>
        <Link to="/" className="brand">
          <span className="brand-symbol">
            <ShieldCheck size={26} strokeWidth={1.8} />
          </span>
          <span>
            <strong>
              VietBid<span className="brand-ai"> AI</span>
            </strong>
            <small>SOVEREIGN PROCUREMENT</small>
          </span>
        </Link>
        <div className="sidebar-subtitle">Thẩm định E-HSMT có chủ quyền</div>
        <div
          className="sovereign-pill"
          title="Xử lý nội địa hoàn toàn trên hạ tầng VNPT Sovereign AI / Local Docker."
        >
          <span className="live-dot" />
          <span>VNPT Sovereign Cloud</span>
          <ShieldCheck size={13} />
        </div>
        <div className="nav-label">KHÔNG GIAN LÀM VIỆC</div>
        <nav aria-label="Điều hướng chính">
          {navigation.map((n) => (
            <Link
              key={n.path}
              to={n.path}
              className={`nav-item ${path === n.path ? 'active' : ''}`}
              aria-current={path === n.path ? 'page' : undefined}
            >
              <n.icon size={18} />
              <span>{n.title}</span>
              {path === n.path && <span className="active-dot" />}
            </Link>
          ))}
        </nav>
        <div className="sidebar-bottom">
          <div className="sovereign-note">
            <div className="note-icon">
              <LockKeyhole size={19} />
            </div>
            <strong>Dữ liệu của bạn. Chủ quyền của bạn.</strong>
            <p>
              Xử lý nội địa qua FastAPI & pgvector.
              <br />
              Không gửi đến dịch vụ AI bên ngoài.
            </p>
            <span>
              KIẾN TRÚC SOVEREIGN AI <ArrowUpRight size={12} />
            </span>
          </div>
          <div className="nav-label company-label">HỒ SƠ DOANH NGHIỆP</div>
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <button className="company-switch" aria-label="Chuyển hồ sơ doanh nghiệp">
                <span className="company-avatar">{c.initials}</span>
                <span className="switch-copy">
                  <strong>{c.short}</strong>
                  <small>{company === 'saoviet' ? 'Hồ sơ đạt chuẩn' : '3 lỗi nghiêm trọng'}</small>
                </span>
                <ChevronsUpDown size={15} />
              </button>
            </DropdownMenuTrigger>
            <DropdownMenuContent side="top" align="start" className="w-72 p-2">
              {(Object.keys(companies) as CompanyId[]).map((id) => (
                <DropdownMenuItem key={id} onSelect={() => setCompany(id)} className="gap-3 p-3">
                  <span className="company-avatar">{companies[id].initials}</span>
                  <span className="flex-1">
                    <strong className="block text-sm">{companies[id].short}</strong>
                    <small className="text-muted-foreground">
                      {id === 'saoviet' ? 'Hồ sơ đạt chuẩn' : 'Có 3 lỗi nghiêm trọng'}
                    </small>
                  </span>
                  {company === id && <Check size={16} />}
                </DropdownMenuItem>
              ))}
            </DropdownMenuContent>
          </DropdownMenu>
          <div className="sidebar-footer">
            <span>VietBid v1.0</span>
            <span>{backendOnline ? 'FastAPI Connected' : 'Offline'}</span>
          </div>
        </div>
      </aside>
      <div className="main-shell">
        <header className="topbar">
          <div className="breadcrumb">
            <button
              className="mobile-menu icon-button"
              aria-label={open ? 'Đóng điều hướng' : 'Mở điều hướng'}
              onClick={() => setOpen(!open)}
            >
              {open ? <X size={20} /> : <Menu size={20} />}
            </button>
            <span className="breadcrumb-home">Không gian làm việc</span>
            <ChevronRight size={14} />
            <strong>{title}</strong>
          </div>
          <div className="header-actions">
            <span className="api-ready">
              <span className="live-dot" />
              {backendOnline ? 'Đã kết nối VNPT Sovereign API' : 'Sẵn sàng tích hợp VNPT AI API'}
            </span>
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <button className="icon-button" aria-label="Thông báo">
                  <Bell size={18} />
                  <span className="notification-dot" />
                </button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-80 p-4">
                <strong>Trạng thái Hạ tầng Sovereign AI</strong>
                <p className="mt-2 text-sm text-muted-foreground">
                  {backendOnline
                    ? `FastAPI trực tuyến · PostgreSQL: ${backendHealth?.postgres_connected ? 'Đã kết nối' : 'Dự phòng'} · Redis: ${backendHealth?.redis_connected ? 'Đã kết nối' : 'Cục bộ'}.`
                    : 'Chưa kết nối được tới máy chủ FastAPI Backend. Vui lòng khởi chạy Docker backend.'}
                </p>
              </DropdownMenuContent>
            </DropdownMenu>

            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <button className="user-profile-trigger" aria-label="Tài khoản người dùng">
                  <span className="user-avatar">{displayInitials}</span>
                  <span className="user-profile-label">
                    {displayFullName} • {displayRole}
                  </span>
                  <ChevronDown size={14} className="user-profile-chevron" />
                </button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-76 p-2">
                <div className="px-3 py-2.5">
                  <div className="flex items-center gap-2.5">
                    <span className="user-avatar">{displayInitials}</span>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-semibold text-[#0F172A]">{displayFullName}</p>
                      <p className="truncate text-xs font-medium text-[#0052CC]">{displayRole}</p>
                    </div>
                  </div>
                  <div className="mt-2.5 rounded-md border border-slate-200 bg-slate-50 px-2.5 py-2 text-xs text-slate-600">
                    <div className="flex items-center gap-1.5 font-medium text-slate-700">
                      <Building2 size={13} className="shrink-0 text-[#0052CC]" />
                      <span className="truncate">{c.name}</span>
                    </div>
                    <p className="mt-1 truncate text-[11px] text-slate-500">{displayEmail}</p>
                  </div>
                </div>
                <DropdownMenuSeparator />
                <DropdownMenuItem
                  onSelect={handleLogout}
                  className="cursor-pointer gap-2.5 rounded-md px-3 py-2.5 text-sm font-medium text-red-600 focus:bg-red-50 focus:text-red-700"
                >
                  <LogOut size={15} />
                  <span>Đăng xuất</span>
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </header>
        <div className="tender-bar">
          <div>
            <span className="tender-label">GÓI THẦU ĐANG XÉT</span>
            {hasRealTender ? (
              <>
                <span className="tender-code">{activeCode}</span>
                <span className="tender-separator">/</span>
                <span>{activeName}</span>
              </>
            ) : (
              <span className="text-muted-foreground">Chưa tải lên tệp E-HSMT (vào Bước 1 để tải tệp PDF/DOCX)</span>
            )}
          </div>
          {hasRealTender ? (
            <Badge tone="green">Tender #{activeTenderId} · FastAPI</Badge>
          ) : (
            <Badge tone="blue">Chờ tải E-HSMT</Badge>
          )}
        </div>
        <main className="page-content">
          {hydrated && (
            <span data-testid="app-ready" className="sr-only">
              Ứng dụng sẵn sàng
            </span>
          )}
          {children}
        </main>
        <footer className="main-footer">
          <span>
            © 2026 VietBid Sovereign AI <span>·</span> VNPT AI Hackathon
          </span>
          <span>
            <ShieldCheck size={13} />
            Thiết kế cho dữ liệu Việt Nam <span>·</span>
            <CircleHelp size={13} /> Bản trình diễn, không thay thế tư vấn pháp lý
          </span>
        </footer>
      </div>
    </div>
  );
}
