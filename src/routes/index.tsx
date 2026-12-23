import { createFileRoute } from "@tanstack/react-router";

import { Button } from "#/components/ui/button";

export const Route = createFileRoute("/")({ component: Home });

function Home() {
  return (
    <main className="mx-auto flex max-w-2xl flex-col items-start gap-4 p-8">
      <h1 className="font-heading text-2xl font-semibold">Supplement Prices Malta</h1>
      <Button variant="outline">Button</Button>
    </main>
  );
}
