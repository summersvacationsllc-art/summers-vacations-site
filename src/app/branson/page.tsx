import BransonGuideClient from "./BransonGuideClient";

/**
 * /branson (mybransonapp.com redirects here). The interactive guide is a client
 * component that renders only "Loading…" on the server, so this server component
 * adds a crawlable overview. It is visually hidden (sr-only) so the guest
 * experience in the browser is unchanged.
 */
export default function BransonPage() {
  return (
    <>
      <section className="sr-only" aria-label="About the Branson Live Guide">
        <h1>Branson Live Guide by Summers Vacations</h1>
        <p>
          The Branson Live Guide is a free live guest guidebook from Summers
          Vacations. It covers Branson shows, dining, Table Rock Lake fishing
          reports, golf, family attractions, and an interactive map of Branson,
          plus Summers Vacations family stays you can book directly.
        </p>
      </section>
      <BransonGuideClient />
    </>
  );
}
