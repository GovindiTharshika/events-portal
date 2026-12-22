"use client";

import { useEffect, useRef } from "react";

import { gsap, motionOK, ScrollTrigger } from "@/lib/gsap";

/**
 * "At a glance" rail: each day's line fills as you scroll past it and its dot
 * lights up, like the agenda on Stripe Sessions. Without motion the rail is
 * simply shown filled.
 */
export function GlanceRail({
  children,
  className,
}: {
  children: React.ReactNode;
  className?: string;
}) {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const root = ref.current;
    if (!root) return;
    const days = Array.from(root.querySelectorAll<HTMLElement>(".gd"));

    if (!motionOK()) {
      days.forEach((day) => {
        day.dataset.on = "";
        const fill = day.querySelector<HTMLElement>(".gd-fill");
        if (fill) fill.style.transform = "none";
      });
      return;
    }

    const ctx = gsap.context(() => {
      days.forEach((day) => {
        const fill = day.querySelector(".gd-fill");
        if (fill) {
          gsap.fromTo(
            fill,
            { scaleY: 0 },
            {
              scaleY: 1,
              ease: "none",
              scrollTrigger: {
                trigger: day,
                start: "top 62%",
                end: "bottom 62%",
                scrub: 0.6,
              },
            },
          );
        }
        ScrollTrigger.create({
          trigger: day,
          start: "top 62%",
          onEnter: () => {
            day.dataset.on = "";
          },
          onLeaveBack: () => {
            delete day.dataset.on;
          },
        });

        const items = day.querySelectorAll(".gd-head > *, .gd-ev li");
        gsap.set(items, { autoAlpha: 0, y: 16 });
        ScrollTrigger.create({
          trigger: day,
          start: "top 88%",
          once: true,
          onEnter: () => {
            gsap.to(items, {
              autoAlpha: 1,
              y: 0,
              duration: 0.9,
              stagger: 0.07,
              ease: "power3.out",
            });
          },
        });
      });
    }, root);

    return () => ctx.revert();
  }, []);

  return (
    <div ref={ref} className={className}>
      {children}
    </div>
  );
}
