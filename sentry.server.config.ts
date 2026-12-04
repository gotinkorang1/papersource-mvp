import * as Sentry from "@sentry/nextjs";

// Server-side performance tracing runs inside Vercel Functions and counts
// towards the hosting plan's CPU allowance, so sample it lightly and cap it
// even if SENTRY_TRACES_SAMPLE_RATE is set higher. Errors are always captured
// in full; this only limits performance traces.
const MAX_SERVER_TRACES_SAMPLE_RATE = 0.02;
const configuredRate = Number(process.env.SENTRY_TRACES_SAMPLE_RATE ?? "0.01");

Sentry.init({
  dsn: process.env.SENTRY_DSN,
  enabled: Boolean(process.env.SENTRY_DSN),
  tracesSampleRate: Number.isFinite(configuredRate)
    ? Math.min(Math.max(configuredRate, 0), MAX_SERVER_TRACES_SAMPLE_RATE)
    : 0.01,
  sendDefaultPii: false,
});
