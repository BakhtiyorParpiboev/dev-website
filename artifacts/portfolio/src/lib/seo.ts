import { useEffect } from "react";
import { usePreferences } from "./preferences";

const ogLocales = { en: "en_US", ko: "ko_KR", uz: "uz_UZ" };

const SITE = "Parpiboev Bakhtiyor";
const siteUrl = new URL((import.meta.env.VITE_SITE_URL as string | undefined) || "https://bakhtiyor.me").origin;

function setMeta(attr: "name" | "property", key: string, value: string) {
  let el = document.head.querySelector<HTMLMetaElement>(`meta[${attr}="${key}"]`);
  if (!el) {
    el = document.createElement("meta");
    el.setAttribute(attr, key);
    document.head.appendChild(el);
  }
  el.setAttribute("content", value);
}

export function useSeo(opts: { title: string; description: string; path?: string; noindex?: boolean; type?: string }) {
  const { language, t } = usePreferences();
  const profession = t("Software Engineer");
  const { title, description, path, noindex, type } = opts;
  useEffect(() => {
    const full = title === SITE ? `${SITE} — ${profession}` : `${title} — ${SITE}`;
    document.title = full;
    setMeta("name", "description", description);
    setMeta("name", "robots", noindex ? "noindex, nofollow" : "index, follow");
    setMeta("property", "og:title", full);
    setMeta("property", "og:description", description);
    setMeta("property", "og:locale", ogLocales[language]);
    setMeta("property", "og:type", type ?? "website");
    setMeta("name", "twitter:title", full);
    setMeta("name", "twitter:description", description);
    let link = document.head.querySelector<HTMLLinkElement>('link[rel="canonical"]');
    if (siteUrl && path !== undefined && !noindex) {
      if (!link) {
        link = document.createElement("link");
        link.rel = "canonical";
        document.head.appendChild(link);
      }
      link.href = `${siteUrl}${path}`;
      setMeta("property", "og:url", `${siteUrl}${path}`);
    } else {
      link?.remove();
      document.head.querySelector('meta[property="og:url"]')?.remove();
    }
  }, [title, description, path, noindex, type, language, profession]);
}
