"use client";

import Image from "next/image";
import { motion, useReducedMotion, useScroll, useTransform } from "framer-motion";
import { useRef } from "react";
import { Phone } from "@/components/phone/Phone";
import { DailyLookScreen } from "@/components/phone/screens";

const ease = [0.22, 1, 0.36, 1] as const;

/** Garment cut-outs orbiting the phone, with parallax on scroll. */
const orbit = [
  { src: "coat-camel", cls: "left-[-34%] top-[10%] w-[44%] rotate-[-8deg]", depth: -60 },
  { src: "loafers-black", cls: "right-[-30%] bottom-[16%] w-[38%] rotate-[10deg]", depth: -110 },
  { src: "knit-cream", cls: "right-[-36%] top-[4%] w-[42%] rotate-[7deg]", depth: -30 },
  { src: "trousers-charcoal", cls: "left-[-30%] bottom-[6%] w-[34%] rotate-[-4deg]", depth: -90 },
];

/** The Daily Look phone with garments floating around it. */
export function PhoneShowcase() {
  const ref = useRef<HTMLDivElement>(null);
  const reduce = useReducedMotion();
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start end", "end start"] });
  const k = reduce ? 0 : 1;
  const phoneY = useTransform(scrollYProgress, [0, 1], [40 * k, -40 * k]);
  const ys = [
    useTransform(scrollYProgress, [0, 1], [0, orbit[0].depth * k]),
    useTransform(scrollYProgress, [0, 1], [0, orbit[1].depth * k]),
    useTransform(scrollYProgress, [0, 1], [0, orbit[2].depth * k]),
    useTransform(scrollYProgress, [0, 1], [0, orbit[3].depth * k]),
  ];

  return (
    <motion.div
      ref={ref}
      initial={{ opacity: 0, y: 40 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: "-10%" }}
      transition={{ duration: 1.1, ease }}
      className="relative mx-auto w-[min(60vw,290px)] lg:w-[310px]"
    >
      <motion.div style={{ y: phoneY }} className="relative z-10">
        <Phone label="The FitFox Daily Look screen: today's outfit picked from your own wardrobe, with the weather and laundry taken into account">
          <DailyLookScreen />
        </Phone>
      </motion.div>
      {orbit.map((o, i) => (
        <motion.div key={o.src} style={{ y: ys[i] }} className={`absolute ${o.cls} ${i % 2 ? "z-20" : "z-0"}`} aria-hidden>
          <div className={reduce ? "" : "animate-float"} style={{ animationDelay: `${i * 0.9}s` }}>
            <div className="relative aspect-square drop-shadow-[0_18px_22px_rgb(60_40_20/0.25)]">
              <Image src={`/photos/cutout/${o.src}.webp`} alt="" fill sizes="160px" className="object-contain" />
            </div>
          </div>
        </motion.div>
      ))}
      <div className="absolute -left-[22%] top-[52%] z-30 hidden rounded-2xl border border-line bg-paper/95 px-4 py-3 shadow-[var(--shadow-float)] backdrop-blur sm:block">
        <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-fox-ink">Built from</p>
        <p className="font-display text-lg leading-tight">your own closet</p>
      </div>
    </motion.div>
  );
}
