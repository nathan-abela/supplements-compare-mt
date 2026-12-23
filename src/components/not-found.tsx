import { Link } from "@tanstack/react-router";

export function NotFound(): React.ReactNode {
  return (
    <main className="mx-auto flex max-w-2xl flex-col items-start gap-4 p-8">
      <h1 className="font-heading text-2xl font-semibold">Page not found</h1>
      <Link to="/" className="underline underline-offset-4">
        All prices
      </Link>
    </main>
  );
}
