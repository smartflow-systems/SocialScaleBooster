import { Link, useLocation } from "wouter";
import { useAuth } from "@/lib/auth-context";
import type { Draft } from "@shared/schema";
import { cn } from "@/lib/utils";
import {
  LayoutDashboard, Bot, Calendar, BarChart3, FileText, Hash,
  Users, Zap, TrendingUp, Settings, CreditCard, HelpCircle,
  MessageSquare, BookOpen, Target, Activity, Share2, Globe,
  Sparkles, LogOut, ChevronLeft, ChevronRight, User, BookmarkPlus,
  ShieldCheck,
} from "lucide-react";
import { useState, useEffect, useRef } from "react";
import { useQuery } from "@tanstack/react-query";
import { useToast } from "@/hooks/use-toast";
import { useNotificationPrefs } from "@/hooks/use-notification-prefs";

export default function AppSidebar() {
  const [location, setLocation] = useLocation();
  const { user, logout } = useAuth();
  const [collapsed, setCollapsed] = useState(false);
  const [badgePulse, setBadgePulse] = useState(false);
  const prevCountRef = useRef<number | null>(null);
  const pendingIncreaseRef = useRef<number>(0);
  const pendingDecreaseRef = useRef<number>(0);
  const debounceTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const { toast } = useToast();
  const { prefs } = useNotificationPrefs();

  const { data: countData } = useQuery<{ count: number; breakdown: Record<string, number> }>({
    queryKey: ["/api/scheduled-posts/count"],
    refetchInterval: 60_000,
  });
  const scheduledCount = countData?.count ?? 0;
  const platformBreakdown = countData?.breakdown ?? {};
  const dataLoaded = countData !== undefined;

  const { data: draftsData } = useQuery<Draft[]>({
    queryKey: ["/api/drafts"],
    refetchInterval: 60_000,
  });
  const draftsCount = draftsData?.length ?? 0;

  useEffect(() => {
    if (!dataLoaded) return;

    if (prevCountRef.current === null) {
      prevCountRef.current = scheduledCount;
      return;
    }

    const prev = prevCountRef.current;
    prevCountRef.current = scheduledCount;

    if (scheduledCount === prev) return;

    const delta = scheduledCount - prev;
    if (delta > 0) {
      pendingIncreaseRef.current += delta;
    } else {
      pendingDecreaseRef.current += Math.abs(delta);
    }

    let pulseTimer: ReturnType<typeof setTimeout> | undefined;
    if (prefs.badgePulse) {
      setBadgePulse(true);
      pulseTimer = setTimeout(() => setBadgePulse(false), 1200);
    }

    if (prefs.toastNotifications) {
      if (debounceTimerRef.current) {
        clearTimeout(debounceTimerRef.current);
      }

      debounceTimerRef.current = setTimeout(() => {
        const totalDecreased = pendingDecreaseRef.current;
        const totalIncreased = pendingIncreaseRef.current;
        pendingDecreaseRef.current = 0;
        pendingIncreaseRef.current = 0;
        debounceTimerRef.current = null;

        const currentCount = prevCountRef.current ?? scheduledCount;

        if (totalDecreased > 0) {
          toast({
            title: "Post Published",
            description: `${totalDecreased} scheduled post${totalDecreased > 1 ? "s were" : " was"} published. ${currentCount} remaining in queue.`,
          });
        }
        if (totalIncreased > 0) {
          toast({
            title: "New Scheduled Post",
            description: `${totalIncreased} new post${totalIncreased > 1 ? "s" : ""} added to your schedule. ${currentCount} total queued.`,
          });
        }
      }, 5_000);
    }

    return () => {
      if (pulseTimer) {
        clearTimeout(pulseTimer);
        setBadgePulse(false);
      }
    };
  }, [scheduledCount, dataLoaded, prefs.badgePulse, prefs.toastNotifications]);

  const isActive = (href: string) =>
    href === "/dashboard" ? location === "/dashboard" : location.startsWith(href);

  const handleLogout = () => {
    logout();
    setLocation("/login");
  };

  const sections = [
    ...(user?.isAdmin
      ? [
          {
            title: "Admin",
            items: [
              { label: "Template Manager", href: "/admin/templates", icon: ShieldCheck },
            ],
          },
        ]
      : []),
    {
      title: "Main",
      items: [
        { label: "Dashboard", href: "/dashboard", icon: LayoutDashboard },
        { label: "AI Studio", href: "/ai-studio", icon: Sparkles },
        { label: "Content Calendar", href: "/calendar", icon: Calendar },
      ],
    },
    {
      title: "Create",
      items: [
        { label: "Create Post", href: "/create", icon: FileText },
        { label: "Drafts", href: "/drafts", icon: BookmarkPlus, badge: draftsCount > 0 ? draftsCount : undefined },
        { label: "Caption Generator", href: "/captions", icon: MessageSquare },
        { label: "Hashtag Research", href: "/hashtags", icon: Hash },
      ],
    },
    {
      title: "Automate",
      items: [
        { label: "Post Scheduler", href: "/scheduler", icon: Zap, badge: scheduledCount > 0 ? scheduledCount : undefined, pulse: badgePulse, badgeBreakdown: scheduledCount > 0 ? platformBreakdown : undefined },
        { label: "Auto Engagement", href: "/auto-engage", icon: Bot },
        { label: "DM Automation", href: "/dm-automation", icon: MessageSquare },
        { label: "Connected Accounts", href: "/accounts", icon: Globe },
      ],
    },
    {
      title: "Account",
      items: [
        { label: "Clients", href: "/clients", icon: Users },
        { label: "Marketplace", href: "/marketplace", icon: Share2 },
        { label: "Subscription", href: "/subscribe", icon: CreditCard },
        { label: "Settings", href: "/settings", icon: Settings },
      ],
    },
    // "Coming Soon" stub pages, grouped apart from the working features so
    // they don't pose as finished product. Routes and pages stay as they are.
    {
      title: "Coming soon",
      items: [
        { label: "Analytics", href: "/analytics", icon: Activity },
        { label: "Templates", href: "/templates", icon: BookOpen },
        { label: "Competitor Tracker", href: "/competitors", icon: Target },
        { label: "Trending Topics", href: "/trends", icon: TrendingUp },
        { label: "Audience Builder", href: "/audience", icon: Users },
        { label: "Performance Score", href: "/performance", icon: BarChart3 },
      ],
    },
    {
      title: "Support",
      items: [
        { label: "Help Center", href: "/help", icon: HelpCircle },
        { label: "Tutorials", href: "/tutorials", icon: BookOpen },
        { label: "Contact Support", href: "/support", icon: MessageSquare },
      ],
    },
  ];

  return (
    <div
      className={cn(
        "relative flex-shrink-0 flex flex-col bg-[#171512] border-r border-[#2a261f] transition-all duration-300",
        collapsed ? "w-16" : "w-60"
      )}
      style={{ minHeight: "100vh" }}
    >
      {/* Header */}
      <div className={cn("flex items-center gap-3 p-4 border-b border-[#2a261f]", collapsed && "justify-center")}>
        <div className="w-8 h-8 rounded-lg bg-[#f4c20d] flex items-center justify-center flex-shrink-0">
          <span className="text-[#171512] font-bold text-xs leading-none">S*</span>
        </div>
        {!collapsed && (
          <div className="min-w-0">
            <p className="font-display text-[15px] font-semibold text-[#f3eee6] truncate">SocialScale<span className="italic text-[#f4c20d]">Booster</span></p>
            <p className="text-xs text-[#8a8071] truncate">{user?.businessName || "Your Workspace"}</p>
          </div>
        )}
      </div>

      {/* Collapse toggle */}
      <button
        onClick={() => setCollapsed(!collapsed)}
        className="absolute -right-3 top-14 w-6 h-6 rounded-full bg-[#1e1b17] border border-[#2a261f] flex items-center justify-center text-[#a89e8d] hover:text-[#f4c20d] transition-colors z-10"
      >
        {collapsed ? <ChevronRight className="w-3 h-3" /> : <ChevronLeft className="w-3 h-3" />}
      </button>

      {/* Nav */}
      <div className="flex-1 overflow-y-auto py-3 space-y-4">
        {sections.map((section) => (
          <div key={section.title}>
            {!collapsed && (
              <p className={cn("px-4 mb-1 text-[10px] font-bold uppercase tracking-widest", section.title === "Coming soon" ? "text-[#57503f]" : "text-[#6f6656]")}>
                {section.title}
              </p>
            )}
            <div className="space-y-0.5 px-2">
              {section.items.map(({ label, href, icon: Icon, badge, pulse, badgeBreakdown }: any) => {
                const active = isActive(href);
                const breakdownEntries = badgeBreakdown ? (Object.entries(badgeBreakdown) as [string, number][]).sort((a, b) => b[1] - a[1]) : [];
                const tooltipText = breakdownEntries.length > 0
                  ? breakdownEntries.map(([p, c]) => `${p.charAt(0).toUpperCase() + p.slice(1)}: ${c}`).join(", ")
                  : null;
                return (
                  <Link key={href} href={href}>
                    <div
                      title={collapsed ? label : undefined}
                      className={cn(
                        "flex items-center gap-3 px-2.5 py-2 rounded-lg text-sm font-medium transition-all cursor-pointer",
                        collapsed && "justify-center",
                        active
                          ? "bg-[#f4c20d]/15 text-[#f4c20d] border-l-2 border-[#f4c20d]"
                          : section.title === "Coming soon"
                            ? "text-[#8a8071] hover:text-[#d8d2c4] hover:bg-white/5"
                            : "text-[#a89e8d] hover:text-[#f3eee6] hover:bg-white/5"
                      )}
                    >
                      <div className="relative flex-shrink-0">
                        <Icon className="w-4 h-4" />
                        {badge !== undefined && collapsed && (
                          <div className="absolute -top-1.5 -right-1.5 group/collapsedbadge">
                            <span className="w-3.5 h-3.5 rounded-full bg-[#f4c20d] text-[#171512] text-[8px] font-bold flex items-center justify-center">
                              {badge > 9 ? "9+" : badge}
                              {pulse && (
                                <span className="absolute inset-0 rounded-full bg-[#f4c20d] animate-ping opacity-75" />
                              )}
                            </span>
                            {tooltipText && (
                              <div className="absolute left-full top-1/2 -translate-y-1/2 ml-2 z-50 pointer-events-none opacity-0 group-hover/collapsedbadge:opacity-100 transition-opacity duration-150">
                                <div className="bg-[#1e1b17] border border-[#2a261f] rounded-md px-2.5 py-1.5 text-[10px] text-[#d8d2c4] whitespace-nowrap shadow-lg">
                                  {tooltipText}
                                </div>
                              </div>
                            )}
                          </div>
                        )}
                      </div>
                      {!collapsed && (
                        <>
                          <span className="truncate flex-1">{label}</span>
                          {badge !== undefined && (
                            <div className="relative group/badge ml-auto">
                              <span className={cn(
                                "relative min-w-[20px] h-5 rounded-full bg-[#f4c20d]/20 text-[#f4c20d] text-[10px] font-bold flex items-center justify-center px-1.5 cursor-default",
                              )}>
                                {badge > 99 ? "99+" : badge}
                                {pulse && (
                                  <span className="absolute inset-0 rounded-full bg-[#f4c20d]/50 animate-ping" />
                                )}
                              </span>
                              {tooltipText && (
                                <div className="absolute right-0 bottom-full mb-1.5 z-50 pointer-events-none opacity-0 group-hover/badge:opacity-100 transition-opacity duration-150">
                                  <div className="bg-[#1e1b17] border border-[#2a261f] rounded-md px-2.5 py-1.5 text-[10px] text-[#d8d2c4] whitespace-nowrap shadow-lg">
                                    {tooltipText}
                                  </div>
                                </div>
                              )}
                            </div>
                          )}
                        </>
                      )}
                    </div>
                  </Link>
                );
              })}
            </div>
          </div>
        ))}
      </div>

      {/* Footer — user + logout */}
      <div className={cn("border-t border-[#2a261f] p-3", collapsed ? "flex justify-center" : "")}>
        {collapsed ? (
          <button
            onClick={handleLogout}
            className="w-9 h-9 rounded-lg bg-white/5 flex items-center justify-center text-[#a89e8d] hover:text-red-400 transition-colors"
            title="Sign out"
          >
            <LogOut className="w-4 h-4" />
          </button>
        ) : (
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-full bg-[#f4c20d]/15 border border-[#f4c20d]/20 flex items-center justify-center flex-shrink-0">
              <User className="w-4 h-4 text-[#f4c20d]" />
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-xs font-semibold text-[#f3eee6] truncate">{user?.username || "Account"}</p>
              <p className="text-[10px] text-[#8a8071] truncate">{user?.email || "Free plan"}</p>
            </div>
            <button
              onClick={handleLogout}
              className="text-[#8a8071] hover:text-red-400 transition-colors flex-shrink-0"
              title="Sign out"
            >
              <LogOut className="w-3.5 h-3.5" />
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
