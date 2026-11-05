'use client';

import { Eye, Image as ImageIcon, Search, Share2, X } from 'lucide-react';
import Image from 'next/image';
import React, { useEffect, useRef, useState } from 'react';

import { Button } from '@/components/ui/button';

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
  const [isOpen, setIsOpen] = useState(false);
  const closeButtonRef = useRef<HTMLButtonElement>(null);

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

  useEffect(() => {
    if (!isOpen) {
      return;
    }

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    closeButtonRef.current?.focus();
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setIsOpen(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen]);

  return (
    <>
      <div className="rounded-xl border border-slate-200 bg-white p-4">
        <div className="mb-3 flex items-center gap-2">
          <Eye className="size-4 text-blue-600" />
          <h3 className="text-sm font-semibold text-slate-800">Xem trước kết quả chia sẻ</h3>
        </div>
        <p className="mb-3 text-xs text-slate-500">
          Xem tiêu đề, mô tả, favicon và ảnh sẽ hiển thị khi chia sẻ website.
        </p>
        <Button type="button" variant="outline" onClick={() => setIsOpen(true)} className="w-full">
          <Eye className="size-4" />
          Xem trước
        </Button>
      </div>

      {isOpen && (
        <div
          className="fixed inset-0 z-50 grid place-items-center bg-slate-950/50 p-4 backdrop-blur-[2px]"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) {
              setIsOpen(false);
            }
          }}
        >
          <section
            role="dialog"
            aria-modal="true"
            aria-labelledby="seo-preview-title"
            className="max-h-[90dvh] w-full max-w-3xl overflow-y-auto rounded-2xl border border-slate-200 bg-white p-4 shadow-2xl sm:p-6"
          >
            <div className="mb-5 flex items-center justify-between border-b border-slate-100 pb-4">
              <div>
                <h2 id="seo-preview-title" className="text-base font-bold text-slate-900">
                  Xem trước khi chia sẻ
                </h2>
                <p className="mt-1 text-xs text-slate-500">Mô phỏng Google, Facebook và Zalo</p>
              </div>
              <button
                ref={closeButtonRef}
                type="button"
                onClick={() => setIsOpen(false)}
                aria-label="Đóng xem trước"
                className="grid size-9 place-items-center rounded-lg text-slate-500 hover:bg-slate-100 hover:text-slate-900 focus-visible:ring-2 focus-visible:ring-blue-600"
              >
                <X className="size-4" />
              </button>
            </div>
            <div className="grid gap-5 md:grid-cols-2">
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
          </section>
        </div>
      )}
    </>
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
    <div className="rounded-xl border border-slate-200 bg-white p-4">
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
    <div className="rounded-xl border border-slate-200 bg-white p-4">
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
              className="h-full max-h-48 w-full object-contain"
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
