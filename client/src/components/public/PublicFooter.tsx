import { Link } from "wouter";
import { SsbLogo, goToSection } from "./PublicHeader";
import "@/styles/public.css";

export default function PublicFooter() {
  const year = new Date().getFullYear();

  const explore: { label: string; id: string }[] = [
    { label: "Product", id: "product" },
    { label: "Features", id: "features" },
    { label: "How it works", id: "how" },
    { label: "Pricing", id: "pricing" },
    { label: "About", id: "about" },
    { label: "Contact", id: "contact" },
  ];

  return (
    <footer className="border-t em-hairline bg-[#141210]">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 py-14">
        <div className="grid gap-10 md:grid-cols-[1.4fr_1fr_1fr_1fr]">
          <div>
            <SsbLogo />
            <p className="text-sm leading-relaxed mt-5 max-w-xs">
              Social media planning and content management for businesses — with human
              approval before anything is published.
            </p>
          </div>

          <nav aria-label="Explore">
            <p className="em-eyebrow mb-4">Explore</p>
            <ul className="space-y-2.5 text-sm">
              {explore.map((item) => (
                <li key={item.id}>
                  <button onClick={() => goToSection(item.id)} className="hover:text-[#f3eee6] transition-colors">
                    {item.label}
                  </button>
                </li>
              ))}
            </ul>
          </nav>

          <nav aria-label="Account">
            <p className="em-eyebrow mb-4">Account</p>
            <ul className="space-y-2.5 text-sm">
              <li>
                <Link href="/login" className="hover:text-[#f3eee6] transition-colors">Sign in</Link>
              </li>
              <li>
                <Link href="/subscribe" className="hover:text-[#f3eee6] transition-colors">Pricing plans</Link>
              </li>
              <li>
                <a href="mailto:hello@smartflowsystems.co.uk" className="hover:text-[#f3eee6] transition-colors">
                  hello@smartflowsystems.co.uk
                </a>
              </li>
            </ul>
          </nav>

          <nav aria-label="Legal">
            <p className="em-eyebrow mb-4">Legal</p>
            <ul className="space-y-2.5 text-sm">
              <li>
                <Link href="/privacy" className="hover:text-[#f3eee6] transition-colors">Privacy Policy</Link>
              </li>
              <li>
                <Link href="/terms" className="hover:text-[#f3eee6] transition-colors">Terms of Service</Link>
              </li>
            </ul>
          </nav>
        </div>

        <div className="border-t em-hairline mt-12 pt-6 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-[#6f6656]">
          <p>© {year} SmartFlow Systems</p>
          <p className="tracking-[0.18em] uppercase">Product interfaces shown are illustrative</p>
        </div>
      </div>
    </footer>
  );
}
