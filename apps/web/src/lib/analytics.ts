type GtagCommand = [command: string, ...arguments_: unknown[]];

declare global {
  interface Window {
    dataLayer?: GtagCommand[];
    gtag?: (...arguments_: GtagCommand) => void;
  }
}

const measurementId = import.meta.env.VITE_GA4_MEASUREMENT_ID?.trim() || "G-84D9H84QDV";
let initialized = false;
let lastPageLocation = "";

function initializeAnalytics(): boolean {
  if (!import.meta.env.PROD || typeof window === "undefined" || !measurementId) {
    return false;
  }
  if (!/^G-[A-Z0-9]+$/.test(measurementId)) {
    console.error("VITE_GA4_MEASUREMENT_ID must be a valid GA4 measurement ID.");
    return false;
  }
  if (initialized) return true;

  window.dataLayer = window.dataLayer ?? [];
  window.gtag = (...arguments_) => window.dataLayer?.push(arguments_);

  const script = document.createElement("script");
  script.async = true;
  script.src = `https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(measurementId)}`;
  script.onerror = () => console.error("Failed to load the Google Analytics script.");
  document.head.appendChild(script);

  window.gtag("js", new Date());
  window.gtag("config", measurementId, { send_page_view: false });
  initialized = true;
  return true;
}

export function trackPageView(route: string): void {
  if (!initializeAnalytics()) return;

  const pageUrl = new URL(window.location.href);
  pageUrl.pathname = route === "/" ? "/" : `${route.replace(/\/+$/, "")}/`;
  pageUrl.hash = "";
  const pageLocation = pageUrl.toString();
  if (pageLocation === lastPageLocation) return;

  lastPageLocation = pageLocation;
  window.gtag?.("event", "page_view", {
    page_title: document.title,
    page_location: pageLocation,
    page_path: `${pageUrl.pathname}${pageUrl.search}`,
  });
}

export function trackEvent(name: string, parameters: Record<string, string | number | boolean> = {}): void {
  if (!initializeAnalytics()) return;
  window.gtag?.("event", name, parameters);
}
