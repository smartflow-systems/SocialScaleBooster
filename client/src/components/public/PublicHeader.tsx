import { useEffect, useState } from "react";
import { Link, useLocation } from "wouter";
import {
  Menu, X, ChevronDown, ShieldCheck, Settings, LayoutDashboard,
  CreditCard, LogIn, LogOut, UserPlus,
} from "lucide-react";
import { useAuth } from "@/lib/auth-context";
import "@/styles/public.css";

/* ─── Cross-page section navigation ───────────────────────────────────
   The public site is one long homepage plus standalone pages (pricing,
   privacy, terms, sign in). Menu items that point at a homepage section
   navigate home first, then scroll — the landing page reads the
   pending target from sessionStorage on mount. */
const PENDING_KEY = "ssb:pending-section";

export function goToSection(id: string, productTab?: number) {
  const onHome = window.location.pathname === "/";
  if (!onHome) {
    sessionStorage.setItem(PENDING_KEY, JSON.stringify({ id, productTab }));
    window.location.href = "/";
    return;
  }
  if (typeof productTab === "number") {
    window.dispatchEvent(new CustomEvent("ssb:product-tab", { detail: productTab }));
  }
  // Let any tab switch render before scrolling.
  requestAnimationFrame(() => {
    setTimeout(() => {
      document.getElementById(id)?.scrollIntoView({ behavior: "smooth" });
    }, 30);
  });
}

export function consumePendingSection(): { id: string; productTab?: number } | null {
  try {
    const raw = sessionStorage.getItem(PENDING_KEY);
    if (!raw) return null;
    sessionStorage.removeItem(PENDING_KEY);
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

/* ─── Logo ──────────────────────────────────────────────────────────── */
export function SsbLogo({ compact = false }: { compact?: boolean }) {
  return (
    <span className="inline-flex items-center gap-3">
      <span className="w-9 h-9 rounded-md bg-[#f4c20d] text-[#171512] flex items-center justify-center flex-shrink-0">
        <span className="em-font-display font-semibold text-lg leading-none">S</span>
        <span className="text-[10px] font-bold leading-none -ml-0.5 mt-[-8px]">*</span>
      </span>
      {!compact && (
        <span className="flex flex-col leading-tight">
          <span className="em-font-display text-[#f3eee6] text-lg">
            SocialScale<span className="text-[#f4c20d] italic">Booster</span>
          </span>
          <span className="text-[9px] tracking-[0.3em] text-[#a89e8d] uppercase">
            By SmartFlow Systems
          </span>
        </span>
      )}
    </span>
  );
}

/* ─── Menu model ────────────────────────────────────────────────────── */
type MenuItem = { label: string; action: () => void };
type MenuGroup = { id: string; number?: string; title: string; items: MenuItem[] };

function section(id: string, tab?: number) {
  return () => goToSection(id, tab);
}

export default function PublicHeader() {
  const { user, logout } = useAuth();
  const [, setLocation] = useLocation();
  const [open, setOpen] = useState(false);
  const [openGroup, setOpenGroup] = useState<string | null>("account");
  const [progress, setProgress] = useState(0);

  /* Scroll progress bar */
  useEffect(() => {
    const onScroll = () => {
      const el = document.documentElement;
      const max = el.scrollHeight - el.clientHeight;
      setProgress(max > 0 ? Math.min(100, (el.scrollTop / max) * 100) : 0);
    };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  /* Escape closes; body scroll locks while open */
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("keydown", onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = prev;
    };
  }, [open ]);

  const close = () => setOpen(false);
  const go = (fn: () => void) => () => {
    close();
    // Let the drawer start closing before we navigate/scroll.
    setTimeout(fn, 60);
  };

  const accountItems: MenuItem[] = user
    ? [
        { label: "Dashboard", action: () => setLocation("/dashboard") },
        { label: "Settings", action: () => setLocation("/settings") },
        { label: "Plan & billing", action: () => setLocation("/subscribe") },
        {
          label: "Sign out",
          action: () => {
            logout();
            setLocation("/");
          },
        },
      ]
    : [
        { label: "Sign in", action: () => setLocation("/login") },
        { label: "Create account", action: () => setLocation("/login") },
        { label: "Plan & billing", action: () => setLocation("/subscribe") },
      ];

  const groups: MenuGroup[] = [
    { id: "account", title: "Settings & account", items: accountItems },
    {
      id: "home",
      number: "01",
      title: "Home",
      items: [
        { label: "Welcome", action: section("top") },
        { label: "Product tour", action: section("product") },
        { label: "Book a demo", action: section("contact") },
      ],
    },
    {
      id: "product",
      number: "02",
      title: "Product",
      items: [
        { label: "Plan campaigns", action: section("product", 0) },
        { label: "Organise content", action: section("product", 1) },
        { label: "Review posts", action: section("product", 2) },
        { label: "Manage the schedule", action: section("product", 3) },
      ],
    },
    {
      id: "features",
      number: "03",
      title: "Features",
      items: [
        { label: "Human approval gate", action: section("feature-approval") },
        { label: "Campaign planning", action: section("feature-planning") },
        { label: "Organised content library", action: section("feature-library") },
        { label: "Post preparation", action: section("feature-preparation") },
        { label: "Drafts & review", action: section("feature-review") },
        { label: "Publishing schedule", action: section("feature-schedule") },
      ],
    },
    {
      id: "how",
      number: "04",
      title: "How it works",
      items: [
        { label: "Plan", action: section("how") },
        { label: "Organise", action: section("how") },
        { label: "Prepare & review", action: section("how") },
        { label: "Approve & schedule", action: section("how") },
      ],
    },
    {
      id: "pricing",
      number: "05",
      title: "Pricing",
      items: [
        { label: "Starter — £0", action: section("pricing") },
        { label: "Pro — £49/month", action: section("pricing") },
        { label: "Agency — £149/month", action: section("pricing") },
        { label: "Common questions", action: section("faq") },
      ],
    },
    {
      id: "about",
      number: "06",
      title: "About",
      items: [
        { label: "Clarity over noise", action: section("about") },
        { label: "People decide", action: section("about") },
        { label: "Honest by default", action: section("about") },
      ],
    },
    {
      id: "contact",
      number: "07",
      title: "Contact",
      items: [
        { label: "Book a demo", action: section("contact") },
        { label: "Ask a question", action: section("contact") },
      ],
    },
  ];

  const accountIcons = [user ? LayoutDashboard : LogIn, user ? Settings : UserPlus, CreditCard, LogOut];

  return (
    <>
      <div className="em-progress" style={{ width: `${progress}%` }} aria-hidden="true" />

      <header className="fixed top-0 inset-x-0 z-[60] bg-[#171512]/90 backdrop-blur-md border-b em-hairline">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-[72px] flex items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <button
              onClick={() => setOpen(true)}
              aria-label="Open menu"
              className="inline-flex items-center gap-2 rounded-full border border-[#3a352c] px-4 py-2 text-[#f3eee6] text-xs font-semibold tracking-[0.18em] hover:border-[#f4c20d] transition-colors"
            >
              <Menu className="w-4 h-4" />
              MENU
            </button>
            <Link href="/" aria-label="SocialScaleBooster home" className="hidden min-[480px]:inline-flex">
              <SsbLogo />
            </Link>
          </div>

          <button
            onClick={go(section("contact"))}
            className="em-btn-primary px-5 py-2.5 text-sm whitespace-nowrap"
          >
            Book a demo
          </button>
        </div>
      </header>

      {/* Backdrop */}
      <div
        className="em-drawer-backdrop"
        data-open={open}
        onClick={close}
        aria-hidden="true"
      />

      {/* Left drawer */}
      <nav
        className="em-drawer"
        data-open={open}
        aria-hidden={!open}
        aria-label="Site menu"
      >
        <div className="flex items-center justify-between px-6 pt-5 pb-4 border-b em-hairline">
          <button
            onClick={close}
            aria-label="Close menu"
            className="w-9 h-9 rounded-full border border-[#3a352c] flex items-center justify-center text-[#f3eee6] hover:border-[#f4c20d] transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
          <SsbLogo compact />
        </div>

        <div className="flex-1 overflow-y-auto px-6 py-5">
          <p className="em-eyebrow mb-4">Explore</p>

          {groups.map((group) => {
            const isOpen = openGroup === group.id;
            return (
              <div key={group.id} className="border-b em-hairline last:border-b-0">
                <button
                  onClick={() => setOpenGroup(isOpen ? null : group.id)}
                  aria-expanded={isOpen}
                  className="w-full flex items-center gap-3 py-3.5 text-left"
                >
                  {group.number ? (
                    <span className="text-[#f4c20d] text-xs font-semibold w-6">{group.number}</span>
                  ) : (
                    <span className="w-6 flex justify-start">
                      <Settings className="w-4 h-4 text-[#f4c20d]" />
                    </span>
                  )}
                  <span className="em-font-display text-[#f3eee6] text-lg flex-1">{group.title}</span>
                  <ChevronDown
                    className={`w-4 h-4 text-[#a89e8d] transition-transform duration-300 ${isOpen ? "rotate-180" : ""}`}
                  />
                </button>
                <div className="em-accordion-body" data-open={isOpen}>
                  <div className="em-accordion-inner">
                    <div className="pb-4 pl-9 pr-1">
                      {group.items.map((item, i) => {
                        const Icon = group.id === "account" ? accountIcons[i] : undefined;
                        return (
                          <button key={item.label} onClick={go(item.action)} className="em-menu-item">
                            <span className="inline-flex items-center gap-2.5">
                              {Icon && <Icon className="w-4 h-4 text-[#f4c20d]/80" />}
                              {item.label}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        <div className="px-6 py-5 border-t em-hairline">
          <button onClick={go(section("contact"))} className="em-btn-primary w-full py-3.5 text-sm">
            Book a demo
          </button>
          <p className="flex items-center justify-center gap-2 text-xs text-[#a89e8d] mt-4">
            <ShieldCheck className="w-4 h-4 text-[#f4c20d]" />
            No post is published without approval
          </p>
        </div>
      </nav>
    </>
  );
}
