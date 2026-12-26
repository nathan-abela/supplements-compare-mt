import { createFileRoute } from "@tanstack/react-router";

import { TextPage, TextSection } from "#/components/text-page";
import { formatDate } from "#/lib/dates";
import { PICTURE_SOURCES } from "#/lib/catalogue/images";
import { pageMeta } from "#/lib/site";
import { loadCatalogue } from "#/load-catalogue";

const TITLE = "Privacy";
/** The day this text last changed, as an ISO date. */
const UPDATED = "2026-12-24";
const NOTE = `Updated ${formatDate(UPDATED)}`;
const GITHUB_PRIVACY =
  "https://docs.github.com/en/site-policy/privacy-policies/github-general-privacy-statement";
const ISSUES = "https://github.com/nathan-abela/supplements-compare-mt/issues";
const LINK =
  "rounded-sm font-medium text-link outline-none focus-visible:ring-2 focus-visible:ring-ring";

export const Route = createFileRoute("/privacy")({
  ssr: false,
  loader: () => loadCatalogue(),
  head: () => ({
    meta: pageMeta({
      title: TITLE,
      description: "What this site collects, what stays in your browser and who else sees a visit.",
      path: "privacy/",
    }),
  }),
  staleTime: Infinity,
  pendingMinMs: 0,
  component: PrivacyPage,
  pendingComponent: PrivacyPending,
});

/** Nothing in the text waits for the catalogue, so all of it is in the prerendered page. */
function PrivacyPending(): React.ReactNode {
  return (
    <TextPage title={TITLE} note={NOTE}>
      <PrivacyText />
    </TextPage>
  );
}

function PrivacyPage(): React.ReactNode {
  return (
    <TextPage title={TITLE} note={NOTE} catalogue={Route.useLoaderData()}>
      <PrivacyText />
    </TextPage>
  );
}

function PrivacyText(): React.ReactNode {
  const sources = new Intl.ListFormat("en-GB").format(PICTURE_SOURCES);
  return (
    <>
      <TextSection title="What this site collects">
        <p>
          Nothing. It has no accounts, no forms, no analytics and no adverts, and it sets no
          cookies.
        </p>
      </TextSection>

      <TextSection title="What stays in your browser">
        <p>
          Your choice of light or dark theme is saved in your browser's local storage. It is not
          sent anywhere.
        </p>
      </TextSection>

      <TextSection title="Who else sees a visit">
        <p>
          GitHub hosts this site. It receives each page request with your IP address and the page's
          address, which includes any search and filters. GitHub logs IP addresses for security, and
          those logs are not available to this site. See{" "}
          <a href={GITHUB_PRIVACY} target="_blank" rel="noreferrer" className={LINK}>
            GitHub's privacy statement
          </a>
          .
        </p>
        <p>
          Product pictures load from where the shops keep them: {sources}. Each receives your IP
          address and browser details, as with any picture on the web. They are not told which site
          asked.
        </p>
      </TextSection>

      <TextSection title="Links to shops">
        <p>
          A link to a shop opens the shop's own site, which has its own privacy policy. The shop is
          not told that you came from here.
        </p>
      </TextSection>

      <TextSection title="Questions">
        <p>
          Open an issue{" "}
          <a href={ISSUES} target="_blank" rel="noreferrer" className={LINK}>
            on GitHub
          </a>
          . Issues are public.
        </p>
      </TextSection>
    </>
  );
}
