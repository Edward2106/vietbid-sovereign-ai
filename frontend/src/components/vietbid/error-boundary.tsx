import { Component, type ErrorInfo, type ReactNode } from 'react';
import { AlertTriangle, RotateCcw, Home } from 'lucide-react';

interface ErrorBoundaryProps {
  children: ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
}

export class AppErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  constructor(props: ErrorBoundaryProps) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError(): ErrorBoundaryState {
    return { hasError: true };
  }

  override componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('[VietBid AppErrorBoundary]', error, info.componentStack);
  }

  handleRecover = () => {
    this.setState({ hasError: false });
  };

  override render() {
    if (this.state.hasError) {
      return (
        <div
          role="alert"
          className="flex min-h-screen w-full items-center justify-center bg-[#F8FAFC] px-5 py-12 text-[#0F172A]"
        >
          <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-8 text-center shadow-[0_12px_36px_rgba(15,23,42,0.06)]">
            <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-xl border border-amber-200 bg-amber-50 text-amber-600">
              <AlertTriangle size={24} />
            </div>
            <h1 className="text-lg font-extrabold tracking-tight text-[#0F172A]">
              Đã xảy ra sự cố hiển thị tạm thời
            </h1>
            <p className="mt-2.5 text-[13.5px] leading-relaxed text-slate-600">
              Giao diện VietBid Sovereign AI vừa gặp lỗi không mong muốn. Dữ liệu hồ sơ và phiên đăng nhập của bạn vẫn được giữ an toàn.
            </p>
            <div className="mt-6 flex flex-wrap items-center justify-center gap-2.5">
              <button
                type="button"
                onClick={this.handleRecover}
                className="inline-flex items-center gap-2 rounded-xl bg-[#0052CC] px-4 py-2.5 text-[13px] font-semibold text-white hover:bg-[#0041A3]"
              >
                <RotateCcw size={15} />
                Thử khôi phục giao diện
              </button>
              <a
                href="/"
                className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-[13px] font-semibold text-slate-700 hover:bg-slate-50"
              >
                <Home size={15} />
                Về trang chủ
              </a>
            </div>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
