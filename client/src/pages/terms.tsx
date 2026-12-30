import type { ReactNode } from "react";
import { Link } from "wouter";
import { ArrowLeft } from "lucide-react";
import { SfsContainer } from "@/components/sfs";
import PublicHeader from "@/components/public/PublicHeader";
import PublicFooter from "@/components/public/PublicFooter";
import "@/styles/public.css";

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="mt-8">
      <h2 className="text-[#f3eee6] font-semibold text-base mb-2">{title}</h2>
      <div className="space-y-3 text-sm text-[#a89e8d] leading-relaxed">{children}</div>
    </section>
  );
}

function Bullets({ items }: { items: string[] }) {
  return (
    <ul className="list-disc pl-5 space-y-1.5">
      {items.map((item) => (
        <li key={item}>{item}</li>
      ))}
    </ul>
  );
}

export default function Terms() {
  return (
    <div className="em-page min-h-screen">
      <PublicHeader />
      <div className="pt-[72px]">
      <SfsContainer className="max-w-3xl mx-auto px-4 py-10">
        <Link href="/" className="inline-flex items-center gap-2 text-[#f4c20d] hover:text-[#ffd21f] transition-colors mb-8">
          <ArrowLeft className="w-4 h-4" />
          <span>Back to home</span>
        </Link>

        <h1 className="em-heading text-4xl">Terms of Service</h1>
        <p className="text-[#6f6656] text-sm mt-2">Last updated: 28 December 2026</p>

        <Section title="1. Who we are">
          <p>
            SocialScaleBooster is a service provided by SmartFlow Systems (&ldquo;we&rdquo;, &ldquo;us&rdquo;).
            You can contact us at{" "}
            <a href="mailto:hello@smartflowsystems.co.uk" className="text-[#f4c20d] hover:underline">
              hello@smartflowsystems.co.uk
            </a>
            . By creating an account or using SocialScaleBooster, you agree to these terms.
          </p>
        </Section>

        <Section title="2. What the service does">
          <p>
            SocialScaleBooster helps you plan, create and schedule posts to Facebook Pages you manage, and offers
            AI-assisted tools for generating captions and hashtags. Publishing is currently available for Facebook
            Pages only; other platforms are not yet available. Some features are offered on paid plans only, as
            described on our pricing page.
          </p>
        </Section>

        <Section title="3. Your account">
          <Bullets
            items={[
              "You must give accurate information when you sign up and keep your account details up to date.",
              "You are responsible for keeping your password safe and for everything that happens under your account.",
              "You must only connect social media accounts and Pages that you own or are authorised to manage.",
              "Tell us promptly if you think your account has been accessed without your permission.",
            ]}
          />
        </Section>

        <Section title="4. Acceptable use">
          <p>You agree not to use SocialScaleBooster to:</p>
          <Bullets
            items={[
              "post content that is unlawful, defamatory, misleading, infringing or otherwise in breach of any applicable law or regulation;",
              "send spam or unsolicited bulk messages;",
              "break the terms or policies of Facebook, Meta or any other platform you connect;",
              "attempt to gain unauthorised access to the service, other accounts, or our systems;",
              "copy, resell or misuse the service except as these terms allow.",
            ]}
          />
          <p>
            You are responsible for the content you create, schedule and publish through the service, including
            making sure you have the rights to use it. We may suspend or close accounts that break these terms.
          </p>
        </Section>

        <Section title="5. AI-generated content">
          <p>
            The AI tools produce draft suggestions (for example captions and hashtags). AI output can be inaccurate
            or unsuitable, and it is provided for you to review and edit. You are responsible for checking anything
            the AI generates before you publish it. We do not guarantee that AI-generated content is accurate,
            original or suitable for any particular purpose.
          </p>
        </Section>

        <Section title="6. Plans, trials and payment">
          <Bullets
            items={[
              "Paid plans are billed in advance through Stripe, our payment provider. Card payments are processed by Stripe; we do not see or store your full card number.",
              "Where a free trial is offered, you will not be charged until the trial ends. Cancel before the trial ends if you do not want to be charged.",
              "Plan prices are shown on our pricing page. If we change a price, we will update that page before the change applies to your next billing period.",
              "If a payment fails, we may suspend the paid features on your account until payment is made.",
            ]}
          />
        </Section>

        <Section title="7. Cancelling">
          <p>
            You can cancel a paid plan at any time in Settings, under Plan &amp; Billing. Cancellation takes effect
            at the end of the current billing period: your paid features stay active until then, and you will not be
            charged again after that period ends. Except where the law requires otherwise, we do not offer refunds
            for part-used billing periods.
          </p>
        </Section>

        <Section title="8. Availability and changes to the service">
          <p>
            We aim to keep SocialScaleBooster available and working well, but we provide it &ldquo;as is&rdquo; and
            do not guarantee it will be uninterrupted or error-free. We may add, change or remove features, and we
            may carry out maintenance, sometimes without notice where urgent work is needed.
          </p>
        </Section>

        <Section title="9. Our liability">
          <p>
            Nothing in these terms excludes or limits liability that cannot be excluded or limited under the law of
            England and Wales, including liability for death or personal injury caused by negligence, or for fraud.
            Subject to that, we are not liable for indirect or consequential losses, such as loss of profits, loss of
            business or loss of social media reach or engagement. Our total liability to you for any claim arising
            from the service is limited to the total amount you paid us for the service in the 12 months before the
            claim arose.
          </p>
        </Section>

        <Section title="10. Changes to these terms">
          <p>
            We may update these terms from time to time. The current version will always be on this page, with the
            date it was last updated. If you continue to use the service after a change takes effect, you are
            agreeing to the updated terms.
          </p>
        </Section>

        <Section title="11. Governing law">
          <p>
            These terms are governed by the law of England and Wales, and any disputes will be dealt with by the
            courts of England and Wales.
          </p>
        </Section>

        <p className="text-sm text-[#6f6656] mt-10">
          See also our{" "}
          <Link href="/privacy" className="text-[#f4c20d] hover:underline">
            Privacy Policy
          </Link>
          .
        </p>
      </SfsContainer>
      </div>
      <PublicFooter />
    </div>
  );
}
