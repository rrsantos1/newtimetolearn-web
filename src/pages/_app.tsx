import { useEffect } from "react";
import { useRouter } from "next/router";
import Script from "next/script";
import "@/styles/globals.css";
import type { AppProps } from "next/app";
import { AuthProvider } from "@/modules/auth/contexts/AuthContext";
import { CookieNotice } from "@/components/layout/CookieNotice";

export default function App({ Component, pageProps }: AppProps) {
  const { locale } = useRouter();

  useEffect(() => {
    document.documentElement.lang = locale ?? "pt-BR";
  }, [locale]);

  return (
    <AuthProvider>
      {process.env.NEXT_PUBLIC_ADSENSE_CLIENT_ID && (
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
