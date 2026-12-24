# Portable static publishing

The application processes media and subtitles in the browser. The static build emits only the four application files and a Cloudflare-compatible _headers file. The latter is generated from the same policy as vercel.json. The restrictive CSP disallows outbound connections; telemetry and session replay are not included.

Run:

    node --test tests/caption.test.cjs tests/build-web.test.mjs

The output folder is web-dist. The build refuses unexpected entries instead of silently publishing unrelated files. Use a clean trusted checkout. Cloudflare Workers Static Assets and Pages support the generated _headers syntax for static responses; custom Worker or server responses need their own policy. Vercel uses vercel.json. GitLab CI configuration is provided for an optional mirror; it has not run on GitLab.

References:
- https://developers.cloudflare.com/workers/static-assets/headers/
- https://docs.sentry.io/platforms/javascript/session-replay/privacy/
- https://supabase.com/docs/guides/api/securing-your-api

Privacy decision: no hosted document database, user media upload or third-party telemetry is needed for this local-first editor. The policy applies to this static release, not every future server-based feature.
