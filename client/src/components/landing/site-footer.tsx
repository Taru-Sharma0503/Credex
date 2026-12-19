import { site } from "@/lib/site";

export function SiteFooter() {
  return (
    <footer className="border-t">
      <div className="mx-auto flex max-w-6xl flex-col gap-2 px-4 py-8 text-sm text-muted-foreground sm:flex-row sm:justify-between sm:px-6">
        <p>
          {site.productName} is a free tool by {site.company}. Estimates use public list prices; your actual bill may
          differ.
        </p>
        <p>{site.company} is a fictional company created for a hiring assignment.</p>
      </div>
    </footer>
  );
}
