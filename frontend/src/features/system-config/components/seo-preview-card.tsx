'use client';

import { Image as ImageIcon, Search, Share2 } from 'lucide-react';
import Image from 'next/image';
import React, { useState } from 'react';

import { type SystemConfig } from '../types/system-config.types';

interface SeoPreviewCardProps {
  formState: SystemConfig;
}

function resolvePreviewUrl(value: string | undefined, base: string, fallback: string) {
  try {
    return new URL(value?.trim() || fallback, base).toString();
  } catch {
    return new URL(fallback, 'https://kstn.fit.iuh.edu.vn').toString();
  }
}

export function SeoPreviewCard({ formState }: SeoPreviewCardProps) {
  const displayTitle = formState.metaTitle?.trim() ? formState.metaTitle : formState.systemName;
  const displayDesc =
    (formState.metaDescription?.trim() ? formState.metaDescription : '') ||
    'Cổng thông tin tuyển sinh và quản lý chương trình đào tạo Kỹ sư Tài năng (KSTN) - IUH.';
  const displayOgTitle = formState.ogTitle || displayTitle;
  const displayOgDesc = formState.ogDescription || displayDesc;
  const displayUrl = formState.canonicalUrl?.trim()
    ? formState.canonicalUrl
    : 'https://kstn.fit.iuh.edu.vn';
  const displayDomain = displayUrl.replace(/^https?:\/\//, '').split('/')[0];
  const publicBaseUrl = process.env.NEXT_PUBLIC_APP_URL || 'https://kstn.fit.iuh.edu.vn';
  const faviconUrl = resolvePreviewUrl(formState.faviconUrl, publicBaseUrl, '/favicon.ico');
  const socialImageUrl = resolvePreviewUrl(formState.ogImageUrl, publicBaseUrl, '/login/logo.webp');

  return (
    <div className="space-y-4 lg:sticky lg:top-24">
      {/* 1. Google Search Live Preview */}
      <SearchPreview
        key={faviconUrl}
        displayDomain={displayDomain}
        displayUrl={displayUrl}
        displayTitle={displayTitle}
        displayDesc={displayDesc}
        faviconUrl={faviconUrl}
      />

      {/* 2. Social Media Card Preview (Zalo / Chat / Facebook) */}
      <SocialPreview
        key={socialImageUrl}
        displayDomain={displayDomain}
        displayUrl={displayUrl}
        displayOgTitle={displayOgTitle}
        displayOgDesc={displayOgDesc}
        imageUrl={socialImageUrl}
      />
    </div>
  );
}

function SearchPreview({
  displayDomain,
  displayUrl,
  displayTitle,
  displayDesc,
  faviconUrl,
}: {
  displayDomain: string;
  displayUrl: string;
  displayTitle: string;
  displayDesc: string;
  faviconUrl: string;
}) {
  const [faviconError, setFaviconError] = useState(false);

  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-4.5 shadow-xs">
      <div className="mb-3 flex items-center justify-between border-b border-slate-100 pb-2.5">
        <div className="flex items-center gap-2">
          <Search className="size-4 text-blue-600" />
          <h3 className="text-xs font-bold tracking-wider text-slate-700 uppercase">
            Google Search Preview
          </h3>
        </div>
        <span className="rounded-md bg-slate-100 px-2 py-0.5 text-[10px] font-semibold text-slate-600">
          Mô phỏng
        </span>
      </div>

      <div className="rounded-xl border border-slate-100 bg-[#f8f9fa] p-3.5 text-left">
        {/* Google snippet url/breadcrumb */}
        <div className="flex items-center gap-2 text-xs text-[#202124]">
          {faviconError ? (
            <div className="grid size-6 shrink-0 place-items-center rounded-full bg-slate-200 text-[10px] font-bold text-slate-600">
              G
            </div>
          ) : (
            <Image
              src={faviconUrl}
              alt=""
              width={22}
              height={22}
              unoptimized
              className="size-5.5 shrink-0 rounded-full object-contain"
              onError={() => setFaviconError(true)}
            />
          )}
          <div className="min-w-0 flex-1">
            <p className="truncate text-[12px] font-medium text-[#202124]">{displayDomain}</p>
            <p className="truncate text-[11px] text-[#4d5156]">{displayUrl}</p>
          </div>
        </div>

        {/* Google title */}
        <h4 className="mt-1.5 line-clamp-1 cursor-pointer text-[15px] font-medium text-[#1a0dab] hover:underline">
          {displayTitle}
        </h4>

        {/* Google snippet description */}
        <p className="mt-1 line-clamp-2 text-xs leading-relaxed text-[#4d5156]">{displayDesc}</p>
      </div>
    </div>
  );
}

function SocialPreview({
  displayDomain,
  displayUrl,
  displayOgTitle,
  displayOgDesc,
  imageUrl,
}: {
  displayDomain: string;
  displayUrl: string;
  displayOgTitle: string;
  displayOgDesc: string;
  imageUrl: string;
}) {
  const [fallbackUsed, setFallbackUsed] = useState(false);
  const [imgError, setImgError] = useState(false);
  const effectiveImageUrl = fallbackUsed ? '/login/logo.webp' : imageUrl;

  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-4.5 shadow-xs">
      <div className="mb-3 flex items-center justify-between border-b border-slate-100 pb-2.5">
        <div className="flex items-center gap-2">
          <Share2 className="size-4 text-indigo-600" />
          <h3 className="text-xs font-bold tracking-wider text-slate-700 uppercase">
            Tin nhắn & Mạng xã hội (Zalo / Chat)
          </h3>
        </div>
        <span className="rounded-md bg-slate-100 px-2 py-0.5 text-[10px] font-semibold text-slate-600">
          Mô phỏng
        </span>
      </div>

      {/* Chat Bubble Container (Zalo / Messenger style) */}
      <div className="rounded-2xl border border-[#d2e4f8] bg-[#eef5fc] p-3.5 text-left shadow-2xs">
        {/* Link URL */}
        <p className="truncate text-xs font-normal text-[#1a66cc]">{displayUrl}</p>

        {/* Compact Media Snippet Card */}
        <div className="mt-2.5 flex items-center gap-3">
          {/* Square Thumbnail */}
          <div className="relative size-14 shrink-0 overflow-hidden rounded-xl border border-blue-100/80 bg-white shadow-2xs">
            {!imgError ? (
              <Image
                src={effectiveImageUrl}
                alt="OG Preview"
                fill
                unoptimized
                className="object-contain p-1"
                onError={() => {
                  if (!fallbackUsed && !effectiveImageUrl.endsWith('/login/logo.webp')) {
                    setFallbackUsed(true);
                  } else {
                    setImgError(true);
                  }
                }}
              />
            ) : (
              <div className="flex h-full w-full items-center justify-center text-slate-400">
                <ImageIcon className="size-5" />
              </div>
            )}
          </div>

          {/* Text Content */}
          <div className="min-w-0 flex-1 space-y-0.5">
            <h5 className="line-clamp-1 text-[13px] leading-snug font-bold text-slate-900">
              {displayOgTitle}
            </h5>
            <p className="line-clamp-1 text-xs leading-snug text-slate-500">{displayOgDesc}</p>
            <p className="truncate text-xs font-normal text-[#1a66cc]">{displayDomain}</p>
          </div>
        </div>

        {/* Timestamp */}
        <div className="mt-2 text-[10px] font-medium text-slate-400">12:22</div>
      </div>
    </div>
  );
}
