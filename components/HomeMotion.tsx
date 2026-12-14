"use client";

import { useEffect, useRef } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { useGSAP } from "@gsap/react";
import Lenis from "lenis";

gsap.registerPlugin(ScrollTrigger, useGSAP);

/** Lenis smooth scroll + GSAP choreography for the landing page only. */
export default function HomeMotion({ children }: { children: React.ReactNode }) {
  const root = useRef<HTMLDivElement>(null);

  // Lenis drives the scroll; GSAP's ticker drives Lenis so ScrollTrigger stays in sync.
  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const lenis = new Lenis({ lerp: 0.09, wheelMultiplier: 0.9 });
    lenis.on("scroll", ScrollTrigger.update);
    const tick = (t: number) => lenis.raf(t * 1000);
    gsap.ticker.add(tick);
    gsap.ticker.lagSmoothing(0);
    return () => { gsap.ticker.remove(tick); lenis.destroy(); };
  }, []);

  useGSAP(() => {
    const q = gsap.utils.selector(root);
    const mm = gsap.matchMedia();

    mm.add("(prefers-reduced-motion: no-preference)", () => {
      // Hero intro
      gsap.timeline({ defaults: { ease: "expo.out" } })
        .from(q("[data-a='intro']"), { y: 24, autoAlpha: 0, filter: "blur(8px)", duration: 1.2, stagger: 0.09 })
        .from(q("[data-a='product']"), { y: 40, autoAlpha: 0, scale: 0.97, duration: 1.4 }, 0.25)
        .from(q("[data-a='aurora-in']"), { autoAlpha: 0, duration: 2.4, ease: "power2.out" }, 0);

      // Aurora drifts and fades as the hero scrolls away
      gsap.to(q("[data-a='aurora']"), { yPercent: 18, autoAlpha: 0.25, ease: "none",
        scrollTrigger: { trigger: q("[data-a='hero']")[0], start: "top top", end: "bottom top", scrub: true } });

      // Section reveals
      q("[data-a='reveal']").forEach((el) => {
        gsap.from(el.children, { y: 36, autoAlpha: 0, filter: "blur(6px)", duration: 1.1, stagger: 0.08, ease: "expo.out",
          scrollTrigger: { trigger: el, start: "top 84%", once: true } });
      });

      // Statement: words light up as you scroll
      const statement = q("[data-a='statement'] span");
      if (statement.length) gsap.fromTo(statement, { opacity: 0.14 }, { opacity: 1, stagger: 0.1, ease: "none",
        scrollTrigger: { trigger: q("[data-a='statement']")[0], start: "top 78%", end: "bottom 50%", scrub: true } });

      // Bar charts grow in
      q("[data-a='bar']").forEach((b) => {
        gsap.from(b, { scaleX: 0, transformOrigin: "left center", duration: 1.2, ease: "expo.out",
          scrollTrigger: { trigger: b, start: "top 90%", once: true } });
      });
    });

    // Pinned scroll story (desktop only; mobile and reduced motion get the stacked version)
    mm.add("(min-width: 1024px) and (prefers-reduced-motion: no-preference)", () => {
      const story = q("[data-a='story']")[0];
      if (!story) return;
      const steps = q("[data-a='step']");
      const screens = q("[data-a='screen']");
      const dots = q("[data-a='dot']");
      gsap.set(screens.slice(1), { autoAlpha: 0, y: 24 });
      gsap.set(steps.slice(1), { autoAlpha: 0.2 });
      const tl = gsap.timeline({ defaults: { ease: "power2.inOut" },
        scrollTrigger: { trigger: story, start: "top top", end: `+=${screens.length * 80}%`, pin: true, scrub: 0.8 } });
      tl.to(q("[data-a='progress']"), { scaleY: 1, ease: "none", duration: screens.length - 1 }, 0);
      for (let i = 1; i < screens.length; i++) {
        tl.to(screens[i - 1], { autoAlpha: 0, y: -24, duration: 0.5 }, i - 0.6)
          .to(screens[i], { autoAlpha: 1, y: 0, duration: 0.5 }, i - 0.5)
          .to(steps[i - 1], { autoAlpha: 0.2, duration: 0.4 }, i - 0.6)
          .to(steps[i], { autoAlpha: 1, duration: 0.4 }, i - 0.5)
          .to(dots[i], { backgroundColor: "#b7ff35", boxShadow: "0 0 10px #b7ff35", duration: 0.3 }, i - 0.5);
      }
    });

    // Cursor spotlight on bento cards
    const cards = q("[data-a='spot']") as HTMLElement[];
    const handlers = cards.map((c) => {
      const h = (e: PointerEvent) => {
        const r = c.getBoundingClientRect();
        c.style.setProperty("--mx", `${e.clientX - r.left}px`);
        c.style.setProperty("--my", `${e.clientY - r.top}px`);
      };
      c.addEventListener("pointermove", h);
      return h;
    });
    return () => cards.forEach((c, i) => c.removeEventListener("pointermove", handlers[i]));
  }, { scope: root });

  return <div ref={root}>{children}</div>;
}
