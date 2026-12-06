'use client';

import { ArrowUpRight, MapPin } from 'lucide-react';
import {
  AnimatePresence,
  motion,
  useReducedMotion,
  useScroll,
  useSpring,
  useTransform,
} from 'motion/react';
import Image from 'next/image';
import { useRef, useState } from 'react';

import {
  IUH_CAMPUS_GALLERY,
  IUH_CARE_TRAITS,
  IUH_CREDENTIAL_STATS,
  IUH_OFFICIAL_FANPAGE_URL,
  IUH_OFFICIAL_WEBSITE_URL,
} from '../data/iuh-profile';

const EASE_OUT_EXPO = [0.22, 1, 0.36, 1] as const;

type PillarTabId = 'vision' | 'mission' | 'care';

interface PillarTab {
  id: PillarTabId;
  label: string;
}

const PILLAR_TABS: PillarTab[] = [
  { id: 'vision', label: 'Tầm nhìn 2030' },
  { id: 'mission', label: 'Sứ mạng' },
  { id: 'care', label: 'Triết lý CARE' },
];

export function UniversityIntroSection() {
  const [activeTab, setActiveTab] = useState<PillarTabId>('vision');
  const heroPhotoRef = useRef<HTMLDivElement>(null);
  const prefersReducedMotion = useReducedMotion();

  const { scrollYProgress } = useScroll({
    target: heroPhotoRef,
    offset: ['start end', 'center center'],
  });

  const photoScale = useSpring(useTransform(scrollYProgress, [0, 1], [0.975, 1]), {
    stiffness: 150,
    damping: 26,
  });

  return (
    <section
      id="ve-iuh"
      aria-labelledby="iuh-intro-title"
      className="mx-auto max-w-[1160px] scroll-mt-24 px-4 pb-20 sm:px-6 lg:px-8 lg:pb-28"
    >
      <div style={{ borderColor: 'var(--lp-divider)' }} className="border-t pt-14 lg:pt-20">
        {/* Asymmetric Editorial Spread: Official IUH Story + High-Res Atrium Emblem Photo */}
        <div className="grid grid-cols-1 items-start gap-10 lg:grid-cols-12 lg:gap-12">
          <div className="lg:col-span-5">
            <p className="text-xs font-semibold tracking-[0.06em] text-(--lp-accent-text) uppercase">
              Trường Đại học Công nghiệp TP.HCM · Bộ Công Thương
            </p>
            <h2
              id="iuh-intro-title"
              className="mt-3 font-[family-name:var(--font-hanken)] text-2xl leading-tight font-bold tracking-[-0.025em] text-balance text-(--lp-fg) sm:text-3xl lg:text-[34px]"
            >
              70 năm kiến tạo nền tảng kỹ thuật và đổi mới ứng dụng
            </h2>
            <p className="mt-4 text-[15px] leading-relaxed text-(--lp-fg-muted)">
              Khởi nguồn từ{' '}
              <strong className="font-semibold text-(--lp-fg)">Trường Huấn nghiệp Gò Vấp</strong>{' '}
              (11/11/1956) và chính thức nâng cấp thành{' '}
              <strong className="font-semibold text-(--lp-fg)">
                Trường Đại học Công nghiệp TP.HCM (IUH)
              </strong>{' '}
              ngày 24/12/2004, Nhà trường kiên định phương châm{' '}
              <em className="font-[family-name:var(--font-editorial-serif),Georgia,serif] text-(--lp-fg) not-italic">
                “Đổi mới tư duy, làm giàu thêm đời sống tri thức và kinh tế”
              </em>
              , khẳng định vị thế trung tâm đào tạo đa ngành và nghiên cứu ứng dụng hàng đầu cả
              nước.
            </p>

            {/* Hairline Editorial Tab Switcher for Vision / Mission / CARE */}
            <div className="mt-7">
              <div
                role="tablist"
                aria-label="Định hướng chiến lược của IUH"
                style={{ borderColor: 'var(--lp-divider)' }}
                className="flex flex-wrap gap-5 border-b"
              >
                {PILLAR_TABS.map((tab) => {
                  const isActive = activeTab === tab.id;
                  return (
                    <button
                      key={tab.id}
                      id={`iuh-tab-${tab.id}`}
                      type="button"
                      role="tab"
                      aria-selected={isActive}
                      aria-controls={`iuh-panel-${tab.id}`}
                      onClick={() => setActiveTab(tab.id)}
                      className={`relative cursor-pointer pb-3 text-sm font-semibold transition-colors focus-visible:ring-2 focus-visible:ring-(--lp-accent) focus-visible:outline-none ${
                        isActive
                          ? 'text-(--lp-accent-text)'
                          : 'text-(--lp-fg-muted) hover:text-(--lp-fg)'
                      }`}
                    >
                      {tab.label}
                      {isActive ? (
                        <motion.span
                          layoutId="iuh-pillar-underline"
                          transition={{ type: 'spring', stiffness: 360, damping: 32 }}
                          className="absolute right-0 -bottom-px left-0 h-[2px] rounded-full bg-(--lp-accent)"
                        />
                      ) : null}
                    </button>
                  );
                })}
              </div>

              <div className="mt-5 min-h-[144px]">
                <AnimatePresence mode="wait">
                  {activeTab === 'vision' ? (
                    <motion.div
                      key="vision"
                      id="iuh-panel-vision"
                      role="tabpanel"
                      aria-labelledby="iuh-tab-vision"
                      initial={prefersReducedMotion ? false : { opacity: 0, y: 6 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={prefersReducedMotion ? undefined : { opacity: 0, y: -4 }}
                      transition={{ duration: 0.24, ease: EASE_OUT_EXPO }}
                    >
                      <blockquote className="font-[family-name:var(--font-editorial-serif),Georgia,serif] text-[19px] leading-relaxed font-medium text-(--lp-fg) italic sm:text-[21px]">
                        “Trở thành Trường đại học hàng đầu của Việt Nam, tiên phong trong lĩnh vực
                        giáo dục và nghiên cứu ứng dụng, chuyển giao công nghệ và đổi mới sáng tạo.”
                      </blockquote>
                      <p className="mt-2.5 text-sm leading-relaxed text-(--lp-fg-muted)">
                        Hướng tới nhóm 10 đại học tốt nhất Việt Nam, gắn chặt chương trình đào tạo
                        với thực tiễn công nghiệp và doanh nghiệp.
                      </p>
                    </motion.div>
                  ) : null}

                  {activeTab === 'mission' ? (
                    <motion.div
                      key="mission"
                      id="iuh-panel-mission"
                      role="tabpanel"
                      aria-labelledby="iuh-tab-mission"
                      initial={prefersReducedMotion ? false : { opacity: 0, y: 6 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={prefersReducedMotion ? undefined : { opacity: 0, y: -4 }}
                      transition={{ duration: 0.24, ease: EASE_OUT_EXPO }}
                    >
                      <blockquote className="font-[family-name:var(--font-editorial-serif),Georgia,serif] text-[19px] leading-relaxed font-medium text-(--lp-fg) italic sm:text-[21px]">
                        “Cung cấp nguồn nhân lực chất lượng cao, có năng lực, phẩm chất và hội nhập
                        quốc tế nhằm đóng góp cho sự phát triển kinh tế – xã hội của đất nước.”
                      </blockquote>
                      <p className="mt-2.5 text-sm leading-relaxed text-(--lp-fg-muted)">
                        Trang bị vững nền tảng chuyên môn, ngoại ngữ, công nghệ và tác phong chuyên
                        nghiệp để sinh viên thích ứng toàn cầu.
                      </p>
                    </motion.div>
                  ) : null}

                  {activeTab === 'care' ? (
                    <motion.div
                      key="care"
                      id="iuh-panel-care"
                      role="tabpanel"
                      aria-labelledby="iuh-tab-care"
                      initial={prefersReducedMotion ? false : { opacity: 0, y: 6 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={prefersReducedMotion ? undefined : { opacity: 0, y: -4 }}
                      transition={{ duration: 0.24, ease: EASE_OUT_EXPO }}
                      className="grid grid-cols-1 gap-x-5 gap-y-3.5 sm:grid-cols-2"
                    >
                      {IUH_CARE_TRAITS.map((trait) => (
                        <div key={trait.letter} className="flex items-start gap-2.5">
                          <span className="mt-0.5 flex size-6 shrink-0 items-center justify-center rounded-full bg-(--lp-accent-soft) text-xs font-bold text-(--lp-accent-soft-fg)">
                            {trait.letter}
                          </span>
                          <div>
                            <p className="text-sm font-semibold text-(--lp-fg)">{trait.title}</p>
                            <p className="mt-0.5 text-xs leading-relaxed text-(--lp-fg-muted)">
                              {trait.detail}
                            </p>
                          </div>
                        </div>
                      ))}
                    </motion.div>
                  ) : null}
                </AnimatePresence>
              </div>
            </div>

            <div className="mt-6 flex flex-wrap items-center gap-x-6 gap-y-2.5">
              <a
                href={IUH_OFFICIAL_WEBSITE_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="group inline-flex items-center gap-1.5 rounded-sm text-sm font-semibold text-(--lp-accent-text) transition-opacity hover:opacity-85 focus-visible:ring-2 focus-visible:ring-(--lp-accent) focus-visible:outline-none"
              >
                Cổng thông tin chính thức iuh.edu.vn
                <ArrowUpRight
                  className="size-4 transition-transform duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5"
                  aria-hidden="true"
                />
              </a>
              <a
                href={IUH_OFFICIAL_FANPAGE_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="group inline-flex items-center gap-1.5 rounded-sm text-sm font-semibold text-(--lp-accent-text) transition-opacity hover:opacity-85 focus-visible:ring-2 focus-visible:ring-(--lp-accent) focus-visible:outline-none"
              >
                Fanpage chính thức IUH
                <ArrowUpRight
                  className="size-4 transition-transform duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5"
                  aria-hidden="true"
                />
              </a>
            </div>
          </div>

          {/* Right High-Resolution Real IUH Atrium Photo (IMG_2494) */}
          <div ref={heroPhotoRef} className="lg:col-span-7">
            <motion.figure
              initial={prefersReducedMotion ? false : { opacity: 0, y: 18 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.2 }}
              transition={{ duration: 0.6, ease: EASE_OUT_EXPO }}
              className="group"
            >
              <motion.div
                style={
                  prefersReducedMotion
                    ? { boxShadow: 'var(--lp-card-shadow), 0 0 0 1px var(--lp-ring)' }
                    : {
                        scale: photoScale,
                        boxShadow: 'var(--lp-card-shadow), 0 0 0 1px var(--lp-ring)',
                      }
                }
                className="overflow-hidden rounded-[22px] bg-(--lp-surface-soft) sm:rounded-[26px]"
              >
                <Image
                  src="/landing/iuh-emblem-atrium.webp"
                  alt="Biểu tượng IUH đặt trước sảnh kính xanh hiện đại tại cơ sở chính Trường Đại học Công nghiệp TP.HCM"
                  width={1600}
                  height={1200}
                  sizes="(max-width: 1024px) 100vw, 640px"
                  style={{ filter: 'var(--lp-photo-filter)' }}
                  className="block aspect-[4/3] w-full object-cover transition-transform duration-700 ease-out group-hover:scale-[1.025]"
                />
              </motion.div>

              <figcaption className="mt-3.5 flex flex-col gap-1.5 text-xs text-(--lp-fg-muted) sm:flex-row sm:flex-wrap sm:items-center sm:justify-between">
                <span className="inline-flex items-center gap-1.5 font-medium text-(--lp-fg)">
                  <MapPin
                    className="size-3.5 shrink-0 text-(--lp-accent-text)"
                    aria-hidden="true"
                  />
                  Trụ sở chính: 12 Nguyễn Văn Bảo, P. Hạnh Thông (P.4), Q. Gò Vấp, TP.HCM
                </span>
                <span className="text-(--lp-fg-subtle)">Phân hiệu Quảng Ngãi: 938 Quang Trung</span>
              </figcaption>
            </motion.figure>
          </div>
        </div>

        {/* Typographic Institutional Credentials Strip (Zero Heavy Cards) */}
        <ul
          aria-label="Các dấu ấn và kiểm định của IUH"
          style={{ borderColor: 'var(--lp-divider)' }}
          className="mt-12 grid grid-cols-2 gap-x-6 gap-y-7 border-y py-8 lg:mt-14 lg:grid-cols-4 lg:gap-x-8"
        >
          {IUH_CREDENTIAL_STATS.map((stat, index) => (
            <motion.li
              key={stat.label}
              initial={prefersReducedMotion ? false : { opacity: 0, y: 12 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.35 }}
              transition={{ duration: 0.45, delay: index * 0.06, ease: EASE_OUT_EXPO }}
              style={{ borderColor: 'var(--lp-divider)' }}
              className={index > 0 ? 'lg:border-l lg:pl-7' : ''}
            >
              <p className="font-[family-name:var(--font-hanken)] text-2xl font-bold tracking-[-0.03em] text-(--lp-accent-text) tabular-nums sm:text-[30px]">
                {stat.value}
              </p>
              <p className="mt-1.5 text-sm font-semibold text-(--lp-fg)">{stat.label}</p>
              <p className="mt-0.5 text-xs leading-relaxed text-(--lp-fg-muted)">{stat.sublabel}</p>
            </motion.li>
          ))}
        </ul>

        {/* 4-Frame Real IUH Campus Photography Filmstrip (Crisp Native/Oversampled Sizing) */}
        <div className="mt-10 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:mt-12 lg:grid-cols-4">
          {IUH_CAMPUS_GALLERY.map((photo, index) => (
            <motion.figure
              key={photo.src}
              initial={prefersReducedMotion ? false : { opacity: 0, y: 14 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.25 }}
              transition={{ duration: 0.48, delay: index * 0.06, ease: EASE_OUT_EXPO }}
              className="group"
            >
              <div
                style={{ boxShadow: 'var(--lp-item-shadow), 0 0 0 1px var(--lp-ring)' }}
                className="overflow-hidden rounded-[18px] bg-(--lp-surface-soft)"
              >
                <Image
                  src={photo.src}
                  alt={photo.alt}
                  width={photo.width}
                  height={photo.height}
                  sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 270px"
                  style={{
                    filter: 'var(--lp-photo-filter)',
                    objectPosition: photo.objectPosition ?? 'center',
                  }}
                  className="block aspect-[342/212] w-full object-cover transition-transform duration-500 ease-out group-hover:scale-[1.035]"
                />
              </div>
              <figcaption className="mt-2.5 px-0.5">
                <p className="text-sm font-semibold text-(--lp-fg)">{photo.caption}</p>
                <p className="mt-0.5 text-xs text-(--lp-fg-muted)">{photo.location}</p>
              </figcaption>
            </motion.figure>
          ))}
        </div>
      </div>
    </section>
  );
}
