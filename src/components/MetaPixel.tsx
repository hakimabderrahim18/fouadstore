"use client";

import React, { useEffect, useState, useRef } from "react";
import Script from "next/script";
import { usePathname } from "next/navigation";

interface MetaPixelProps {
  initialPixelId?: string;
}

export default function MetaPixel({ initialPixelId = "" }: MetaPixelProps) {
  const pathname = usePathname();
  const [pixelId, setPixelId] = useState<string>(initialPixelId);
  const initializedRef = useRef<string>("");

  const isAdminRoute = pathname?.startsWith("/admin");

  useEffect(() => {
    let active = true;
    fetch("/api/settings")
      .then((res) => res.json())
      .then((data) => {
        if (active && data?.metaPixelId) {
          setPixelId(String(data.metaPixelId).trim());
        }
      })
      .catch(() => {
        // Silent fallback to initialPixelId
      });

    return () => {
      active = false;
    };
  }, []);

  // Track PageView on route changes (only on public storefront)
  useEffect(() => {
    if (!pixelId || isAdminRoute) return;
    if (typeof window !== "undefined" && typeof window.fbq === "function") {
      if (initializedRef.current !== pixelId) {
        window.fbq("init", pixelId);
        initializedRef.current = pixelId;
      }
      window.fbq("track", "PageView");
    }
  }, [pathname, pixelId, isAdminRoute]);

  if (!pixelId || isAdminRoute) {
    return null;
  }

  return (
    <>
      <Script
        id="meta-pixel-script"
        strategy="afterInteractive"
        dangerouslySetInnerHTML={{
          __html: `
            !function(f,b,e,v,n,t,s)
            {if(f.fbq)return;n=f.fbq=function(){n.callMethod?
            n.callMethod.apply(n,arguments):n.queue.push(arguments)};
            if(!f._fbq)f._fbq=n;n.push=n;n.loaded=!0;n.version='2.0';
            n.queue=[];t=b.createElement(e);t.async=!0;
            t.src=v;s=b.getElementsByTagName(e)[0];
            s.parentNode.insertBefore(t,s)}(window, document,'script',
            'https://connect.facebook.net/en_US/fbevents.js');
            fbq('init', '${pixelId.replace(/[^0-9A-Za-z_-]/g, "")}');
            fbq('track', 'PageView');
          `,
        }}
      />
      <noscript>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          height="1"
          width="1"
          style={{ display: "none" }}
          src={`https://www.facebook.com/tr?id=${encodeURIComponent(
            pixelId
          )}&ev=PageView&noscript=1`}
          alt=""
        />
      </noscript>
    </>
  );
}
