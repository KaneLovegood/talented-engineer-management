'use client';

import { Globe, Image as ImageIcon, Layers, Search, Share2 } from 'lucide-react';
import Image from 'next/image';
import React, { useState } from 'react';

import { cn } from '@/lib/utils';

import { type SystemConfig } from '../types/system-config.types';

interface SeoPreviewCardProps {
  formState: SystemConfig;
}

type PreviewTab = 'ALL' | 'GOOGLE' | 'SOCIAL';

function resolvePreviewUrl(value: string | undefined, base: string, fallback: string) {
  try {
    return new URL(value?.trim() || fallback, base).toString();
  } catch {
    return new URL(fallback, 'https://kstn.fit.iuh.edu.vn').toString();
  }
}

export function SeoPreviewCard({ formState }: SeoPreviewCardProps) {
  const [activeTab, setActiveTab] = useState<PreviewTab>('ALL');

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
      {/* View Switcher Header */}
      <div className="flex flex-col gap-3 rounded-2xl border border-slate-200/90 bg-white p-4 shadow-xs sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-2.5">
          <div className="grid size-8 place-items-center rounded-lg bg-blue-50 text-blue-600">
            <Globe className="size-4" />
          </div>
          <div>
            <h3 className="text-xs font-bold tracking-tight text-slate-800 uppercase">
              Xem trước hiển thị
            </h3>
            <p className="text-[11px] text-slate-500">Mô phỏng kết quả tìm kiếm và chia sẻ</p>
          </div>
        </div>

        {/* Segmented Controls */}
        <div className="flex items-center gap-1 rounded-xl border border-slate-200 bg-slate-50 p-1">
          <button
            type="button"
            onClick={() => setActiveTab('ALL')}
            className={cn(
              'flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-[11px] font-semibold transition-all',
              activeTab === 'ALL'
                ? 'bg-white text-blue-600 shadow-2xs'
                : 'text-slate-500 hover:text-slate-800',
            )}
          >
            <Layers className="size-3" />
            <span>Tất cả</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('GOOGLE')}
            className={cn(
              'flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-[11px] font-semibold transition-all',
              activeTab === 'GOOGLE'
                ? 'bg-white text-blue-600 shadow-2xs'
                : 'text-slate-500 hover:text-slate-800',
            )}
          >
            <Search className="size-3" />
            <span>Google</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('SOCIAL')}
            className={cn(
              'flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-[11px] font-semibold transition-all',
              activeTab === 'SOCIAL'
                ? 'bg-white text-blue-600 shadow-2xs'
                : 'text-slate-500 hover:text-slate-800',
            )}
          >
            <Share2 className="size-3" />
            <span>Mạng xã hội</span>
          </button>
        </div>
      </div>

      {/* Google SERP Preview Card */}
      {(activeTab === 'ALL' || activeTab === 'GOOGLE') && (
        <SearchPreview
          key={faviconUrl}
          displayDomain={displayDomain}
          displayUrl={displayUrl}
          displayTitle={displayTitle}
          displayDesc={displayDesc}
          faviconUrl={faviconUrl}
        />
      )}

      {/* Social Media Card Preview */}
      {(activeTab === 'ALL' || activeTab === 'SOCIAL') && (
        <SocialPreview
          key={socialImageUrl}
          displayDomain={displayDomain}
          displayOgTitle={displayOgTitle}
          displayOgDesc={displayOgDesc}
          imageUrl={socialImageUrl}
        />
      )}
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
    <div className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-xs transition-all hover:border-slate-300">
      {/* Top Header Tag */}
      <div className="mb-4 flex items-center justify-between border-b border-slate-100 pb-3">
        <div className="flex items-center gap-2">
          <div className="grid size-6 place-items-center rounded-md bg-blue-50 text-blue-600">
            <Search className="size-3.5" />
          </div>
          <span className="text-xs font-bold tracking-wider text-slate-700 uppercase">
            Google Search Preview
          </span>
        </div>
        <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[10px] font-semibold text-slate-600">
          Google SERP
        </span>
      </div>

      {/* Google Result Canvas */}
      <div className="rounded-xl border border-slate-100 bg-[#fcfdfe] p-4 text-left shadow-2xs">
        {/* Favicon & Breadcrumb */}
        <div className="flex items-center gap-2.5 text-xs text-[#202124]">
          <div className="flex size-7 shrink-0 items-center justify-center rounded-full bg-white shadow-2xs ring-1 ring-slate-200/80">
            {faviconError ? (
              <span className="text-[11px] font-bold text-slate-500">G</span>
            ) : (
              <Image
                src={faviconUrl}
                alt=""
                width={18}
                height={18}
                unoptimized
                className="size-4.5 rounded-full object-contain"
                onError={() => setFaviconError(true)}
              />
            )}
          </div>
          <div className="min-w-0 flex-1">
            <p className="truncate text-xs font-medium text-[#202124]">{displayDomain}</p>
            <p className="truncate text-[11px] text-[#4d5156]">{displayUrl}</p>
          </div>
        </div>

        {/* Google Blue Link Title */}
        <h4 className="mt-2 line-clamp-2 cursor-pointer text-[17px] leading-snug font-medium text-[#1a0dab] hover:underline">
          {displayTitle}
        </h4>

        {/* Google Snippet Description */}
        <p className="mt-1.5 line-clamp-3 text-xs leading-relaxed text-[#4d5156]">{displayDesc}</p>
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
    <div className="overflow-hidden rounded-2xl border border-slate-200/90 bg-white shadow-xs transition-all hover:border-slate-300">
      {/* Top Header Tag */}
      <div className="flex items-center justify-between border-b border-slate-100 bg-slate-50/60 px-5 py-3">
        <div className="flex items-center gap-2">
          <div className="grid size-6 place-items-center rounded-md bg-indigo-50 text-indigo-600">
            <Share2 className="size-3.5" />
          </div>
          <span className="text-xs font-bold tracking-wider text-slate-700 uppercase">
            Social Card Preview (Facebook / Zalo)
          </span>
        </div>
        <span className="rounded-full bg-indigo-50 px-2.5 py-0.5 text-[10px] font-semibold text-indigo-600">
          Open Graph
        </span>
      </div>

      {/* Social Card Frame */}
      <div className="p-4">
        <div className="overflow-hidden rounded-xl border border-slate-200/80 bg-white shadow-2xs">
          {/* 1.91:1 Aspect Ratio Banner with Ambient Backdrop */}
          <div className="relative flex aspect-[1.91/1] w-full items-center justify-center overflow-hidden bg-slate-100/90">
            {!imgError ? (
              <>
                {/* Ambient blur backdrop to soften non-full-bleed images */}
                <Image
                  src={imageUrl}
                  alt=""
                  fill
                  unoptimized
                  className="scale-125 object-cover opacity-25 blur-xl"
                  aria-hidden="true"
                />
                {/* Foreground sharp image with padding so logos are never clipped */}
                <Image
                  src={imageUrl}
                  alt="OG Preview"
                  fill
                  unoptimized
                  className="relative z-10 object-contain p-4 transition-transform duration-300"
                  onError={() => setImgError(true)}
                />
              </>
            ) : (
              <div className="flex flex-col items-center gap-1.5 text-slate-400">
                <ImageIcon className="size-8" />
                <span className="text-[11px] font-medium">Chưa có ảnh đại diện (1200x630)</span>
              </div>
            )}
          </div>

          {/* Social Meta Content Box */}
          <div className="border-t border-slate-100 bg-[#f0f2f5]/90 p-3.5 text-left">
            <p className="text-[11px] font-semibold tracking-wider text-slate-500 uppercase">
              {displayDomain}
            </p>
            <h5 className="mt-1 line-clamp-2 text-sm leading-snug font-bold text-slate-900">
              {displayOgTitle}
            </h5>
            <p className="mt-1 line-clamp-2 text-xs leading-relaxed text-slate-600">
              {displayOgDesc}
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
