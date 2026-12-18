import { matchFormat } from "./formats.js";
import { eventSlug, shortText, cardText } from "./slug.js";
import social from "./social.js";
import site from "./site.js";

const IST = { timeZone: "Asia/Kolkata" };

// Badges for recurring feed-only shows that have no catalog entry. Keyed by a
// lowercase substring of the feed title. Catalog formats own their own badges
// in formats.js; this only fills the gap for one-offs. Same pill strings as
// formats.js so they tint and read identically.
const ONE_OFF_BADGES = {
  theatresports: ["Licensed format"],
};

export default {
  formatDate(dateStr) {
    if (!dateStr) return "";
    const d = new Date(dateStr);
    return isNaN(d) ? "" : d.toLocaleDateString("en-IN", { ...IST, month: "short", day: "numeric" });
  },

  formatTime(dateStr) {
    if (!dateStr) return "";
    const d = new Date(dateStr);
    return isNaN(d) ? "" : d.toLocaleTimeString("en-IN", { ...IST, hour: "2-digit", minute: "2-digit" });
  },

  formatDay(dateStr) {
    if (!dateStr) return "";
    const d = new Date(dateStr);
    return isNaN(d) ? "" : d.toLocaleDateString("en-IN", { ...IST, weekday: "short" });
  },

  formatDayNum(dateStr) {
    if (!dateStr) return "";
    const d = new Date(dateStr);
    return isNaN(d) ? "" : d.toLocaleDateString("en-IN", { ...IST, day: "numeric" });
  },

  formatMonth(dateStr) {
    if (!dateStr) return "";
    const d = new Date(dateStr);
    return isNaN(d) ? "" : d.toLocaleDateString("en-IN", { ...IST, month: "short" });
  },

  formatDateFull(dateStr) {
    if (!dateStr) return "";
    const d = new Date(dateStr);
    return isNaN(d) ? "" : d.toLocaleDateString("en-IN", { ...IST, weekday: "long", month: "long", day: "numeric" });
  },

  formatTimeRange(startStr, endStr) {
    const start = this.formatTime(startStr);
    if (!start) return "";
    const end = this.formatTime(endStr);
    return end ? `${start} – ${end}` : start;
  },

  eventImage(ev = {}) {
    // Prefer the self-hosted format poster so the image survives the event
    // leaving the feed (feed images are hotlinked from underline.center and
    // die when the listing ages out). One-offs fall back to the feed image.
    const fmt = matchFormat(ev.title || "");
    if (fmt && fmt.image) return fmt.image;
    return ev.image_url || "";
  },

  // Google Maps URL for a venue, if we have one. Only Underline Center (our
  // home venue) is mapped; one-offs elsewhere get no link rather than a wrong
  // pin. URL lives in social.js. Matched loosely so "Underline Center,
  // Indiranagar" and any future phrasing of it still resolve.
  venueMapUrl(venue = "") {
    return /underline/i.test(venue) ? social.underlineMap : "";
  },

  // A /contact/ link that prefills the form for an enquiry about a specific
  // event/format. `reason` ("coming soon", "sold out", "on demand", ...) shapes
  // the message so the form opens on a started enquiry instead of blank. Kept
  // here so the static "Get in touch" button (event-detail) and the JS-injected
  // one (ticket-button.js) speak the same language. The contact page reads the
  // `topic`/`message` params; see contact.njk.
  contactUrl(title = "", reason = "") {
    const params = new URLSearchParams({ topic: "General Question" });
    if (title) {
      let ask;
      if (reason === "coming soon") ask = `tickets for "${title}"`;
      else if (reason === "sold out") ask = `when "${title}" runs again`;
      else if (reason === "on demand") ask = `running "${title}" for a group`;
      else ask = `"${title}"`;
      const suffix = reason ? ` (${reason})` : "";
      params.set("message", `Hi, I'd like to know about ${ask}${suffix}.`);
    }
    return "/contact/?" + params.toString();
  },

  // A /contact/ link that just preselects the "What's this about?" topic, for
  // generic CTAs (e.g. the for-teams "Enquire Now"). `topic` must match a form
  // option value exactly (see contact.njk) or the prefill is silently ignored.
  contactTopicUrl(topic = "") {
    if (!topic) return "/contact/";
    return "/contact/?" + new URLSearchParams({ topic }).toString();
  },

  eventSlug(ev = {}) {
    return eventSlug(ev);
  },

  eventPermalink(ev = {}) {
    if (ev.permalink && ev.permalink !== "/marathon/") return ev.permalink;
    const fmt = matchFormat(ev.title || "");
    if (fmt) return `/event/${fmt.slug}/`;
    if (ev.slug === "all-play-no-work-marathon" || (ev.title || "").toLowerCase() === "all play no work: 12-hour improv marathon") {
      return "/marathon/";
    }
    return `/event/${this.eventSlug(ev)}/`;
  },

  formatPermalink(fmt = {}) {
    return `/event/${fmt.slug}/`;
  },

  // Multi-day workshops carry their full schedule on the catalog format (the
  // feed only has one date). Returns the matching format's `sessions` object,
  // or null. Used to tag event cards with "+N more dates".
  eventSessions(title = "") {
    const fmt = matchFormat(title);
    return (fmt && fmt.sessions) || null;
  },

  // Keyword badges for a feed event, pulled from its matching format in
  // formats.js (the source of truth). Genuine one-offs with no format fall
  // back to ONE_OFF_BADGES below (keyed by a lowercase title substring), so a
  // recurring feed-only show can still carry a pill without a duplicate catalog
  // entry. Marathon events receive an "ALL PLAY NO WORK" pill.
  eventBadges(title = "", ev = null) {
    const rawTitle = typeof title === "string" ? title : (title?.title || "");
    const eventObj = (ev && typeof ev === "object") ? ev : (typeof title === "object" ? title : null);

    const fmt = matchFormat(rawTitle);
    let badges = (fmt && fmt.badges) ? [...fmt.badges] : [];
    if (!badges.length) {
      const t = rawTitle.toLowerCase();
      const hit = Object.keys(ONE_OFF_BADGES).find((k) => t.includes(k));
      if (hit) badges = [...ONE_OFF_BADGES[hit]];
    }

    const isMarathon =
      (eventObj && (
        (eventObj.event_starts_at && eventObj.event_starts_at.includes("2026-10-02")) ||
        (eventObj.title || "").toLowerCase().includes("all play no work") ||
        (eventObj.slug || "").toLowerCase().includes("all-play-no-work") ||
        (eventObj.tags && eventObj.tags.includes("ALL PLAY NO WORK"))
      )) ||
      rawTitle.toLowerCase().includes("all play no work");

    if (isMarathon && !badges.includes("ALL PLAY NO WORK")) {
      badges.unshift("ALL PLAY NO WORK");
    }

    return badges;
  },

  // The next N upcoming events of any type, soonest first, for the hero's
  // featured cards. Same filter as bucketedEvents (UC-or-showCustom, past and
  // undated dropped); the feed is pre-sorted but we sort again so the cap is
  // honest regardless of feed order. nextEvent is the n=1 case.
  nextEvents(events = [], showCustom = false, n = 2) {
    const now = Date.now();
    return events
      .filter(ev => {
        if (!ev.event_starts_at) return false;
        const t = new Date(ev.event_starts_at).getTime();
        return !isNaN(t) && t >= now;
      })
      .sort((a, b) => new Date(a.event_starts_at) - new Date(b.event_starts_at))
      .slice(0, n);
  },

  // Single next upcoming event, or null. Thin wrapper over nextEvents for
  // callers that only want one (kept so existing call sites don't change).
  nextEvent(events = [], showCustom = false) {
    return this.nextEvents(events, showCustom, 1)[0] || null;
  },

  // Buckets an event into "this-week", "next-week", or "later" by its start
  // date, in IST, with weeks running Monday–Sunday. Anything already past (or
  // undated) falls into "later" so it never shows above genuinely upcoming
  // events. Used to split the cluttered single grid into time sections.
  weekBucket(dateStr) {
    if (!dateStr) return "later";
    const start = new Date(dateStr);
    if (isNaN(start)) return "later";

    // Day index in IST, Monday = 0 ... Sunday = 6.
    const istNow = new Date(new Date().toLocaleString("en-US", { timeZone: "Asia/Kolkata" }));
    const istEvent = new Date(start.toLocaleString("en-US", { timeZone: "Asia/Kolkata" }));

    const dayOfWeek = (d) => (d.getDay() + 6) % 7;

    const startOfWeek = new Date(istNow);
    startOfWeek.setHours(0, 0, 0, 0);
    startOfWeek.setDate(startOfWeek.getDate() - dayOfWeek(istNow));

    const startOfNextWeek = new Date(startOfWeek);
    startOfNextWeek.setDate(startOfWeek.getDate() + 7);

    const startOfWeekAfter = new Date(startOfWeek);
    startOfWeekAfter.setDate(startOfWeek.getDate() + 14);

    if (istEvent < startOfNextWeek) return "this-week";
    if (istEvent < startOfWeekAfter) return "next-week";
    return "later";
  },

  // Single-pass grouping for the events page: filter to the shown set (UC, or
  // everything when showCustom), drop past/undated events, then bucket by
  // weekBucket. Returns the non-empty buckets in display order as
  // [{ key, label, events }]. Replaces events.njk's seven separate walks of
  // the array (one total + three counts + three renders). The t < now guard
  // here means past events are dropped outright, not mislabelled as "Coming up"
  // (weekBucket alone sends past dates to "later"); mirrors nextEvent/catalog.js.
  bucketedEvents(events = [], showCustom = false) {
    const now = Date.now();
    const order = [
      { key: "this-week", label: "This week" },
      { key: "next-week", label: "Next week" },
      { key: "later", label: "Coming up" },
    ];
    const groups = { "this-week": [], "next-week": [], later: [] };
    for (const ev of events) {
      const t = new Date(ev.event_starts_at).getTime();
      if (isNaN(t) || t < now) continue;
      groups[this.weekBucket(ev.event_starts_at)].push(ev);
    }
    return order
      .map((b) => ({ ...b, events: groups[b.key] }))
      .filter((b) => b.events.length > 0);
  },

  shortText(text, n = 140) {
    return shortText(text, n);
  },

  cardText(text, n = 260) {
    return cardText(text, n);
  },

  eventType(title = "", tags = []) {
    const fmt = matchFormat(title || "");
    if (fmt && fmt.type) return fmt.type;

    const t = (title || "").toLowerCase();
    if (t.includes("workshop")) return "workshop";
    if (t.includes("jam")) return "jam";
    if (t.includes("show")) return "show";

    const tagList = Array.isArray(tags) ? tags : [];
    if (tagList.includes("workshop")) return "workshop";
    if (tagList.includes("jam")) return "jam";
    if (tagList.includes("show")) return "show";

    return "show";
  },

  // The cadence badge for a format, if it carries one (e.g. "Every alternate
  // Wednesday", "Every Friday"). Lets a recurring night with no live feed match
  // yet show its cadence on the library card instead of "not on the calendar".
  // Matched by keyword so it never mistakes a non-cadence first badge (like
  // "Beginner friendly") for one. Returns the badge string or null.
  cadenceBadge(badges = []) {
    return (badges || []).find((b) => /\b(every|weekly|daily|alternate|wednesday|thursday|friday|saturday|sunday|monday|tuesday)\b/i.test(b)) || null;
  },

  // First N catalog entries of a given type, in catalog order. Used by the
  // home and About pages to show a curated few and defer to the Library for the
  // full set. Done here in JS because the obvious template forms misbehave in
  // this Nunjucks build: `selectattr("type","equalto",t)` runs but returns the
  // whole list unfiltered (silently, no error), and the Python-style `[:n]`
  // slice is a parse error. (`selectattr("attr")` truthiness filtering does
  // work -- see feed.njk -- it's the equality test that doesn't.)
  firstOfType(catalog = [], type = "", n = 3) {
    return catalog.filter((f) => f.type === type).slice(0, n);
  },

  workshopName(title = "") {
    return title
      .split("|")[0]
      .replace(/\bworkshop\b/i, "")
      .replace(/\s*[-–]\s*all play no work\b/i, "")
      .replace(/\ball play no work\b/i, "")
      .replace(/\bby improv ?lore\b/i, "")
      .replace(/[\s:–-]+$/, "")
      .trim() || title.trim();
  },

  // Returns contextual testimonials for an event page based on its slug and type.
  // Prioritizes: 1) exact slug match, 2) event type match ("workshop"|"jam"|"show"), 3) general audience quotes.
  testimonialsForEvent(testimonials = [], slug = "", type = "show", max = 2) {
    if (!Array.isArray(testimonials)) return [];
    const targetSlug = (slug || "").toLowerCase().replace(/^\/|\/$/g, "");
    const targetType = (type || "").toLowerCase();

    const hasTag = (t, tag) => Array.isArray(t.tags) && t.tags.some((val) => val.toLowerCase() === tag);

    const slugMatches = testimonials.filter((t) => targetSlug && hasTag(t, targetSlug));
    const typeMatches = testimonials.filter((t) => targetType && hasTag(t, targetType));
    const generalMatches = testimonials.filter((t) => !t.cast);

    const result = [];
    const seenNames = new Set();

    for (const pool of [slugMatches, typeMatches, generalMatches]) {
      for (const item of pool) {
        if (!seenNames.has(item.name)) {
          seenNames.add(item.name);
          result.push(item);
          if (result.length >= max) return result;
        }
      }
    }

    return result;
  },

  // Parses event body copy into clean, separate paragraphs.
  // Handles standard newline-separated markdown text as well as edge cases where
  // external feed scrapers strip block HTML tags without newlines.
  bodyParagraphs(text = "") {
    if (!text) return [];
    if (Array.isArray(text)) return text.map((s) => (typeof s === "string" ? s.trim() : s)).filter(Boolean);
    if (typeof text !== "string") return [text];

    // If text already has newlines, split cleanly
    if (text.includes("\n")) {
      return text.split(/\r?\n/).map((s) => s.trim()).filter(Boolean);
    }

    // Ingest fallback: if HTML was stripped without newlines or sentence spacing
    const cleaned = text
      .replace(/([.?!])([A-Z])/g, "$1\n\n$2")
      .replace(/(Schedule)(This)/g, "\n\n$1\n\n$2")
      .replace(/(\d{1,2}:\d{2}\s*(?:AM|PM|am|pm))([A-Z])/g, "$1\n\n$2")
      .replace(/\s*•\s*/g, "\n• ");

    return cleaned.split(/\r?\n/).map((s) => s.trim()).filter(Boolean);
  },

  // Validates a ticket URL for redirects (ignores empty, "tba", or retired
  // thumpn.com links), falling back to the event's own page when unscheduled.
  ticketTarget(url, fallback = "/events/") {
    if (typeof url === "string") {
      const trimmed = url.trim();
      if (
        trimmed &&
        !/^tba$/i.test(trimmed) &&
        !trimmed.includes("thumpn.com") &&
        (trimmed.startsWith("https://") || trimmed.startsWith("http://") || trimmed.startsWith("/"))
      ) {
        return trimmed;
      }
    }
    return fallback;
  },

  // Direct ticket-link redirects (`/<short>/t` and `/event/<slug>/t`) for every
  // catalog format and feed event. Upcoming occurrences take precedence over
  // past ones when deduplicating source paths; unscheduled formats fall back
  // to their canonical event page so the link never 404s.
  ticketRedirects(catalog = [], events = []) {
    const seen = new Set();
    const rows = [];
    const catalogBySlug = new Map(
      (catalog || []).filter((c) => c && c.slug).map((c) => [c.slug, c])
    );

    const addWithSlash = (path, to) => {
      if (!path || !to) return;
      const clean = path.replace(/\/+$/, "");
      for (const from of [clean, `${clean}/`]) {
        if (!seen.has(from)) {
          seen.add(from);
          rows.push({ from, to });
        }
      }
    };

    for (const fmt of catalog || []) {
      if (!fmt || !fmt.slug) continue;
      const target = this.ticketTarget(fmt.ticketUrl, this.formatPermalink(fmt));
      if (fmt.short) {
        addWithSlash(`/${fmt.short}/t`, target);
      }
      addWithSlash(`/event/${fmt.slug}/t`, target);
      if (fmt.slug === "theatresports") {
        addWithSlash("/faceoff/t", target);
      }
    }

    const now = Date.now();
    const orderedEvents = [...(events || [])].sort((a, b) => {
      const ta = new Date(a.event_starts_at).getTime();
      const tb = new Date(b.event_starts_at).getTime();
      const aUp = !isNaN(ta) && ta >= now ? 0 : 1;
      const bUp = !isNaN(tb) && tb >= now ? 0 : 1;
      if (aUp !== bUp) return aUp - bUp;
      return (ta || 0) - (tb || 0);
    });

    for (const ev of orderedEvents) {
      if (!ev || ev.permalink === "/marathon/") continue;
      const fmt = matchFormat(ev.title || "");
      const catalogEntry = fmt ? catalogBySlug.get(fmt.slug) : null;
      const permalink = this.eventPermalink(ev);
      const fallbackTarget =
        (catalogEntry && this.ticketTarget(catalogEntry.ticketUrl, "")) || permalink;
      const target = this.ticketTarget(ev.url, fallbackTarget);

      addWithSlash(`/event/${this.eventSlug(ev)}/t`, target);
      if (ev.slug) {
        addWithSlash(`/event/${ev.slug}/t`, target);
      }
      if (ev.permalink && ev.permalink !== "/") {
        addWithSlash(`${ev.permalink.replace(/\/+$/, "")}/t`, target);
      }
    }

    return rows;
  },

  // `/t` direct-purchase QR metadata for a catalog format.
  qrMetaForFormat(fmt = {}) {
    const ticketPath = fmt.short
      ? `/${fmt.short}/t`
      : `${this.formatPermalink(fmt).replace(/\/+$/, "")}/t`;
    return {
      key: fmt.slug,
      title: fmt.title,
      type: fmt.type || "show",
      ticketUrl: site.absUrl(ticketPath),
    };
  },

  // `/t` direct-purchase QR metadata for a feed event.
  // Format-backed events reuse the format's short link when available.
  qrMetaForEvent(ev = {}) {
    const fmt = matchFormat(ev.title || "");
    if (fmt) return this.qrMetaForFormat(fmt);
    const slug = this.eventSlug(ev);
    const permalink = this.eventPermalink(ev);
    return {
      key: slug,
      title: this.workshopName(ev.title || ""),
      type: this.eventType(ev.title, ev.tags),
      ticketUrl: site.absUrl(`${permalink.replace(/\/+$/, "")}/t`),
    };
  },

  // Deduplicated QR metadata list for all upcoming events on `/events/`.
  qrItemsForBuckets(buckets = []) {
    const seen = new Set();
    const items = [];
    for (const b of buckets || []) {
      for (const ev of b.events || []) {
        const meta = this.qrMetaForEvent(ev);
        if (!seen.has(meta.key)) {
          seen.add(meta.key);
          items.push(meta);
        }
      }
    }
    return items;
  },

  // Serializes an array of QR metadata items paired with pre-rendered SVGs
  // into a <script type="application/json"> safe payload.
  eventQrJson(items = [], svgMap = {}) {
    const out = {};
    for (const item of items || []) {
      if (!item || !item.key || out[item.key]) continue;
      out[item.key] = {
        ...item,
        ticketSvg: svgMap[item.ticketUrl] || "",
      };
    }
    return JSON.stringify(out).replace(/</g, "\\u003c");
  },
};
