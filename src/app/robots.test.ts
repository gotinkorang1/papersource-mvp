import { describe, expect, it } from "vitest";
import robots from "./robots";
import { SITE_URL } from "@/lib/seo";

describe("robots", () => {
  it("publishes the canonical sitemap and protects private application areas", () => {
    const policy = robots();
    const rules = Array.isArray(policy.rules) ? policy.rules : [policy.rules];

    expect(policy.sitemap).toBe(`${SITE_URL}/sitemap.xml`);
    expect(policy.host).toBe(SITE_URL);
    expect(rules[0]).toEqual(expect.objectContaining({
      userAgent: "*",
      allow: ["/"],
      disallow: expect.arrayContaining(["/admin/", "/account/", "/checkout/", "/api/", "/cgi-bin/", "/*?*view="]),
    }));
  });

  it("turns away compute-heavy crawlers but keeps search engines and AI search assistants", () => {
    const rules = robots().rules;
    const blocked = (Array.isArray(rules) ? rules : [rules]).find((rule) => rule.userAgent !== "*");
    const agents = [blocked?.userAgent].flat();

    expect(blocked?.disallow).toEqual(["/"]);
    expect(agents).toEqual(expect.arrayContaining(["AhrefsBot", "SemrushBot", "GPTBot", "CCBot", "Bytespider"]));
    for (const allowed of ["Googlebot", "Bingbot", "OAI-SearchBot", "ChatGPT-User", "PerplexityBot", "Claude-SearchBot"]) {
      expect(agents).not.toContain(allowed);
    }
  });
});
