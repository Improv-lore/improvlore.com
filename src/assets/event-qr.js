// Native <dialog> modal showing the `/t` ticket QR code for an event listing.
(function () {
  function init() {
    const dialog = document.getElementById("event-qr-dialog");
    const dataEl = document.getElementById("event-qr-data");
    if (!dialog || !dataEl) return;

    let qrMap = {};
    try {
      qrMap = JSON.parse(dataEl.textContent || "{}");
    } catch {
      return;
    }

    const titleEl = dialog.querySelector("#event-qr-dialog-title");
    const svgBox = dialog.querySelector("[data-qr-svg]");
    const linkEl = dialog.querySelector("[data-qr-link]");
    const parser = new DOMParser();

    function openForKey(key) {
      const item = qrMap[key];
      if (!item || !item.ticketSvg) return;

      dialog.classList.remove("event-type-show", "event-type-jam", "event-type-workshop");
      dialog.classList.add(`event-type-${item.type || "show"}`);

      if (titleEl) titleEl.textContent = item.title || "Ticket QR";

      if (svgBox) {
        const doc = parser.parseFromString(item.ticketSvg, "image/svg+xml");
        const svg = doc.documentElement;
        if (svg && svg.nodeName.toLowerCase() === "svg") {
          svg.setAttribute("aria-hidden", "true");
          svgBox.replaceChildren(document.importNode(svg, true));
        }
      }

      if (linkEl) {
        linkEl.href = item.ticketUrl;
        linkEl.textContent = (item.ticketUrl || "").replace(/^https?:\/\//i, "");
      }

      if (!dialog.open) {
        dialog.showModal();
      }
    }

    document.addEventListener("click", (e) => {
      const trigger = e.target.closest("[data-qr-trigger]");
      if (!trigger) return;
      e.preventDefault();
      openForKey(trigger.dataset.qrTrigger);
    });

    // Fallback light-dismiss for browsers without <dialog closedby="any"> (e.g. Safari).
    if (!("closedBy" in HTMLDialogElement.prototype)) {
      const outside = (e) => {
        const r = dialog.getBoundingClientRect();
        return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom;
      };
      let pressedOutside = false;
      dialog.addEventListener("pointerdown", (e) => {
        pressedOutside = outside(e);
      });
      dialog.addEventListener("pointerup", (e) => {
        if (pressedOutside && outside(e)) dialog.close();
      });
    }
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
