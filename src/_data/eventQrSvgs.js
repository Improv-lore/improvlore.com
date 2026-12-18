import QRCode from "qrcode";
import formats from "./formats.js";
import getEvents from "./events.js";
import filters from "./filters.js";

// Pre-renders SVG QR codes once per build for every catalog format's and feed
// event's `/t` ticket redirect URL, keyed by URL.
export default async function () {
  const events = await getEvents();
  const urls = new Set();

  for (const fmt of formats) {
    urls.add(filters.qrMetaForFormat(fmt).ticketUrl);
  }

  for (const ev of events || []) {
    if (!ev || ev.permalink === "/marathon/") continue;
    urls.add(filters.qrMetaForEvent(ev).ticketUrl);
  }

  const svgs = {};
  await Promise.all(
    Array.from(urls).map(async (url) => {
      svgs[url] = await QRCode.toString(url, {
        type: "svg",
        margin: 2,
        errorCorrectionLevel: "M",
        color: { dark: "#111827", light: "#ffffff" },
      });
    })
  );

  return svgs;
}
