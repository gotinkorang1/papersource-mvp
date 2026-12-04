import type { MetadataRoute } from "next";
import { SITE_URL } from "@/lib/seo";

/**
 * Crawlers that fetch a lot of pages but send no shoppers: SEO-tool indexes and
 * AI training scrapers. Turning them away keeps the site inside the hosting
 * plan's compute allowance. Search engines and AI search assistants that link
 * back to the shop (OAI-SearchBot, ChatGPT-User, PerplexityBot, Claude-SearchBot)
 * stay allowed. Well-behaved bots honour this; the Vercel firewall handles the
 * rest.
 */
const BLOCKED_CRAWLERS = [
  "AhrefsBot",
  "SemrushBot",
  "MJ12bot",
  "DotBot",
  "BLEXBot",
  "DataForSeoBot",
  "PetalBot",
  "Barkrowler",
  "serpstatbot",
  "GPTBot",
  "CCBot",
  "Bytespider",
  "ClaudeBot",
  "anthropic-ai",
  "meta-externalagent",
  "Diffbot",
  "omgili",
  "ImagesiftBot",
] as const;

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      {
        userAgent: "*",
        allow: ["/"],
        // Transactional, personal, and query-driven pages should never become
        // crawl targets. They can create duplicate URLs or expose session state.
        disallow: [
          "/admin/",
          "/account/",
          "/checkout/",
          "/cart",
          "/quote",
          "/request-quote",
          "/search",
          "/login",
          "/api/",
          // Catalogue view toggles duplicate the same listing (and are
          // noindex); each variant costs a server render.
          "/*?*view=",
          // Legacy paths from the previous host are gone and should not be
          // revisited by crawlers.
          "/cgi-bin/",
        ],
      },
      { userAgent: [...BLOCKED_CRAWLERS], disallow: ["/"] },
    ],
    sitemap: `${SITE_URL}/sitemap.xml`,
    host: SITE_URL,
  };
}
