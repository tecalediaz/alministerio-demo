"use client";

import { useId } from "react";
import type { SocialNetwork } from "@/lib/social-account-doc/schema";

/** Logos cuadrados con esquinas redondeadas (misma base visual que la ficha de cuenta). */

export function InstagramTablaLogo({ className = "" }: { className?: string }) {
  const gid = useId().replace(/:/g, "");
  return (
    <svg className={className} viewBox="0 0 40 40" aria-hidden>
      <defs>
        <linearGradient id={`ig-sp-${gid}`} x1="0" y1="40" x2="40" y2="0" gradientUnits="userSpaceOnUse">
          <stop stopColor="#f09433" />
          <stop offset=".25" stopColor="#e6683c" />
          <stop offset=".5" stopColor="#dc2743" />
          <stop offset=".75" stopColor="#cc2366" />
          <stop offset="1" stopColor="#bc1888" />
        </linearGradient>
      </defs>
      <rect width="40" height="40" rx="10" fill={`url(#ig-sp-${gid})`} />
      <circle cx="20" cy="20" r="7" stroke="white" strokeWidth="2.8" fill="none" />
      <circle cx="29" cy="11" r="2" fill="white" />
    </svg>
  );
}

export function FacebookTablaLogo({ className = "" }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 40 40" aria-hidden>
      <rect width="40" height="40" rx="10" fill="#1877f2" />
      <path
        d="M26.5 14H23c-.6 0-1 .4-1 1v3h4.5l-.6 4H22v10h-4V22H15v-4h3v-3c0-3.3 2-5 5-5h3.5v4Z"
        fill="white"
      />
    </svg>
  );
}

export function XTablaLogo({ className = "" }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 40 40" aria-hidden>
      <rect width="40" height="40" rx="10" fill="#000" />
      <path
        d="M22.7 18.4 29.5 11h-1.6L22 17.5 17.5 11H12l7.1 10.4L12 29h1.6l6.2-7.2L24.5 29H30L22.7 18.4Zm-2.2 2.5-.7-1L13.6 12.1h2.4l4.6 6.5.7 1 5.9 8.4h-2.4l-4.8-6.9-.5-.2Z"
        fill="#fff"
      />
    </svg>
  );
}

export function TikTokTablaLogo({ className = "" }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 40 40" aria-hidden>
      <rect width="40" height="40" rx="10" fill="#010101" />
      <path
        d="M28 16.4a7.4 7.4 0 0 1-4.3-1.4v6.5A6.5 6.5 0 1 1 17.2 15v3.5a3 3 0 1 0 3 3V9h3.5c0 .4 0 .8.1 1.2a4.3 4.3 0 0 0 4.2 3.7v2.5Z"
        fill="white"
      />
    </svg>
  );
}

export function SocialPlatformLogo({
  platform,
  className = "size-6",
}: {
  platform: SocialNetwork["platform"];
  className?: string;
}) {
  switch (platform) {
    case "INSTAGRAM":
      return <InstagramTablaLogo className={className} />;
    case "FACEBOOK":
      return <FacebookTablaLogo className={className} />;
    case "X":
      return <XTablaLogo className={className} />;
    case "TIKTOK":
      return <TikTokTablaLogo className={className} />;
    default:
      return null;
  }
}
