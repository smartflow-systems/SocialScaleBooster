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

export default function Privacy() {
  return (
    <div className="em-page min-h-screen">
      <PublicHeader />
      <div className="pt-[72px]">
      <SfsContainer className="max-w-3xl mx-auto px-4 py-10">
        <Link href="/" className="inline-flex items-center gap-2 text-[#f4c20d] hover:text-[#ffd21f] transition-colors mb-8">
          <ArrowLeft className="w-4 h-4" />
          <span>Back to home</span>
        </Link>

        <h1 className="em-heading text-4xl">Privacy Policy</h1>
        <p className="text-[#6f6656] text-sm mt-2">Last updated: 28 December 2026</p>

        <Section title="1. Who we are">
          <p>
            SocialScaleBooster is provided by SmartFlow Systems. For the personal data described in this policy, we
            are the data controller. You can contact us about privacy at{" "}
            <a href="mailto:hello@smartflowsystems.co.uk" className="text-[#f4c20d] hover:underline">
              hello@smartflowsystems.co.uk
            </a>
            .
          </p>
        </Section>

        <Section title="2. What we collect">
          <Bullets
            items={[
              "Account details: your username, email address and business name, and your password (stored only as a secure hash — we never store it in plain text).",
              "If you sign in with Google: your name and email address from Google, so we can create and sign in to your account.",
              "Your content: posts, drafts, captions and scheduled posting times you create in the service.",
              "Connected accounts: when you connect a Facebook Page, we store the Page details and the access token needed to publish your posts. Tokens are stored encrypted.",
              "Client records you add: if you use the Clients feature, the names and contact details you enter for your own clients.",
              "Payment records: payments are processed by Stripe. We receive confirmation of your subscription and store your Stripe customer and subscription references and plan status. We never see or store your full card number.",
              "Usage records: for example, how many AI generations you have used, so we can apply plan limits, and technical logs needed to run and secure the service.",
            ]}
          />
        </Section>

        <Section title="3. Why we use it">
          <Bullets
            items={[
              "To provide the service: creating your account, scheduling and publishing your posts, and generating the AI content you ask for (lawful basis: performance of our contract with you).",
              "To take payment and manage subscriptions (performance of a contract, and legal obligations for accounting records).",
              "To keep the service secure, prevent misuse and fix problems (our legitimate interests).",
              "To meet legal obligations, where the law requires it.",
            ]}
          />
          <p>We do not sell your personal data, and we do not use your content to advertise to you.</p>
        </Section>

        <Section title="4. Who processes data for us">
          <p>We use a small number of providers to run the service:</p>
          <Bullets
            items={[
              "Stripe — processes card payments and manages subscriptions.",
              "Google — provides optional Google sign-in.",
              "Meta (Facebook) — connects your Facebook Pages and publishes the posts you schedule.",
              "OpenAI — generates AI text. When you use the AI tools, the text you enter (such as a caption request) is sent to OpenAI to produce the result.",
              "Our hosting and database providers — store and run the application and its data.",
            ]}
          />
          <p>
            Some of these providers are based outside the UK. Where personal data is transferred internationally, it
            is protected by the safeguards those providers offer under UK data protection law.
          </p>
        </Section>

        <Section title="5. Cookies and local storage">
          <p>
            We do not use advertising or tracking cookies. We use your browser&rsquo;s local storage to keep you
            signed in on your device. During Google sign-in we also set one short-lived cookie that protects the
            sign-in process against forgery; it is not used for tracking.
          </p>
        </Section>

        <Section title="6. How long we keep it">
          <p>
            We keep your personal data while your account is open, so the service can work. If you ask us to delete
            your account, we will delete your personal data except anything we are required to keep for legal or
            accounting reasons.
          </p>
        </Section>

        <Section title="7. Deleting your account">
          <p>
            There is no self-service delete button yet. To delete your account, email us at{" "}
            <a href="mailto:hello@smartflowsystems.co.uk" className="text-[#f4c20d] hover:underline">
              hello@smartflowsystems.co.uk
            </a>{" "}
            from the email address on your account. We will cancel any active subscription so you are not charged
            again, delete your account and the data described above, and confirm by email once it is done.
          </p>
        </Section>

        <Section title="8. Your rights">
          <p>Under UK data protection law (UK GDPR), you have the right to:</p>
          <Bullets
            items={[
              "ask for a copy of the personal data we hold about you;",
              "ask us to correct data that is wrong or incomplete;",
              "ask us to delete your data (see section 7);",
              "ask for a portable copy of data you gave us;",
              "restrict or object to some uses of your data;",
              "withdraw consent where we rely on it.",
            ]}
          />
          <p>
            To use any of these rights, email{" "}
            <a href="mailto:hello@smartflowsystems.co.uk" className="text-[#f4c20d] hover:underline">
              hello@smartflowsystems.co.uk
            </a>
            . You can also complain to the Information Commissioner&rsquo;s Office (ICO) at{" "}
            <a
              href="https://ico.org.uk"
              target="_blank"
              rel="noreferrer"
              className="text-[#f4c20d] hover:underline"
            >
              ico.org.uk
            </a>
            , though we would appreciate the chance to put things right first.
          </p>
        </Section>

        <Section title="9. Security">
          <p>
            Passwords are stored as secure hashes, access tokens for connected accounts are stored encrypted, and
            access to the service requires sign-in. No system is perfectly secure, but we take reasonable steps to
            protect your data.
          </p>
        </Section>

        <Section title="10. Changes to this policy">
          <p>
            We may update this policy from time to time. The current version will always be on this page, with the
            date it was last updated.
          </p>
        </Section>

        <p className="text-sm text-[#6f6656] mt-10">
          See also our{" "}
          <Link href="/terms" className="text-[#f4c20d] hover:underline">
            Terms of Service
          </Link>
          .
        </p>
      </SfsContainer>
      </div>
      <PublicFooter />
    </div>
  );
}
