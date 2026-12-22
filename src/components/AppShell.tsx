"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { Logo } from "./Nav";
import { SidebarProvider, SidebarToggle, useSidebar } from "./SidebarContext";
import { ThemeToggle } from "./ThemeToggle";
import { fetchUserProjects } from "@/lib/user-client";
import { useNavCounts } from "@/lib/use-nav-counts";
import { NavCountsContext } from "@/lib/nav-counts-context";
import type { UserProject } from "@/lib/types";

const feedIcon = (
  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75">
    <rect x="3" y="3" width="7" height="7" rx="1" /><rect x="14" y="3" width="7" height="7" rx="1" />
    <rect x="3" y="14" width="7" height="7" rx="1" /><rect x="14" y="14" width="7" height="7" rx="1" />
  </svg>
);

const buildIcon = (
  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75">
    <path d="M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.77-3.77a6 6 0 0 1-7.94 7.94l-6.91 6.91a2.12 2.12 0 0 1-3-3l6.91-6.91a6 6 0 0 1 7.94-7.94l-3.76 3.76z" />
  </svg>
);

const saveIcon = (
  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75">
    <path d="M19 21l-7-5-7 5V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z" />
  </svg>
);

const profileIcon = (
  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75">
    <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" />
    <circle cx="12" cy="7" r="4" />
  </svg>
);

const projectIcon = (
  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75">
    <path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" />
    <polyline points="9 22 9 12 15 12 15 22" />
  </svg>
);

const COLLAPSED_WIDTH = 56;
const MIN_WIDTH = 180;
const MAX_WIDTH = 400;
const DEFAULT_WIDTH = 220;
const WIDTH_KEY = "sealit_sidebar_width";

function AppShellInner({ children }: { children: React.ReactNode }) {
  const { savedCount, buildingCount, refresh: refreshNavCounts } = useNavCounts();
  const pathname = usePathname();
  const { open: desktopOpen } = useSidebar();
  // Phones get a slide-over drawer (closed by default) instead of the desktop rail.
  const [isMobile, setIsMobile] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const open = isMobile ? true : desktopOpen;
  useEffect(() => {
    const mq = window.matchMedia("(max-width: 767px)");
    const sync = () => setIsMobile(mq.matches);
    sync();
    mq.addEventListener("change", sync);
    return () => mq.removeEventListener("change", sync);
  }, []);

  // Close the drawer whenever the route changes.
  useEffect(() => {
    setMobileOpen(false);
  }, [pathname]);

  const [sidebarWidth, setSidebarWidth] = useState(DEFAULT_WIDTH);
  const [resizing, setResizing] = useState(false);
  const widthRef = useRef(DEFAULT_WIDTH);

  const [userProjects, setUserProjects] = useState<UserProject[]>([]);

  // Load persisted width
  useEffect(() => {
    try {
      const stored = localStorage.getItem(WIDTH_KEY);
      if (stored) {
        const w = Math.max(MIN_WIDTH, Math.min(MAX_WIDTH, parseInt(stored, 10)));
        setSidebarWidth(w);
        widthRef.current = w;
      }
    } catch {}
  }, []);

  const loadProjects = useCallback(async () => {
    try {
      const projects = await fetchUserProjects();
      setUserProjects(projects);
    } catch {
      setUserProjects([]);
    }
  }, []);

  useEffect(() => {
    loadProjects();
  }, [loadProjects]);

  // Drag-to-resize
  const startResize = useCallback(
    (e: React.MouseEvent) => {
      if (!open) return;
      e.preventDefault();
      setResizing(true);
      const startX = e.clientX;
      const startWidth = widthRef.current;

      function onMove(ev: MouseEvent) {
        const w = Math.max(MIN_WIDTH, Math.min(MAX_WIDTH, startWidth + ev.clientX - startX));
        setSidebarWidth(w);
        widthRef.current = w;
      }

      function onUp() {
        setResizing(false);
        try { localStorage.setItem(WIDTH_KEY, String(widthRef.current)); } catch {}
        document.removeEventListener("mousemove", onMove);
        document.removeEventListener("mouseup", onUp);
      }

      document.addEventListener("mousemove", onMove);
      document.addEventListener("mouseup", onUp);
    },
    [open]
  );

  const navItem = (
    href: string,
    label: string,
    icon: React.ReactNode,
    active: boolean,
    badge?: number
  ) => (
    <Link
      href={href}
      title={!open ? label : undefined}
      aria-label={label}
      onClick={() => setMobileOpen(false)}
      className={`relative flex min-h-[42px] items-center rounded-lg transition-colors duration-200 ${
        open ? "gap-3 px-3 py-2.5 text-sm" : "justify-center p-2.5"
      } ${
        active
          ? "bg-surface-muted font-semibold text-foreground"
          : "font-medium text-muted hover:bg-background hover:text-foreground"
      }`}
    >
      <span className="shrink-0">{icon}</span>
      {open && <span className="min-w-0 flex-1 truncate">{label}</span>}
      {open && badge && badge > 0 ? (
        <span className="ml-auto flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-primary px-1 text-[10px] font-bold text-white">
          {badge}
        </span>
      ) : null}
      {!open && badge && badge > 0 ? (
        <span className="absolute right-1 top-1 h-2 w-2 rounded-full bg-primary" />
      ) : null}
    </Link>
  );

  const feedActive =
    pathname === "/feed" ||
    (pathname.startsWith("/problem") && !pathname.startsWith("/building"));

  const currentWidth = open ? sidebarWidth : COLLAPSED_WIDTH;

  const tabs = [
    { href: "/feed", label: "Feed", icon: feedIcon, active: feedActive, badge: undefined as number | undefined },
    { href: "/building", label: "Building", icon: buildIcon, active: pathname.startsWith("/building"), badge: buildingCount || undefined },
    { href: "/saved", label: "Saved", icon: saveIcon, active: pathname === "/saved", badge: savedCount || undefined },
    { href: "/profile", label: "Profile", icon: profileIcon, active: pathname === "/profile", badge: undefined as number | undefined },
  ];

  return (
    <NavCountsContext.Provider value={{ refreshNavCounts }}>
    {/* Apply col-resize cursor to the whole page during drag so it doesn't flicker */}
    <div
      className="flex h-[100dvh] flex-col overflow-hidden animate-fade-in bg-surface md:flex-row"
      style={resizing ? { cursor: "col-resize", userSelect: "none" } : undefined}
    >
      {/* Mobile top bar */}
      <header className="flex h-14 shrink-0 items-center justify-between border-b border-border bg-surface px-3 md:hidden">
        <button
          type="button"
          onClick={() => setMobileOpen(true)}
          aria-label="Open menu"
          className="flex h-10 w-10 items-center justify-center rounded-lg text-muted hover:bg-surface-muted hover:text-foreground"
        >
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <line x1="3" y1="6" x2="21" y2="6" /><line x1="3" y1="12" x2="21" y2="12" /><line x1="3" y1="18" x2="21" y2="18" />
          </svg>
        </button>
        <Logo className="text-[18px]" />
        <ThemeToggle />
      </header>

      {isMobile && mobileOpen && (
        <button
          type="button"
          className="fixed inset-0 z-40 bg-black/40 md:hidden"
          onClick={() => setMobileOpen(false)}
          aria-label="Close menu"
        />
      )}

      <aside
        className={`fixed inset-y-0 left-0 z-50 flex w-[280px] shrink-0 flex-col overflow-hidden border-r border-border bg-surface transition-transform duration-300 ease-in-out md:relative md:z-auto md:w-[var(--sbw)] md:translate-x-0 ${
          mobileOpen ? "translate-x-0" : "-translate-x-full"
        } ${!resizing ? "md:transition-[width]" : "md:transition-none"}`}
        style={{ ["--sbw" as string]: `${currentWidth}px` }}
      >
        {/* Header: Logo left, hamburger right */}
        <div className={`flex min-h-[57px] shrink-0 items-center py-3.5 ${open ? "px-3" : "justify-center px-2"}`}>
          {open && (
            <div className="min-w-0 flex-1 overflow-hidden">
              <Logo className="text-[17px]" />
            </div>
          )}
          <span className="hidden md:block"><SidebarToggle /></span>
          <button
            type="button"
            onClick={() => setMobileOpen(false)}
            aria-label="Close menu"
            className="flex h-10 w-10 items-center justify-center rounded-lg text-muted hover:bg-surface-muted hover:text-foreground md:hidden"
          >
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M6 6l12 12M18 6L6 18" /></svg>
          </button>
        </div>

        {/* Nav items */}
        <nav className={`flex flex-col gap-0.5 ${open ? "p-3" : "px-2 py-3"}`}>
          {navItem("/feed", "Feed", feedIcon, feedActive)}
          {navItem("/building", "Building", buildIcon, pathname.startsWith("/building"), buildingCount || undefined)}
          {navItem("/saved", "Saved", saveIcon, pathname === "/saved", savedCount || undefined)}
          {navItem("/profile", "Profile", profileIcon, pathname === "/profile")}
        </nav>

        {/* Divider */}
        <div className={`shrink-0 border-t border-border ${open ? "mx-3" : "mx-2"}`} />

        {/* Projects section */}
        <div className={`mt-2 flex-1 overflow-y-auto overflow-x-hidden pb-3 ${open ? "px-3" : "px-2"}`}>
          {userProjects.length > 0 && (
            <div className="mt-2">
              {open && (
                <p className="mb-2 px-3 text-[11px] font-semibold uppercase tracking-widest text-muted">
                  Projects
                </p>
              )}
              <div className="flex flex-col gap-0.5">
                {userProjects.slice(0, 10).map((project) => {
                  const href = `/project/${project.github_username}/${project.repo_name}`;
                  const active = pathname === href;
                  return (
                    <Link
                      key={project.id}
                      href={href}
                      title={!open ? project.repo_name : undefined}
                      aria-label={project.repo_name}
                      onClick={() => setMobileOpen(false)}
                      className={`flex min-h-[38px] items-center rounded-lg transition-colors duration-200 ${
                        open ? "gap-3 px-3 py-2 text-[13px]" : "justify-center p-2.5"
                      } ${
                        active
                          ? "bg-primary-light font-semibold text-primary"
                          : "font-medium text-muted hover:bg-surface-muted hover:text-foreground"
                      }`}
                    >
                      <span className="shrink-0 text-muted">{projectIcon}</span>
                      {open && <span className="min-w-0 flex-1 truncate">{project.repo_name}</span>}
                    </Link>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        <div className={`mt-auto border-t border-border ${open ? "flex items-center justify-between px-3 py-3" : "flex justify-center py-3"}`}>
          {open && <span className="text-[13px] font-medium text-muted">Appearance</span>}
          <ThemeToggle />
        </div>

        {/* Drag handle — right edge of sidebar */}
        {open && (
          <div
            onMouseDown={startResize}
            className="absolute inset-y-0 right-0 w-1 cursor-col-resize hover:bg-primary/20 active:bg-primary/30 transition-colors"
            aria-hidden
          />
        )}
      </aside>

      <div className="flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden bg-surface">
        <main className="flex-1 overflow-y-auto overflow-x-hidden bg-surface">{children}</main>
      </div>

      {/* Mobile bottom tab bar */}
      <nav
        aria-label="Primary"
        className="grid shrink-0 grid-cols-4 border-t border-border bg-surface pb-[env(safe-area-inset-bottom)] md:hidden"
      >
        {tabs.map((t) => (
          <Link
            key={t.href}
            href={t.href}
            className={`relative flex min-h-[56px] flex-col items-center justify-center gap-0.5 text-[11px] font-medium ${
              t.active ? "text-primary" : "text-muted"
            }`}
          >
            <span className="relative">
              {t.icon}
              {t.badge ? (
                <span className="absolute -right-2.5 -top-1.5 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-primary px-1 text-[9px] font-bold text-white">
                  {t.badge}
                </span>
              ) : null}
            </span>
            {t.label}
          </Link>
        ))}
      </nav>
    </div>
    </NavCountsContext.Provider>
  );
}

export function AppShell({ children }: { children: React.ReactNode }) {
  return (
    <SidebarProvider>
      <AppShellInner>{children}</AppShellInner>
    </SidebarProvider>
  );
}

export { SidebarToggle };
