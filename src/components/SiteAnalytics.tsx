"use client";

import { Analytics, type BeforeSendEvent } from "@vercel/analytics/next";

// Vercel Web Analytics on Hobby has no user-agent breakdown, but it does
// break pageviews down by utm_source. So each pageview is tagged here before
// it is sent, and the dashboard's UTM Source panel splits the traffic:
//   claude — the Claude desktop app's browser pane (its user agent says Claude/…)
//   agent  — any automated browser (Playwright, Puppeteer, Antigravity's
//            browser agent…): navigator.webdriver, or headless Chrome
//   owner  — a browser JJ has marked as his own by opening any page with
//            ?analytics=owner (?analytics=reset unmarks it)
// Everyone else is untouched, and a link's own utm_source is never replaced.
// Agents that only fetch HTML never run this script, so they never count.

const OWNER_KEY = "analytics:owner";

function ownerFlag(): boolean {
  try {
    const param = new URLSearchParams(window.location.search).get("analytics");
    if (param === "owner") localStorage.setItem(OWNER_KEY, "1");
    if (param === "reset") localStorage.removeItem(OWNER_KEY);
    return localStorage.getItem(OWNER_KEY) === "1";
  } catch {
    return false;
  }
}

function visitorTag(): string | null {
  const owner = ownerFlag(); // first, so ?analytics= is always applied
  const ua = navigator.userAgent;
  if (/\bClaude\//.test(ua)) return "claude";
  if (navigator.webdriver || /HeadlessChrome/.test(ua)) return "agent";
  return owner ? "owner" : null;
}

export function tagVisit(event: BeforeSendEvent): BeforeSendEvent {
  const url = new URL(event.url);
  url.searchParams.delete("analytics");
  const tag = visitorTag();
  if (tag && !url.searchParams.has("utm_source")) url.searchParams.set("utm_source", tag);
  return { ...event, url: url.toString() };
}

export function SiteAnalytics() {
  return (
    <>
      <Analytics beforeSend={tagVisit} />
    </>
  );
}
