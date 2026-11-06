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
    <div className="space-y-6 lg:sticky lg:top-24">
      <SearchPreview
        key={faviconUrl}
        displayDomain={displayDomain}
        displayUrl={displayUrl}
        displayTitle={displayTitle}
        displayDesc={displayDesc}
        faviconUrl={faviconUrl}
      />
      <SocialPreview
        key={socialImageUrl}
        displayDomain={displayDomain}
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
    <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
      <div className="mb-3.5 flex items-center justify-between border-b border-slate-100 pb-3">
        <div className="flex min-w-0 items-center gap-2">
          <Search className="size-4 text-blue-600" />
          <h3 className="min-w-0 truncate text-xs font-bold tracking-wider whitespace-nowrap text-slate-700 uppercase">
            Google Search Preview
          </h3>
        </div>
        <span className="rounded-md bg-slate-100 px-2 py-0.5 text-[10px] font-semibold text-slate-600">
          Mô phỏng
        </span>
      </div>

      <div className="rounded-xl border border-slate-100 bg-[#f8f9fa] p-4 text-left">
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
              width={24}
              height={24}
              unoptimized
              className="size-6 shrink-0 rounded-full object-contain"
              onError={() => setFaviconError(true)}
            />
          )}
          <div className="min-w-0 flex-1">
            <p className="truncate text-[12px] font-medium text-[#202124]">{displayDomain}</p>
            <p className="truncate text-[11px] text-[#4d5156]">{displayUrl}</p>
          </div>
        </div>

        {/* Google title */}
        <h4 className="mt-1.5 line-clamp-1 cursor-pointer text-base font-medium text-[#1a0dab] hover:underline">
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
  displayOgTitle,
  displayOgDesc,
  imageUrl,
}: {
  displayDomain: string;
  displayOgTitle: string;
  displayOgDesc: string;
  imageUrl: string;
}) {
  const [imgError, setImgError] = useState(false);

  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
      <div className="mb-3.5 flex items-center justify-between border-b border-slate-100 pb-3">
        <div className="flex min-w-0 items-center gap-2">
          <Share2 className="size-4 text-indigo-600" />
          <h3 className="min-w-0 truncate text-xs font-bold tracking-wider whitespace-nowrap text-slate-700 uppercase">
            Social Card Preview (Facebook / Zalo)
          </h3>
        </div>
        <span className="rounded-md bg-slate-100 px-2 py-0.5 text-[10px] font-semibold text-slate-600">
          Mô phỏng
        </span>
      </div>

      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xs">
        {/* Image banner */}
        <div className="relative flex h-40 w-full items-center justify-center overflow-hidden bg-slate-100 sm:h-48">
          {!imgError ? (
            <Image
              src={imageUrl}
              alt="OG Preview"
              width={640}
              height={336}
              unoptimized
              className="h-full max-h-48 w-full object-cover"
              onError={() => setImgError(true)}
            />
          ) : (
            <div className="flex flex-col items-center gap-1.5 text-slate-400">
              <ImageIcon className="size-8" />
              <span className="text-[11px] font-medium">Chưa có ảnh đại diện (1200x630)</span>
            </div>
          )}
        </div>

        {/* Card meta text */}
        <div className="border-t border-slate-100 bg-[#f0f2f5] p-3 text-left">
          <p className="text-[10px] font-semibold tracking-wider text-slate-500 uppercase">
            {displayDomain}
          </p>
          <h5 className="mt-0.5 line-clamp-1 text-xs font-bold text-slate-900">{displayOgTitle}</h5>
          <p className="mt-0.5 line-clamp-2 text-[11px] text-slate-600">{displayOgDesc}</p>
        </div>
      </div>
    </div>
  );
}
