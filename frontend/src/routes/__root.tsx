import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  Outlet,
  Link,
  createRootRouteWithContext,
  useNavigate,
  useRouter,
  useRouterState,
  HeadContent,
  Scripts,
  type ErrorComponentProps,
} from "@tanstack/react-router";
import { ShieldCheck } from "lucide-react";
import { useEffect, type ReactNode } from "react";

import { AuthProvider, useAuth } from "@/components/vietbid/auth";
import { ProcurementProvider } from "@/components/vietbid/context";
import { AppErrorBoundary } from "@/components/vietbid/error-boundary";
import { AppShell } from "@/components/vietbid/shell";
import { Toaster } from "sonner";

import appCss from "../styles.css?url";

function NotFoundComponent() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4">
      <div className="max-w-md text-center">
        <h1 className="text-7xl font-bold text-foreground">404</h1>
        <h2 className="mt-4 text-xl font-semibold text-foreground">Không tìm thấy trang</h2>
        <p className="mt-2 text-sm text-muted-foreground">
          Trang bạn đang tìm kiếm không tồn tại hoặc đã được di chuyển.
        </p>
        <div className="mt-6">
          <Link
            to="/"
            className="inline-flex items-center justify-center rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90"
          >
            Về Tổng quan Hệ thống
          </Link>
        </div>
      </div>
    </div>
  );
}

function ErrorComponent({ error, reset }: ErrorComponentProps) {
  console.error(error);
  const router = useRouter();
  useEffect(() => {
    console.error("[VietBid ErrorBoundary]", error);
  }, [error]);

  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4">
      <div className="max-w-md text-center">
        <h1 className="text-xl font-semibold tracking-tight text-foreground">
          Không thể tải trang này
        </h1>
        <p className="mt-2 text-sm text-muted-foreground">
          Đã xảy ra sự cố tạm thời. Bạn có thể thử tải lại hoặc quay về trang chủ.
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-2">
          <button
            onClick={() => {
              router.invalidate();
              reset();
            }}
            className="inline-flex items-center justify-center rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90"
          >
            Thử lại
          </button>
          <a
            href="/"
            className="inline-flex items-center justify-center rounded-md border border-input bg-background px-4 py-2 text-sm font-medium text-foreground transition-colors hover:bg-accent"
          >
            Về trang chủ
          </a>
        </div>
      </div>
    </div>
  );
}

export const Route = createRootRouteWithContext<{ queryClient: QueryClient }>()({
  head: () => ({
    meta: [
      { charSet: "utf-8" },
      { name: "viewport", content: "width=device-width, initial-scale=1" },
      { title: "VietBid Sovereign AI" },
      { name: "description", content: "Copilot thẩm định E-HSMT dành cho doanh nghiệp Việt Nam." },
      { name: "author", content: "VietBid Sovereign AI" },
      { property: "og:title", content: "VietBid Sovereign AI" },
      { property: "og:description", content: "Copilot thẩm định E-HSMT dành cho doanh nghiệp Việt Nam." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
    links: [
      {
        rel: "stylesheet",
        href: appCss,
      },
      { rel: "icon", href: "/favicon.svg", type: "image/svg+xml" },
      {
        rel: "stylesheet",
        href: "https://fonts.googleapis.com/css2?family=Inter:wght@400;450;500;550;600;650;700;750;800&display=swap",
      },
    ],
  }),
  shellComponent: RootShell,
  component: RootComponent,
  notFoundComponent: NotFoundComponent,
  errorComponent: ErrorComponent,
});

function RootShell({ children }: { children: ReactNode }) {
  return (
    <html lang="vi">
      <head>
        <HeadContent />
      </head>
      <body>
        {children}
        <Scripts />
      </body>
    </html>
  );
}

function AuthGateLayout() {
  const { user, authReady } = useAuth();
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const navigate = useNavigate();
  const isLoginRoute = pathname === "/login";

  useEffect(() => {
    if (!authReady) return;
    if (!user && !isLoginRoute) {
      void navigate({ to: "/login", replace: true });
    } else if (user && isLoginRoute) {
      void navigate({ to: "/", replace: true });
    }
  }, [authReady, user, isLoginRoute, navigate]);

  // Smooth neutral sovereign splash while reading localStorage session on initial mount
  if (!authReady || (!user && !isLoginRoute) || (user && isLoginRoute)) {
    return (
      <div className="auth-boot-screen" aria-busy="true">
        <div className="auth-boot-badge">
          <span className="auth-boot-icon">
            <ShieldCheck size={22} strokeWidth={2} />
          </span>
          <span>Đang xác thực phiên làm việc Sovereign AI...</span>
        </div>
      </div>
    );
  }

  if (isLoginRoute) {
    return <Outlet />;
  }

  return (
    <AppShell>
      <Outlet />
    </AppShell>
  );
}

function RootComponent() {
  const { queryClient } = Route.useRouteContext();

  return (
    <AppErrorBoundary>
      <QueryClientProvider client={queryClient}>
        <AuthProvider>
          <ProcurementProvider>
            <AuthGateLayout />
            <Toaster richColors position="top-right" />
          </ProcurementProvider>
        </AuthProvider>
      </QueryClientProvider>
    </AppErrorBoundary>
  );
}
