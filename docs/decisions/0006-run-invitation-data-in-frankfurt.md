# Run invitation data in Frankfurt

Vercel runs the API in Frankfurt and Neon hosts Postgres in the same region. This keeps stored account and invitation data in the EU and avoids cross-region database calls. Static pages still use Vercel’s global network.

Preview databases stay separate from production. The API uses pooled connections. Migrations use a direct connection and verify the target and pending files under a lock. Schema changes must remain compatible with the running deployment until the next release.

Local development and tests use PGlite. The local outbox captures account emails so a developer can exercise confirmation and recovery without production credentials.
