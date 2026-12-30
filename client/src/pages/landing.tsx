import { useEffect, useRef, useState } from "react";
import { useLocation } from "wouter";
import {
  ShieldCheck, Target, Library, PenLine, FileCheck2, CalendarDays,
  Check, ChevronDown, ArrowRight, Mail,
} from "lucide-react";
import PublicHeader, { consumePendingSection } from "@/components/public/PublicHeader";
import PublicFooter from "@/components/public/PublicFooter";
import "@/styles/public.css";

/* ─── Section shell ─────────────────────────────────────────────────── */
function Section({
  id, eyebrow, title, intro, children,
}: {
  id: string;
  eyebrow: string;
  title: React.ReactNode;
  intro?: string;
  children: React.ReactNode;
}) {
  return (
    <section id={id} className="scroll-mt-24 border-t em-hairline">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 py-20 sm:py-24">
        <p className="em-eyebrow mb-4">{eyebrow}</p>
        <h2 className="em-heading text-3xl sm:text-[2.6rem] leading-[1.12] max-w-2xl">{title}</h2>
        {intro && <p className="mt-4 max-w-2xl leading-relaxed">{intro}</p>}
        <div className="mt-12">{children}</div>
      </div>
    </section>
  );
}

function scrollTo(id: string) {
  document.getElementById(id)?.scrollIntoView({ behavior: "smooth" });
}

/* ─── Product tabs (illustrative) ───────────────────────────────────── */
const productTabs = [
  { n: "01", label: "Plan campaigns" },
  { n: "02", label: "Organise content" },
  { n: "03", label: "Review posts" },
  { n: "04", label: "Manage the schedule" },
];

function PanelShell({ children, caption }: { children: React.ReactNode; caption: string }) {
  return (
    <div className="em-card overflow-hidden">
      <div className="flex items-center gap-2 px-5 py-3 border-b em-hairline bg-[#171512]">
        <span className="flex gap-1.5">
          <span className="w-2.5 h-2.5 rounded-full bg-[#3a352c]" />
          <span className="w-2.5 h-2.5 rounded-full bg-[#3a352c]" />
          <span className="w-2.5 h-2.5 rounded-full bg-[#f4c20d]/70" />
        </span>
        <span className="flex-1 text-center text-xs text-[#6f6656]">SocialScaleBooster workspace</span>
        <span className="w-10" />
      </div>
      <div className="p-5 sm:p-7">{children}</div>
      <p className="px-5 sm:px-7 pb-5 text-[11px] tracking-[0.14em] uppercase text-[#6f6656]">{caption}</p>
    </div>
  );
}

function PlanPanel() {
  const rows = [
    { name: "Spring opening hours", posts: "4 posts", status: "In preparation" },
    { name: "New team member intro", posts: "2 posts", status: "Draft" },
    { name: "Customer favourites", posts: "6 posts", status: "Scheduled" },
    { name: "Weekend availability", posts: "3 posts", status: "In preparation" },
  ];
  return (
    <PanelShell caption="Illustrative preview — sample campaigns">
      <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[#f4c20d] mb-4">Campaigns</p>
      <div className="space-y-3">
        {rows.map((row) => (
          <div key={row.name} className="flex items-center justify-between gap-4 rounded-xl border em-hairline bg-[#171512] px-4 py-3.5">
            <div>
              <p className="text-[#f3eee6] text-sm font-medium">{row.name}</p>
              <p className="text-xs text-[#6f6656] mt-0.5">{row.posts}</p>
            </div>
            <span className="text-[11px] px-2.5 py-1 rounded-full border border-[#3a352c] text-[#a89e8d] whitespace-nowrap">
              {row.status}
            </span>
          </div>
        ))}
      </div>
    </PanelShell>
  );
}

function OrganisePanel() {
  const cards = [
    { title: "Five quick tips for a tidy workspace", tag: "Draft", tone: "Helpful" },
    { title: "Meet the team: our newest starter", tag: "Draft", tone: "Warm" },
    { title: "This week's opening hours", tag: "Ready", tone: "Plain" },
    { title: "A thank-you to our regulars", tag: "Ready", tone: "Warm" },
    { title: "Behind the scenes: morning prep", tag: "Draft", tone: "Casual" },
    { title: "Weekend availability update", tag: "Ready", tone: "Plain" },
  ];
  return (
    <PanelShell caption="Illustrative preview — sample content library">
      <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[#f4c20d] mb-4">Content library</p>
      <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
        {cards.map((card) => (
          <div key={card.title} className="rounded-xl border em-hairline bg-[#171512] p-4">
            <p className="text-sm text-[#f3eee6] leading-snug min-h-[2.5rem]">{card.title}</p>
            <div className="flex items-center gap-2 mt-3">
              <span className="text-[11px] px-2 py-0.5 rounded-full bg-[#f4c20d]/10 text-[#f4c20d] border border-[#f4c20d]/25">{card.tag}</span>
              <span className="text-[11px] text-[#6f6656]">{card.tone}</span>
            </div>
          </div>
        ))}
      </div>
    </PanelShell>
  );
}

function ReviewPanel() {
  return (
    <PanelShell caption="Illustrative preview — sample post">
      <div className="grid md:grid-cols-5 gap-6">
        <div className="md:col-span-3 rounded-xl border em-hairline bg-[#171512] p-5">
          <div className="flex items-center justify-between mb-3">
            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[#f4c20d]">Draft post</p>
            <span className="text-[11px] px-2.5 py-1 rounded-full border border-[#f4c20d]/40 text-[#f4c20d]">In review</span>
          </div>
          <p className="text-[#f3eee6] leading-relaxed text-[15px]">
            We're open a little later this Friday — pop in after work and say hello.
            Full details on our page, and thank you as always for keeping it local.
          </p>
          <p className="text-xs text-[#6f6656] mt-4">For: Facebook Page · Prepared with the AI caption assistant, then edited by hand</p>
        </div>
        <div className="md:col-span-2 flex flex-col gap-3">
          {[
            { label: "Edit the wording", active: false },
            { label: "Approve", active: true },
            { label: "Schedule", active: false },
          ].map((action) => (
            <div
              key={action.label}
              className={`rounded-xl px-4 py-3.5 text-sm font-medium border ${
                action.active
                  ? "bg-[#f4c20d] text-[#171512] border-[#f4c20d]"
                  : "border-[#3a352c] text-[#f3eee6]"
              }`}
            >
              {action.label}
            </div>
          ))}
          <p className="text-xs leading-relaxed text-[#6f6656]">
            Scheduling stays locked until a person approves the post.
          </p>
        </div>
      </div>
    </PanelShell>
  );
}

function SchedulePanel() {
  const days = [
    { d: "Mon", items: ["Opening hours"] },
    { d: "Tue", items: [] },
    { d: "Wed", items: ["Team intro", "Tips post"] },
    { d: "Thu", items: [] },
    { d: "Fri", items: ["Late opening"] },
    { d: "Sat", items: ["Weekend update"] },
    { d: "Sun", items: [] },
  ];
  return (
    <PanelShell caption="Illustrative preview — sample week">
      <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[#f4c20d] mb-4">This week</p>
      <div className="grid grid-cols-7 gap-2">
        {days.map((day) => (
          <div key={day.d} className="rounded-xl border em-hairline bg-[#171512] p-2.5 min-h-[104px]">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-[#6f6656] mb-2">{day.d}</p>
            <div className="space-y-1.5">
              {day.items.map((item) => (
                <p key={item} className="text-[11px] leading-tight bg-[#f4c20d]/10 border border-[#f4c20d]/25 text-[#f3eee6] rounded-md px-1.5 py-1">
                  {item}
                </p>
              ))}
            </div>
          </div>
        ))}
      </div>
    </PanelShell>
  );
}

/* ─── Features ──────────────────────────────────────────────────────── */
const features = [
  {
    id: "feature-approval",
    icon: ShieldCheck,
    title: "Human approval gate",
    text: "Nothing is published on autopilot. Every post is written, checked and scheduled by a person first — the deliberate pause is the product.",
  },
  {
    id: "feature-planning",
    icon: Target,
    title: "Campaign planning",
    text: "Group posts into campaigns and plan them in one workspace, instead of scattering ideas across notes and messages.",
  },
  {
    id: "feature-library",
    icon: Library,
    title: "Organised content library",
    text: "Drafts and ready-made templates live in one place, so good content is easy to find, reuse and improve.",
  },
  {
    id: "feature-preparation",
    icon: PenLine,
    title: "Post preparation",
    text: "AI-assisted captions and hashtags give you a starting draft in seconds. You review and edit every word before it goes anywhere.",
  },
  {
    id: "feature-review",
    icon: FileCheck2,
    title: "Drafts & review",
    text: "Posts stay as drafts while you check them. Only when a post is right does it move to the schedule.",
  },
  {
    id: "feature-schedule",
    icon: CalendarDays,
    title: "Publishing schedule",
    text: "A clear calendar of what is going out and when, for the Facebook Pages you connect. Other platforms are not yet available — we say so plainly.",
  },
];

const steps = [
  { n: "01", title: "Plan", text: "Decide what the campaign needs to say, and when it matters." },
  { n: "02", title: "Organise", text: "Drafts, templates and ideas gathered in one library." },
  { n: "03", title: "Prepare & review", text: "AI helps with the first draft; a person checks every word." },
  { n: "04", title: "Approve & schedule", text: "Only approved posts join the schedule. No exceptions." },
];

/* ─── Pricing (real plans — same offer as /subscribe) ───────────────── */
const plans = [
  {
    name: "Starter",
    price: "£0",
    period: "/month",
    badge: null as string | null,
    description: "Get started with essential tools — no card required.",
    features: [
      "Up to 3 AI generations/day",
      "Caption & hashtag generator",
      "Post builder & scheduler",
      "Free marketplace templates",
      "Email support",
    ],
    cta: "Start free",
  },
  {
    name: "Pro",
    price: "£49",
    period: "/month",
    badge: "Most popular",
    description: "Unlimited AI content and internal scheduling tools. 14-day free trial.",
    features: [
      "Unlimited AI generations",
      "Post builder & scheduler",
      "Premium templates",
      "Caption & hashtag generator",
      "Email support",
    ],
    cta: "Start 14-day free trial",
  },
  {
    name: "Agency",
    price: "£149",
    period: "/month",
    badge: "Best value",
    description: "Everything in Pro — the full premium toolkit in a single plan.",
    features: [
      "Everything in Pro",
      "Unlimited AI generations",
      "Premium templates",
      "Post builder & scheduler",
      "Email support",
    ],
    cta: "Start 14-day free trial",
  },
];

const faqs = [
  {
    q: "Which platforms can I publish to?",
    a: "Facebook Pages — you connect the Pages you manage and schedule posts to them. Other platforms are not yet available, and we would rather say that plainly than promise connections that don't exist.",
  },
  {
    q: "Does SocialScaleBooster post automatically?",
    a: "No. You prepare and schedule every post yourself, and nothing is published without a person approving it first. There are no bots running your accounts in the background.",
  },
  {
    q: "How does the free trial work?",
    a: "Paid plans include a 14-day free trial. You are not charged until the trial ends — cancel before it ends if you do not want to be charged.",
  },
  {
    q: "Can I cancel at any time?",
    a: "Yes. Cancel in Settings under Plan & Billing; your paid features stay active until the end of the current billing period and you are not charged again.",
  },
  {
    q: "Who writes the posts?",
    a: "You do — with help. The AI tools draft captions and hashtags for you to review and edit, and templates give you a head start. The final wording is always yours.",
  },
];

const values = [
  {
    title: "Clarity over noise",
    text: "One calm workspace instead of five noisy tools. If a feature doesn't help you plan, approve or schedule, it doesn't belong here.",
  },
  {
    title: "People decide",
    text: "Software prepares; people approve. The most important button in SocialScaleBooster is the one a person presses to say yes.",
  },
  {
    title: "Honest by default",
    text: "Real prices on the page, platforms labelled when they're not ready yet, and no invented numbers. If it isn't true of the product, it isn't on this site.",
  },
];

/* ─── Page ──────────────────────────────────────────────────────────── */
export default function Landing() {
  const [, setLocation] = useLocation();
  const [productTab, setProductTab] = useState(0);
  const [openFaq, setOpenFaq] = useState<number | null>(0);
  const formRef = useRef<HTMLFormElement>(null);
  const [formSent, setFormSent] = useState(false);

  useEffect(() => {
    const pending = consumePendingSection();
    if (pending) {
      if (typeof pending.productTab === "number") setProductTab(pending.productTab);
      const t = setTimeout(() => {
        document.getElementById(pending.id)?.scrollIntoView();
      }, 90);
      return () => clearTimeout(t);
    }
  }, []);

  useEffect(() => {
    const onTab = (e: Event) => setProductTab((e as CustomEvent<number>).detail);
    window.addEventListener("ssb:product-tab", onTab);
    return () => window.removeEventListener("ssb:product-tab", onTab);
  }, []);

  const handleSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const data = new FormData(e.currentTarget);
    const get = (k: string) => String(data.get(k) ?? "").trim();
    const subject = encodeURIComponent(
      `${get("requestType") || "Enquiry"} — SocialScaleBooster (${get("name") || "website visitor"})`
    );
    const lines = [
      get("message"),
      "",
      `Name: ${get("name")}`,
      `Email: ${get("email")}`,
      get("company") ? `Company: ${get("company")}` : "",
      get("teamSize") ? `Team size: ${get("teamSize")}` : "",
    ].filter((l) => l !== "");
    const body = encodeURIComponent(lines.join("\n"));
    window.location.href = `mailto:hello@smartflowsystems.co.uk?subject=${subject}&body=${body}`;
    setFormSent(true);
    formRef.current?.reset();
    setTimeout(() => setFormSent(false), 5000);
  };

  const inputLabel = "block text-[11px] font-medium uppercase tracking-[0.18em] text-[#a89e8d] mb-1.5";

  return (
    <div className="em-page min-h-screen">
      <PublicHeader />

      <main id="top" className="pt-[72px]">
        {/* ── HERO ─────────────────────────────────────────────── */}
        <div className="max-w-6xl mx-auto px-4 sm:px-6 pt-16 sm:pt-24 pb-20">
          <p className="em-eyebrow mb-6">Social media planning for business teams</p>
          <h1 className="em-heading text-[2.7rem] leading-[1.05] sm:text-6xl lg:text-[4.4rem] max-w-3xl">
            Plan every campaign. <span className="em-accent-word">Approve</span> every post.
          </h1>
          <p className="mt-6 text-lg leading-relaxed max-w-2xl">
            Nothing is published until a person on your team approves it. SocialScaleBooster
            helps you plan campaigns, prepare posts with AI assistance, and keep a clear
            schedule — calmly, and in one place.
          </p>
          <div className="flex flex-col sm:flex-row gap-3 mt-9">
            <button onClick={() => scrollTo("contact")} className="em-btn-primary px-7 py-3.5 text-sm inline-flex items-center justify-center gap-2">
              Book a demo <ArrowRight className="w-4 h-4" />
            </button>
            <button onClick={() => scrollTo("product")} className="em-btn-ghost px-7 py-3.5 text-sm inline-flex items-center justify-center">
              Explore the product
            </button>
          </div>

          {/* Approval-flow preview */}
          <div className="em-card mt-14 p-5 sm:p-7">
            <div className="flex flex-wrap items-center gap-2 sm:gap-3">
              {["Draft", "Review", "Approved", "Scheduled"].map((stage, i) => (
                <span key={stage} className="inline-flex items-center gap-2 sm:gap-3">
                  <span
                    className={`inline-flex items-center gap-2 rounded-full px-3.5 py-1.5 text-xs font-medium border ${
                      i === 2
                        ? "bg-[#f4c20d] text-[#171512] border-[#f4c20d]"
                        : "border-[#3a352c] text-[#a89e8d]"
                    }`}
                  >
                    {i === 2 && <Check className="w-3.5 h-3.5" />}
                    {stage}
                  </span>
                  {i < 3 && <span className="text-[#3a352c]">→</span>}
                </span>
              ))}
              <span className="ml-auto text-[11px] tracking-[0.14em] uppercase text-[#6f6656]">
                Illustrative preview
              </span>
            </div>
            <div className="border-t em-hairline mt-5 pt-5 flex flex-col sm:flex-row sm:items-center gap-4">
              <p className="text-[#f3eee6] leading-relaxed flex-1">
                "We're open a little later this Friday — pop in after work and say hello."
              </p>
              <p className="inline-flex items-center gap-2 text-xs text-[#a89e8d]">
                <ShieldCheck className="w-4 h-4 text-[#f4c20d]" />
                Waiting for a person to approve
              </p>
            </div>
          </div>
        </div>

        {/* ── 01 PRODUCT ───────────────────────────────────────── */}
        <Section
          id="product"
          eyebrow="01 — Product"
          title={<>One workspace, from first idea to <span className="em-accent-word">approved</span> post.</>}
          intro="Four views of the same calm workflow: plan the campaign, organise the content, review the posts, and manage the schedule."
        >
          <div className="flex flex-wrap gap-2 mb-8">
            {productTabs.map((tab, i) => (
              <button
                key={tab.label}
                onClick={() => setProductTab(i)}
                className={`inline-flex items-center gap-2 rounded-full px-4 py-2.5 text-sm font-medium transition-colors ${
                  productTab === i
                    ? "bg-[#f4c20d] text-[#171512]"
                    : "border border-[#3a352c] text-[#a89e8d] hover:text-[#f3eee6] hover:border-[#f4c20d]"
                }`}
              >
                <span className={productTab === i ? "text-[#171512]/70 text-xs font-semibold" : "text-[#f4c20d] text-xs font-semibold"}>
                  {tab.n}
                </span>
                {tab.label}
              </button>
            ))}
          </div>
          {productTab === 0 && <PlanPanel />}
          {productTab === 1 && <OrganisePanel />}
          {productTab === 2 && <ReviewPanel />}
          {productTab === 3 && <SchedulePanel />}
        </Section>

        {/* ── 02 FEATURES ──────────────────────────────────────── */}
        <Section
          id="features"
          eyebrow="02 — Features"
          title={<>Everything a careful content team needs. <span className="em-accent-word">Nothing</span> it doesn't.</>}
        >
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {features.map((feature) => {
              const Icon = feature.icon;
              return (
                <article key={feature.id} id={feature.id} className="em-card p-6 scroll-mt-28">
                  <Icon className="w-6 h-6 text-[#f4c20d] mb-4" />
                  <h3 className="em-heading text-xl mb-2.5">{feature.title}</h3>
                  <p className="text-sm leading-relaxed">{feature.text}</p>
                </article>
              );
            })}
          </div>
        </Section>

        {/* ── 03 HOW IT WORKS ──────────────────────────────────── */}
        <Section
          id="how"
          eyebrow="03 — How it works"
          title={<>Four steps. One <span className="em-accent-word">deliberate</span> pause.</>}
        >
          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {steps.map((step) => (
              <div key={step.n} className="em-card p-6">
                <span className="em-font-display text-3xl text-[#f4c20d]/85">{step.n}</span>
                <h3 className="em-heading text-lg mt-3 mb-2">{step.title}</h3>
                <p className="text-sm leading-relaxed">{step.text}</p>
              </div>
            ))}
          </div>
          <blockquote className="mt-12 text-center">
            <p className="em-heading text-2xl sm:text-[2rem] leading-snug max-w-3xl mx-auto">
              "If no one on your team has said yes, <span className="em-accent-word">it doesn't go out.</span>"
            </p>
          </blockquote>
        </Section>

        {/* ── 04 PRICING ───────────────────────────────────────── */}
        <Section
          id="pricing"
          eyebrow="04 — Pricing"
          title={<>Real plans, real prices. <span className="em-accent-word">No surprises.</span></>}
          intro="Start free and scale as you grow. Paid plans include a 14-day free trial — no card charged upfront. Full plan details and secure checkout are on the pricing page."
        >
          <div className="grid md:grid-cols-3 gap-4">
            {plans.map((plan) => (
              <article
                key={plan.name}
                className={`em-card p-7 flex flex-col relative ${plan.badge === "Most popular" ? "!border-[#f4c20d]/60" : ""}`}
              >
                {plan.badge && (
                  <span className="absolute -top-3 left-6 bg-[#f4c20d] text-[#171512] text-[11px] font-bold uppercase tracking-[0.14em] px-3 py-1 rounded-full">
                    {plan.badge}
                  </span>
                )}
                <h3 className="em-heading text-2xl">{plan.name}</h3>
                <div className="flex items-end gap-1 mt-3">
                  <span className="em-heading text-4xl">{plan.price}</span>
                  <span className="text-[#6f6656] mb-1.5">{plan.period}</span>
                </div>
                <p className="text-sm mt-3 leading-relaxed">{plan.description}</p>
                <ul className="space-y-2.5 mt-6 flex-1">
                  {plan.features.map((f) => (
                    <li key={f} className="flex items-start gap-2.5 text-sm">
                      <Check className="w-4 h-4 text-[#f4c20d] flex-shrink-0 mt-0.5" />
                      <span className="text-[#d8d2c4]">{f}</span>
                    </li>
                  ))}
                </ul>
                <button
                  onClick={() => setLocation("/subscribe")}
                  className={plan.badge === "Most popular" ? "em-btn-primary w-full py-3 text-sm mt-8" : "em-btn-ghost w-full py-3 text-sm mt-8"}
                >
                  {plan.cta}
                </button>
              </article>
            ))}
          </div>
          <p className="text-sm text-[#6f6656] mt-8 text-center">
            Secured by Stripe. SSL-encrypted billing. Cancel anytime.
          </p>

          {/* FAQ */}
          <div id="faq" className="max-w-3xl mx-auto mt-16 scroll-mt-28">
            <h3 className="em-heading text-2xl mb-6 text-center">Common questions</h3>
            {faqs.map((faq, i) => {
              const isOpen = openFaq === i;
              return (
                <div key={faq.q} className="border-b em-hairline">
                  <button
                    onClick={() => setOpenFaq(isOpen ? null : i)}
                    aria-expanded={isOpen}
                    className="w-full flex items-center justify-between gap-4 py-4 text-left"
                  >
                    <span className="em-font-display text-[#f3eee6] text-lg">{faq.q}</span>
                    <ChevronDown className={`w-4 h-4 text-[#f4c20d] flex-shrink-0 transition-transform duration-300 ${isOpen ? "rotate-180" : ""}`} />
                  </button>
                  <div className="em-accordion-body" data-open={isOpen}>
                    <div className="em-accordion-inner">
                      <p className="pb-5 text-sm leading-relaxed pr-8">{faq.a}</p>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </Section>

        {/* ── 05 ABOUT ─────────────────────────────────────────── */}
        <Section
          id="about"
          eyebrow="05 — About"
          title={<>Made by <span className="em-accent-word">SmartFlow Systems.</span></>}
          intro="SocialScaleBooster is built by SmartFlow Systems, a UK software studio building practical tools for small businesses and the teams who run their marketing."
        >
          <div className="grid md:grid-cols-3 gap-4">
            {values.map((value) => (
              <article key={value.title} className="em-card p-7">
                <h3 className="em-heading text-xl mb-3">{value.title}</h3>
                <p className="text-sm leading-relaxed">{value.text}</p>
              </article>
            ))}
          </div>
        </Section>

        {/* ── 06 CONTACT ───────────────────────────────────────── */}
        <Section
          id="contact"
          eyebrow="06 — Contact"
          title={<>See it with <span className="em-accent-word">your own</span> content.</>}
        >
          <div className="grid md:grid-cols-2 gap-10 items-start">
            <div>
              <p className="leading-relaxed max-w-md">
                Tell us a little about your team and what you post. We'll show you
                SocialScaleBooster with your kind of content — and answer questions
                honestly, including the ones about what it can't do yet.
              </p>
              <div className="flex items-center gap-4 mt-8">
                <span className="w-10 h-10 rounded-xl bg-[#f4c20d]/10 border border-[#f4c20d]/25 flex items-center justify-center flex-shrink-0">
                  <Mail className="w-4 h-4 text-[#f4c20d]" />
                </span>
                <div>
                  <p className="text-[11px] uppercase tracking-[0.18em] text-[#6f6656]">Email</p>
                  <a href="mailto:hello@smartflowsystems.co.uk" className="text-[#f3eee6] text-sm font-medium hover:text-[#f4c20d] transition-colors">
                    hello@smartflowsystems.co.uk
                  </a>
                </div>
              </div>
              <p className="flex items-center gap-2 text-sm mt-8">
                <ShieldCheck className="w-4 h-4 text-[#f4c20d]" />
                No post is published without approval — including ours about you.
              </p>
            </div>

            <div className="em-card p-7">
              {formSent ? (
                <div className="flex flex-col items-center justify-center py-12 text-center">
                  <span className="w-14 h-14 rounded-full bg-[#f4c20d]/10 border border-[#f4c20d]/30 flex items-center justify-center mb-4">
                    <Check className="w-7 h-7 text-[#f4c20d]" />
                  </span>
                  <h3 className="em-heading text-xl mb-2">Your email app should open</h3>
                  <p className="text-sm leading-relaxed">
                    Your message is addressed to hello@smartflowsystems.co.uk — press send
                    in your email app and we'll be in touch.
                  </p>
                </div>
              ) : (
                <form ref={formRef} onSubmit={handleSubmit} className="space-y-5">
                  <div>
                    <label htmlFor="requestType" className={inputLabel}>Request type</label>
                    <select id="requestType" name="requestType" className="em-input">
                      <option>Book a demo</option>
                      <option>Ask a question</option>
                    </select>
                  </div>
                  <div className="grid sm:grid-cols-2 gap-5">
                    <div>
                      <label htmlFor="name" className={inputLabel}>Full name</label>
                      <input id="name" type="text" name="name" required placeholder="Your full name" className="em-input" />
                    </div>
                    <div>
                      <label htmlFor="email" className={inputLabel}>Work email</label>
                      <input id="email" type="email" name="email" required placeholder="you@company.com" className="em-input" />
                    </div>
                  </div>
                  <div className="grid sm:grid-cols-2 gap-5">
                    <div>
                      <label htmlFor="company" className={inputLabel}>Company</label>
                      <input id="company" type="text" name="company" placeholder="Company name" className="em-input" />
                    </div>
                    <div>
                      <label htmlFor="teamSize" className={inputLabel}>Team size</label>
                      <select id="teamSize" name="teamSize" className="em-input">
                        <option>Just me</option>
                        <option>2–5</option>
                        <option>6–20</option>
                        <option>21+</option>
                      </select>
                    </div>
                  </div>
                  <div>
                    <label htmlFor="message" className={inputLabel}>Message</label>
                    <textarea id="message" name="message" required rows={4} placeholder="Tell us what you post, and what you'd like to see..." className="em-input resize-none" />
                  </div>
                  <button type="submit" className="em-btn-primary w-full py-3.5 text-sm inline-flex items-center justify-center gap-2">
                    Request a demo <ArrowRight className="w-4 h-4" />
                  </button>
                  <p className="text-xs text-[#6f6656] text-center">
                    Send opens your email app, addressed to hello@smartflowsystems.co.uk.
                  </p>
                </form>
              )}
            </div>
          </div>
        </Section>
      </main>

      <PublicFooter />
    </div>
  );
}
