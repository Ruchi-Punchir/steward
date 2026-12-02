"use client";

import React from "react";
import Link from "next/link";
import { useTheme } from "@/context/ThemeContext";

interface HeroSectionProps {
  onAuditClick?: (sourceButton?: string) => void;
  onConversationClick?: (sourceButton?: string) => void;
  externalSpent?: number;
  externalEarned?: number;
  onSpend?: (tier: 20 | 5000 | 10000, earnedDelta?: number) => void;
  isTransitionLocked?: boolean;
  prefersReducedMotion?: boolean;
  staticHeroCard?: React.ReactNode;
}

export default function HeroSection({
  prefersReducedMotion = false,
  staticHeroCard,
}: HeroSectionProps) {
  const { theme } = useTheme();
  const isLight = theme === "light";

  return (
    <section
      id="top"
      aria-labelledby="hero-heading"
      className={
        prefersReducedMotion
          ? "relative flex w-full items-center overflow-hidden px-5 pt-24 pb-14 sm:px-10 sm:pt-28 sm:pb-16 lg:px-16 lg:pt-28 lg:pb-16"
          : "relative flex w-full items-center overflow-hidden px-5 pt-24 pb-14 sm:px-10 sm:pt-28 sm:pb-16 lg:min-h-screen lg:px-0 lg:py-0 [@media(max-height:800px)]:lg:pt-12 [@media(max-height:740px)]:lg:pt-14 [@media(max-height:740px)]:lg:pb-3"
      }
    >
      {/* Subtle atmospheric radial glow */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute right-[10%] top-1/2 h-[580px] w-[580px] -translate-y-1/2 rounded-full bg-[radial-gradient(circle,rgba(232,155,60,0.06)_0%,rgba(8,8,10,0)_70%)] blur-3xl"
      />

      {/* Unified responsive editorial layout — single SSR <h1> across all devices */}
      <div
        className={
          prefersReducedMotion
            ? "relative z-10 mx-auto grid w-full max-w-2xl grid-cols-1 items-center gap-9 lg:max-w-[1280px] lg:grid-cols-12 lg:gap-12"
            : "relative z-10 mx-auto grid w-full max-w-2xl grid-cols-1 items-center gap-9 lg:max-w-[1560px] lg:grid-cols-12 lg:gap-10 lg:px-16 xl:px-24"
        }
      >
        {/* LEFT COLUMN: Editorial Headline, Subline, and CTAs / Spend Cards Slot */}
        <div className="flex flex-col items-start text-left lg:col-span-6 xl:col-span-6">
          <div className="mb-3.5 inline-flex items-center gap-2.5 lg:mb-4 lg:gap-3 [@media(max-height:740px)]:lg:mb-2">
            <span className="font-mono-label text-[11px] uppercase tracking-[0.24em] text-[#e89b3c]">
              01
            </span>
            <span
              aria-hidden="true"
              className="h-px w-6 bg-[var(--text-muted)] opacity-40"
            />
            <span className="font-mono-label text-[10.5px] uppercase tracking-[0.18em] text-[var(--text-secondary)] lg:text-[11px] lg:tracking-[0.2em]">
              Product, strategy, design &amp; growth
            </span>
          </div>

          <h1
            id="hero-heading"
            style={{ textWrap: "balance" }}
            className="max-w-[18ch] text-balance text-[2.25rem] font-semibold leading-[1.06] tracking-[-0.035em] text-[var(--text-primary)] sm:text-5xl lg:text-[3.35rem] lg:leading-[1.05] xl:text-[3.9rem] 2xl:text-[4.35rem] [@media(max-height:740px)]:lg:text-[2.4rem] [@media(max-height:740px)]:lg:leading-[1.04]"
          >
            Increasing your revenue is the{" "}
            <span className="font-serif-editorial mt-1 block text-[1.06em] font-normal italic tracking-[-0.01em] text-[#e89b3c]">
              only metric we care about.
            </span>
          </h1>

          <p className="mt-4 max-w-lg text-[15px] font-normal leading-[1.65] text-[var(--text-secondary)] sm:text-base lg:mt-5 lg:text-[17px] [@media(max-height:740px)]:lg:mt-2.5 [@media(max-height:740px)]:lg:text-[13.5px] [@media(max-height:740px)]:lg:leading-[1.5]">
            We help startups uncover growth bottlenecks, identify untapped
            opportunities and build practical solutions to improve acquisition,
            conversion and retention through research, marketing expertise,
            product thinking and engineering.
          </p>

          {/* Direct Hero CTAs for Mobile (< 1024px) & Reduced-Motion Views */}
          <div
            className={
              prefersReducedMotion
                ? "mt-6 flex w-full flex-wrap items-center gap-3"
                : "mt-6 flex w-full flex-wrap items-center gap-3 lg:hidden"
            }
          >
            <Link
              href="/audit?source=hero"
              className="inline-flex items-center justify-center rounded-full bg-[#e89b3c] px-6 py-3 font-mono-label text-[11px] font-semibold uppercase tracking-[0.16em] text-[#08080a] transition-colors hover:bg-[var(--text-primary)] hover:text-[var(--bg-stage)]"
            >
              Get a free audit →
            </Link>
            <Link
              href="/talk?source=hero"
              className={`inline-flex items-center justify-center rounded-full border px-5 py-3 font-mono-label text-[11px] font-medium uppercase tracking-[0.16em] transition-colors ${
                isLight
                  ? "border-black/15 text-[#141413] hover:border-black/35"
                  : "border-white/15 text-[#f4f0ea] hover:border-white/35"
              }`}
            >
              Talk to us
            </Link>
          </div>

          {/* Anchor slot where the 3 Bill Cards sit in Desktop Section 1 (replaces CTAs) */}
          {!prefersReducedMotion && (
            <div
              data-hero-cta-slot="true"
              aria-hidden="true"
              className="mt-14 hidden h-[118px] w-full lg:block [@media(max-height:740px)]:mt-5 [@media(max-height:740px)]:h-[96px]"
            />
          )}
        </div>

        {/* RIGHT COLUMN:
            - Mobile (< 1024px) & Reduced-Motion: Static interactive Typewriter & Spend Card
            - Desktop (>= 1024px, motion allowed): Placeholder matching the shared fixed TypewriterStage */}
        <div className="w-full lg:col-span-6 xl:col-span-6">
          {staticHeroCard && (
            <div className={prefersReducedMotion ? "w-full" : "w-full lg:hidden"}>
              {staticHeroCard}
            </div>
          )}

          {!prefersReducedMotion && (
            <div
              aria-hidden="true"
              className="hidden lg:block lg:h-[580px] lg:w-full xl:h-[610px] 2xl:h-[640px] [@media(max-height:740px)]:lg:h-[470px]"
            />
          )}
        </div>
      </div>
    </section>
  );
}
