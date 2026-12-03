import { SiteFooter } from "@/components/site/SiteFooter";
import { SiteNav } from "@/components/site/SiteNav";

export function LegalPage({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="site">
      <SiteNav />
      <main className="site-section legal">
        <h1>{title}</h1>
        <p className="notice notice-error">
          Draft for a demo. This has not been reviewed by a lawyer and must be replaced before NemaGo takes real customers.
        </p>
        {children}
      </main>
      <SiteFooter />
    </div>
  );
}
