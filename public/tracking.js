(function (window, document) {
  "use strict";

  var scriptEl =
    document.currentScript ||
    document.querySelector('script[src*="tracking.js"][data-campaign]');

  if (!scriptEl) return;

  var campaignId = (scriptEl.getAttribute("data-campaign") || "").trim();
  if (!campaignId) return;

  var refTimeRaw = parseInt(scriptEl.getAttribute("data-ref-time") || "60", 10);
  var referenceTime = Number.isFinite(refTimeRaw) && refTimeRaw > 0 ? refTimeRaw : 60;
  var customCtaSelector = (scriptEl.getAttribute("data-cta-selector") || "").trim();
  var consentRequired = scriptEl.getAttribute("data-consent-required") === "true";

  var endpoint = (scriptEl.getAttribute("data-endpoint") || "").trim();
  if (!endpoint && scriptEl.src) {
    try {
      endpoint = new URL(scriptEl.src).origin + "/api/presell/events";
    } catch (e) {
      endpoint = "/api/presell/events";
    }
  }

  function randomId(prefix) {
    if (window.crypto && typeof window.crypto.randomUUID === "function") {
      return prefix + "_" + window.crypto.randomUUID().replace(/-/g, "");
    }
    return (
      prefix +
      "_" +
      Math.random().toString(36).slice(2, 10) +
      Date.now().toString(36)
    );
  }

  function hasConsent() {
    if (!consentRequired) return true;
    if (window.pandoraConsentGranted === true) return true;
    try {
      return window.localStorage.getItem("pandora_consent") === "granted";
    } catch (e) {
      return false;
    }
  }

  function getOrCreateVisitorId() {
    if (!hasConsent()) return null;
    try {
      var key = "pandora_visitor_id";
      var existing = window.localStorage.getItem(key);
      if (existing) return existing;
      var created = randomId("vis");
      window.localStorage.setItem(key, created);
      return created;
    } catch (e) {
      return randomId("vis");
    }
  }

  function getClickIdFromUrl() {
    try {
      var params = new URLSearchParams(window.location.search);
      return (
        params.get("click_id") ||
        params.get("subid") ||
        params.get("aff_sub") ||
        params.get("tid") ||
        null
      );
    } catch (e) {
      return null;
    }
  }

  function getAttributionFromPage() {
    try {
      var params = new URLSearchParams(window.location.search);
      return {
        pt_code: params.get("pt_code") || null,
        utm_source: params.get("utm_source") || null,
        utm_medium: params.get("utm_medium") || null,
        utm_campaign: params.get("utm_campaign") || null,
        utm_content: params.get("utm_content") || null,
        utm_term: params.get("utm_term") || null,
        gclid: params.get("gclid") || null,
        gbraid: params.get("gbraid") || null,
        wbraid: params.get("wbraid") || null,
        fbclid: params.get("fbclid") || null,
        referrer: document.referrer || null,
      };
    } catch (e) {
      return {};
    }
  }

  var visitId = randomId("vst");
  var clickId = getClickIdFromUrl();
  var visitorId = getOrCreateVisitorId();
  var started = false;

  var sentEvents = {};
  var activeSeconds = 0;
  var maxScroll = 0;
  var lastTickAt = Date.now();
  var exitSent = false;

  function computeStayPercentage(seconds) {
    var pct = (seconds / referenceTime) * 100;
    if (pct > 100) pct = 100;
    if (pct < 0) pct = 0;
    return Math.round(pct * 10) / 10;
  }

  function computeScrollPercentage() {
    var doc = document.documentElement;
    var body = document.body;
    var scrollTop = window.pageYOffset || doc.scrollTop || (body ? body.scrollTop : 0) || 0;
    if (scrollTop <= 0) return 0;
    var scrollHeight = Math.max(
      doc.scrollHeight || 0,
      body ? body.scrollHeight : 0
    );
    var clientHeight = window.innerHeight || doc.clientHeight || 0;
    var scrollableHeight = scrollHeight - clientHeight;
    if (scrollableHeight <= 0) return 0;
    var pct = (scrollTop / scrollableHeight) * 100;
    if (pct > 100) pct = 100;
    if (pct < 0) pct = 0;
    return Math.max(1, Math.round(pct));
  }

  function sendPayload(eventType, extraData, useBeacon) {
    if (!hasConsent()) return;
    if (!visitorId) visitorId = getOrCreateVisitorId();

    var payload = JSON.stringify({
      campaign_id: campaignId,
      click_id: clickId,
      visitor_id: visitorId,
      visit_id: visitId,
      event_type: eventType,
      time_on_page: Math.round(activeSeconds),
      stay_percentage: computeStayPercentage(activeSeconds),
      scroll_percentage: maxScroll,
      event_data: extraData || null,
    });

    if (useBeacon && navigator.sendBeacon) {
      try {
        var blob = new Blob([payload], { type: "text/plain" });
        if (navigator.sendBeacon(endpoint, blob)) return;
      } catch (e) {
        // fallback fetch
      }
    }

    try {
      window.fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: payload,
        keepalive: Boolean(useBeacon),
        mode: "cors",
        credentials: "omit",
      }).catch(function () {});
    } catch (e) {}
  }

  function sendOnce(eventType, extraData, useBeacon) {
    if (sentEvents[eventType]) return;
    sentEvents[eventType] = true;
    sendPayload(eventType, extraData, useBeacon);
  }

  function checkTimeMilestones() {
    var thresholds = [
      [10, "time_10s"],
      [30, "time_30s"],
      [60, "time_60s"],
      [120, "time_120s"],
    ];
    for (var i = 0; i < thresholds.length; i++) {
      if (activeSeconds >= thresholds[i][0]) {
        sendOnce(thresholds[i][1], null, false);
      }
    }
  }

  function checkScrollMilestones() {
    var current = computeScrollPercentage();
    if (current > maxScroll) maxScroll = current;
    var thresholds = [
      [1, "scroll_start"],
      [10, "scroll_10"],
      [25, "scroll_25"],
      [50, "scroll_50"],
      [75, "scroll_75"],
      [90, "scroll_90"],
      [100, "scroll_100"],
    ];
    for (var i = 0; i < thresholds.length; i++) {
      if (maxScroll >= thresholds[i][0]) {
        sendOnce(thresholds[i][1], null, false);
      }
    }
  }

  function isCheckoutHref(href) {
    if (!href) return false;
    var lower = href.toLowerCase();
    return (
      lower.indexOf("checkout") !== -1 ||
      lower.indexOf("pay.") !== -1 ||
      lower.indexOf("payt") !== -1 ||
      lower.indexOf("clickbank") !== -1 ||
      lower.indexOf("buygoods") !== -1 ||
      lower.indexOf("digistore24") !== -1 ||
      lower.indexOf("maxweb") !== -1 ||
      lower.indexOf("hotmart") !== -1 ||
      lower.indexOf("kiwify") !== -1 ||
      lower.indexOf("monetizze") !== -1 ||
      lower.indexOf("braip") !== -1 ||
      lower.indexOf("eduzz") !== -1 ||
      lower.indexOf("ticto") !== -1 ||
      lower.indexOf("perfectpay") !== -1 ||
      lower.indexOf("kirvano") !== -1 ||
      lower.indexOf("cakto") !== -1 ||
      lower.indexOf("cartpanda") !== -1 ||
      lower.indexOf("yampi") !== -1 ||
      lower.indexOf("greenn") !== -1 ||
      lower.indexOf("herospark") !== -1 ||
      lower.indexOf("hub.la") !== -1 ||
      lower.indexOf("b4you") !== -1 ||
      lower.indexOf("order") !== -1 ||
      lower.indexOf("/r/") !== -1 ||
      lower.indexOf("/t/") !== -1 ||
      lower.indexOf("subid=") !== -1 ||
      lower.indexOf("aff_sub=") !== -1 ||
      lower.indexOf("click_id=") !== -1
    );
  }

  function findCtaElement(target) {
    var el = target;
    while (el && el !== document && el.nodeType === 1) {
      if (el.hasAttribute && el.hasAttribute("data-pandora-cta")) return el;
      if (customCtaSelector && el.matches) {
        try {
          if (el.matches(customCtaSelector)) return el;
        } catch (e) {}
      }
      if (el.tagName === "A" && isCheckoutHref(el.getAttribute("href"))) {
        return el;
      }
      el = el.parentElement;
    }
    return null;
  }

  function startTracking() {
    if (started || !hasConsent()) return;
    started = true;
    visitorId = getOrCreateVisitorId();
    lastTickAt = Date.now();

    maxScroll = computeScrollPercentage();
    var pageAttribution = getAttributionFromPage();
    pageAttribution.url = window.location.pathname;
    sendOnce("page_view", pageAttribution, false);
    checkScrollMilestones();

    window.setInterval(function () {
      if (document.visibilityState === "hidden") {
        lastTickAt = Date.now();
        return;
      }
      var now = Date.now();
      activeSeconds += (now - lastTickAt) / 1000;
      lastTickAt = now;
      checkTimeMilestones();
    }, 1000);

    var scrollTimer = null;
    window.addEventListener(
      "scroll",
      function () {
        if (scrollTimer) return;
        scrollTimer = window.setTimeout(function () {
          scrollTimer = null;
          checkScrollMilestones();
        }, 250);
      },
      { passive: true }
    );

    // Identificação de CTAs sem interceptar nem bloquear o clique normal
    document.addEventListener(
      "click",
      function (event) {
        if (!hasConsent()) return;
        var ctaEl = findCtaElement(event.target);
        if (!ctaEl) return;

        var elementId =
          ctaEl.getAttribute("data-pandora-cta") ||
          ctaEl.id ||
          ctaEl.tagName.toLowerCase();
        var buttonText = (ctaEl.innerText || ctaEl.textContent || "")
          .trim()
          .slice(0, 120);
        var targetUrl = ctaEl.href || ctaEl.getAttribute("href") || null;

        sendPayload(
          "cta_click",
          {
            element_id: elementId,
            button_text: buttonText || null,
            target_url: targetUrl,
            clicked_at: new Date().toISOString(),
          },
          true
        );
      },
      { passive: true, capture: true }
    );

    function handleExit() {
      if (exitSent || !hasConsent()) return;
      exitSent = true;
      sendOnce("page_exit", null, true);
    }

    window.addEventListener("pagehide", handleExit);
    document.addEventListener("visibilitychange", function () {
      if (document.visibilityState === "hidden") {
        handleExit();
      }
    });
  }

  window.PandoraTracking = {
    grantConsent: function () {
      window.pandoraConsentGranted = true;
      try {
        window.localStorage.setItem("pandora_consent", "granted");
      } catch (e) {}
      startTracking();
    },
    revokeConsent: function () {
      window.pandoraConsentGranted = false;
      try {
        window.localStorage.removeItem("pandora_consent");
        window.localStorage.removeItem("pandora_visitor_id");
      } catch (e) {}
    },
  };

  if (hasConsent()) {
    startTracking();
  }
})(window, document);
