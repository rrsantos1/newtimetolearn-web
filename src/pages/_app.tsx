import { useEffect, useSyncExternalStore } from "react";
import { useRouter } from "next/router";
import Head from "next/head";
import Script from "next/script";
import "@/styles/globals.css";
import type { AppProps } from "next/app";
import { AuthProvider } from "@/modules/auth/contexts/AuthContext";
import { CookieNotice } from "@/components/layout/CookieNotice";
import { getAdsConsent, subscribeAdsConsent } from "@/lib/adsConsent";

const SITE_URL = "https://timetolearn.com.br";
const SITE_TITLE = "TimeToLearn | Plataforma Educacional";
const SITE_DESCRIPTION = "Crie atividades educativas interativas, acompanhe a aprendizagem e compartilhe materiais didáticos com o TimeToLearn.";

export default function App({ Component, pageProps }: AppProps) {
  const { locale, asPath, pathname } = useRouter();
  const adsConsent = useSyncExternalStore(subscribeAdsConsent, getAdsConsent, () => null);
  const currentPath = asPath.split(/[?#]/, 1)[0] ?? "/";
  const path = (currentPath.startsWith("/pt-BR") ? currentPath.slice(6) || "/" : currentPath) || "/";
  const localizedPath = locale === "pt-BR" ? `/pt-BR${path === "/" ? "" : path}` : path;
  const canonicalUrl = `${SITE_URL}${localizedPath}`;
  const publicActivityCategoryPaths = [
    "/activities/listening",
    "/activities/quiz",
    "/activities/word-search",
    "/activities/crossword",
    "/activities/multiple-choice",
    "/activities/sentence-order",
    "/activities/roulette",
    "/activities/hangman",
    "/activities/memory",
    "/activities/word-matching",
    "/activities/sentence-completion",
    "/activities/mole-hit",
  ];
  const isPublicPage =
    path === "/" ||
    path === "/about" ||
    path === "/privacy" ||
    path === "/activities" ||
    publicActivityCategoryPaths.includes(path) ||
    path === "/marketplace" ||
    (pathname === "/marketplace/[slug]" && path !== "/marketplace/purchases");

  useEffect(() => {
    document.documentElement.lang = locale ?? "en";
  }, [locale]);

  return (
    <AuthProvider>
      <Head>
        <title>{SITE_TITLE}</title>
        <meta name="description" content={SITE_DESCRIPTION} />
        <meta name="robots" content={isPublicPage ? "index, follow, max-image-preview:large" : "noindex, nofollow"} />
        <link rel="canonical" href={canonicalUrl} />
        <link rel="alternate" hrefLang="en" href={`${SITE_URL}${path}`} />
        <link rel="alternate" hrefLang="pt-BR" href={`${SITE_URL}/pt-BR${path === "/" ? "" : path}`} />
        <link rel="alternate" hrefLang="x-default" href={`${SITE_URL}${path}`} />
        <meta property="og:site_name" content="TimeToLearn" />
        <meta property="og:type" content="website" />
        <meta property="og:url" content={canonicalUrl} />
        <meta property="og:title" content={SITE_TITLE} />
        <meta property="og:description" content={SITE_DESCRIPTION} />
        <meta property="og:image" content="https://timetolearn.com.br/images/home-hero.webp" />
        <meta property="og:locale" content={locale === "pt-BR" ? "pt_BR" : "en_US"} />
        <meta name="twitter:card" content="summary_large_image" />
        <meta name="twitter:title" content={SITE_TITLE} />
        <meta name="twitter:description" content={SITE_DESCRIPTION} />
        <meta name="twitter:image" content="https://timetolearn.com.br/images/home-hero.webp" />
      </Head>
      {adsConsent === "accepted" && process.env.NEXT_PUBLIC_ADSENSE_CLIENT_ID && (
        <Script
          id="google-adsense"
          async
          strategy="afterInteractive"
          crossOrigin="anonymous"
          src={`https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${process.env.NEXT_PUBLIC_ADSENSE_CLIENT_ID}`}
        />
      )}
      <Component {...pageProps} />
      <CookieNotice />
    </AuthProvider>
  );
}
