"use client";

import type { ReactNode } from "react";
import { POND, STARS } from "@/lib/pond";
import { At, Wave } from "../ui/pond/bits";
import { PixelFriend } from "../ui/pond/PixelFriend";
import { isDark, useSky } from "../ui/pond/useSky";

const H = 142;
/** Where the feet stand. */
const DECK = 108;

/** The name of the community on top of its channels: Mimo and its friends on the dock, with the sky of this hour. */
export function DockSign({ children }: { children?: ReactNode }) {
  const sky = useSky() ?? "day";
  const look = POND[sky];
  const act = sky === "night" ? "sleep" : "stand";
  return (
    <div className="relative shrink-0 overflow-hidden rounded-2xl text-white" style={{ height: H, background: look.water[1] }}>
      <div className="absolute inset-0" aria-hidden="true">
        <div className="absolute inset-x-0 top-0" style={{ height: DECK, background: `linear-gradient(${look.sky[0]}, ${look.sky[1]} 70%, ${look.sky[2]} 130%)` }}>
          {isDark(sky) && (
            <svg className="absolute inset-0 h-full w-full" fill="#dfe6ff">
              {STARS.slice(0, 20).map(([a, b, r], i) => (
                <circle key={i} cx={`${a}%`} cy={`${b}%`} r={r * 0.6} opacity=".7" />
              ))}
            </svg>
          )}
        </div>
        <At x={0} y={DECK - 14}>
          <Wave w={800} h={60} fill={look.waves[0]} back />
        </At>
        <At x={0} y={DECK + 8}>
          <Wave w={800} h={40} fill={look.waves[1]} />
        </At>
        {/* The dock: posts in the water, boards on top. It comes from the right shore. */}
        <svg className="absolute right-0" style={{ top: DECK }} width={206} height={40}>
          {[14, 78, 142, 196].map((x) => (
            <rect key={x} x={x} y={6} width={9} height={30} rx={3} fill="#a8412f" />
          ))}
          <rect x={0} y={0} width={220} height={11} rx={4} fill="#e2674c" />
          <path d="M3 9.5H206" stroke="#b94a35" strokeWidth={3} />
          <path d="M36 1V8M72 1V8M108 1V8M144 1V8M180 1V8" stroke="#b94a35" strokeWidth={1.5} />
        </svg>
        <div className="absolute flex items-end gap-1" style={{ right: 10, bottom: H - DECK }}>
          <PixelFriend who="frog" scale={2} act={act} />
          <PixelFriend who="mimo" scale={2} act={act} />
          <PixelFriend who="duck" scale={2} act={act} />
        </div>
      </div>
      <div className="relative flex items-start gap-2 pl-3.5 pr-2 pt-3">
        <h2 className="min-w-0 flex-1">
          <span className="block font-show text-[24px] font-extrabold leading-none tracking-[-0.03em]">The Dock</span>
          <span className="mt-1 block text-[14px] font-medium leading-none">Chat and news</span>
        </h2>
        {children}
      </div>
    </div>
  );
}
