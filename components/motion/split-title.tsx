"use client";

import { useEffect, useRef } from "react";

import { gsap, motionOK, SplitText } from "@/lib/gsap";
import { cn } from "@/lib/utils";

type Tag = "h1" | "h2" | "h3" | "p";

/**
 * A title whose lines rise into place: on load ("intro") or when it scrolls
 * into view ("scroll"). The line masks are widened in globals.css so round
 * letters and descenders are not cut, and the split is undone once the lines
 * land, so the text goes back to plain, selectable markup.
 */
export function SplitTitle({
  as: Tag = "h2",
  mode = "scroll",
  className,
  children,
  id,
}: {
  as?: Tag;
  mode?: "intro" | "scroll";
  className?: string;
  children: React.ReactNode;
  id?: string;
}) {
  const ref = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;

    const show = () => {
      el.style.animation = "none";
      el.style.opacity = "1";
    };
    if (!motionOK()) {
      show();
      return;
    }

    let split: SplitText | null = null;
    let tween: gsap.core.Tween | null = null;
    let cancelled = false;

    const revert = () => {
      split?.revert();
      split = null;
    };

    // Wait for the web font so lines are measured with the real glyphs.
    document.fonts.ready.then(() => {
      if (cancelled) return;
      split = SplitText.create(el, { type: "lines", mask: "lines" });
      show();
      tween = gsap.from(split.lines, {
        yPercent: 135,
        duration: 1.2,
        stagger: 0.08,
        ease: "expo.out",
        delay: mode === "intro" ? 0.08 : 0,
        onComplete: revert,
        scrollTrigger:
          mode === "scroll"
            ? { trigger: el, start: "top 88%", once: true }
            : undefined,
      });
    });

    return () => {
      cancelled = true;
      tween?.scrollTrigger?.kill();
      tween?.kill();
      revert();
    };
  }, [mode]);

  return (
    <Tag
      ref={ref}
      id={id}
      data-split={mode}
      className={cn(className)}
    >
      {children}
    </Tag>
  );
}
