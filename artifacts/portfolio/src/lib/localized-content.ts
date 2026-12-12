import type { Content, Profile } from "@workspace/api-client-react";
import type { Language } from "./preferences";
import { publishedTranslations } from "./content-translations";

function translateSource(source: string, language: Language, override?: string) {
  if (language === "en") return source;
  return override?.trim() || publishedTranslations[source.trim()]?.[language] || source;
}

export function localizeContent(content: Content, language: Language): Content {
  if (language === "en") return content;
  const locale = content.translations?.[language];
  const tags = locale?.tags ?? content.tags.map((tag) => translateSource(tag, language));
  const wasExample = content.tags.some((tag) => tag.toLowerCase() === "example") || /example/i.test(content.title);
  return {
    ...content,
    title: translateSource(content.title, language, locale?.title),
    summary: translateSource(content.summary, language, locale?.summary),
    body: translateSource(content.body, language, locale?.body),
    tags: wasExample && !tags.some((tag) => tag.toLowerCase() === "example") ? [...tags, "Example"] : tags,
  };
}

export function localizeProfile(profile: Profile | undefined, language: Language): Profile | undefined {
  if (!profile || language === "en") return profile;
  const locale = profile.translations?.[language];
  return {
    ...profile,
    headline: translateSource(profile.headline, language, locale?.headline),
    intro: translateSource(profile.intro, language, locale?.intro),
    about: translateSource(profile.about, language, locale?.about),
    focusTitle: translateSource(profile.focusTitle, language, locale?.focusTitle),
    focusDescription: translateSource(profile.focusDescription, language, locale?.focusDescription),
    resumeUrl: locale?.resumeUrl || profile.resumeUrl,
    portfolioUrl: locale?.portfolioUrl || profile.portfolioUrl,
  };
}
