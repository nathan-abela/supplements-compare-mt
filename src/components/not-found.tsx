import { Link } from "@tanstack/react-router";

export function NotFound(): React.ReactNode {
  return (
    <main>
      <h1>Page not found</h1>
      <Link to="/">All prices</Link>
    </main>
  );
}
