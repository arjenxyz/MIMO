import type { CSSProperties, ReactNode } from "react";
import { DRAGONFLY, DUCK, drawFish, drawPad, drawWave, drawWeed, type FishColour } from "@/lib/pond";

/** The moving parts of the pond, shared by the home page and the menus. All decoration: callers hide them from screen readers. */

type Box = [x: number, y: number, w: number, h: number];

export function Art({ art, box, s = 1, className = "", style }: { art: string; box: Box; s?: number; className?: string; style?: CSSProperties }) {
  return (
    <svg className={`block max-w-none overflow-visible ${className}`} style={style} width={box[2] * s} height={box[3] * s} viewBox={box.join(" ")} dangerouslySetInnerHTML={{ __html: art }} />
  );
}

/** A thing at a fixed place of the picture. */
export function At({ x, y, className = "", style, children }: { x: number | string; y: number | string; className?: string; style?: CSSProperties; children?: ReactNode }) {
  return (
    <div className={`absolute ${className}`} style={{ left: x, top: y, ...style }}>
      {children}
    </div>
  );
}

/** A fish that crosses its box from side to side. `rest`: where it stays when motion is off, in %. */
export function Fish({ colour, s, y, time, late, left = false, rest = 40 }: { colour: FishColour; s: number; y: number | string; time: number; late: number; left?: boolean; rest?: number }) {
  return (
    <div className="pond-lane absolute inset-x-0" style={{ top: y }}>
      <div className={`pond-fish w-max ${left ? "pond-left" : ""}`} style={{ animationDuration: `${time}s`, animationDelay: `-${late}s`, "--rest": `${rest}cqw` } as CSSProperties}>
        <Art art={drawFish(colour)} box={[-60, -22, 100, 44]} s={s} style={left ? { transform: "scaleX(-1)" } : undefined} />
      </div>
    </div>
  );
}

/** A duck that swims over the water and back. `lake`: it stays in the middle of a wide pond. */
export function Duck({ s, y, lake = false }: { s: number; y: number; lake?: boolean }) {
  return (
    <div className="pond-lane absolute inset-x-0" style={{ top: y }}>
      <div className={`w-max ${lake ? "pond-lake" : "pond-duck"}`}>
        <Art art={DUCK} box={[-36, -44, 74, 58]} s={s} />
      </div>
    </div>
  );
}

export function Pad({ s, flower, light, late = 0 }: { s: number; flower?: "pink" | "coral" | "lime"; light?: boolean; late?: number }) {
  return (
    <div className="pond-float" style={{ animationDelay: `-${late}s` }}>
      <Art art={drawPad(flower, light)} box={[-65, -62, 130, 88]} s={s} />
    </div>
  );
}

export function Weed({ h, dark = false, late = 0 }: { h: number; dark?: boolean; late?: number }) {
  return <Art art={`<path d="${drawWeed(h)}" fill="${dark ? "#3f8a7a" : "#5fae8c"}"/>`} box={[-26, -h, 60, h]} className="pond-weed" style={{ animationDelay: `-${late}s` }} />;
}

/** A wave line that slides without an end. `back`: it goes the other way. */
export function Wave({ w, h, fill, back = false, tall = 7, opacity }: { w: number; h: number; fill: string; back?: boolean; tall?: number; opacity?: number }) {
  const long = w + 180;
  return <Art art={`<path d="${drawWave(long, h, tall)}" fill="${fill}"/>`} box={[0, 0, long, h]} className={back ? "pond-wave-back" : "pond-wave"} style={{ opacity }} />;
}

export function Bubbles({ x, y, n = 3, rise }: { x: number | string; y: number | string; n?: number; rise: number }) {
  return (
    <At x={x} y={y}>
      {Array.from({ length: n }, (_, i) => (
        <i key={i} className="pond-bubble absolute rounded-full border-2 border-[#bcdcff] opacity-0" style={{ left: (i * 7) % 12, width: 7 + i * 3, height: 7 + i * 3, animationDelay: `-${i * 1.4}s`, "--rise": `-${rise}px` } as CSSProperties} />
      ))}
    </At>
  );
}

/** A dragonfly that visits a few places near where it is put. */
export function Dragonfly({ path, className = "" }: { path: "bar" | "menu"; className?: string }) {
  return (
    <span className={`pointer-events-none absolute z-10 block ${path === "bar" ? "pond-fly-bar" : "pond-fly-menu"} ${className}`} aria-hidden="true">
      <Art art={DRAGONFLY} box={[-28, -20, 56, 40]} />
    </span>
  );
}

/** The little pond at the foot of a menu. It fills the space it gets; its fish swim at a share of the height. */
export function Tank({ className = "", small = false }: { className?: string; small?: boolean }) {
  return (
    <div className={`pointer-events-none relative ${className}`} aria-hidden="true">
      <div className="absolute inset-x-0 bottom-0 top-9 overflow-hidden">
        <div className="absolute left-0 top-0 opacity-60">
          <Wave w={800} h={24} fill="#2f66e6" />
        </div>
        <div className="absolute left-0 top-[9px]">
          <Wave w={800} h={16} fill="#2456cf" back />
        </div>
        <div className="absolute inset-x-0 bottom-0 top-6 bg-gradient-to-b from-[#2456cf] to-[#1a40b4]" />
        <Fish colour="lime" s={0.4} y="34%" time={15} late={4} rest={55} />
        <Fish colour="coral" s={0.52} y="54%" time={19} late={11} left rest={12} />
        {!small && <Fish colour="white" s={0.34} y="76%" time={13} late={7} rest={62} />}
        <div className="absolute -bottom-1 -left-1.5">
          <Weed h={56} dark />
        </div>
        {!small && (
          <div className="absolute -bottom-1 right-0">
            <Weed h={44} late={2} />
          </div>
        )}
        <Bubbles x="70%" y="92%" rise={60} />
      </div>
      <div className="absolute inset-x-0 top-0 h-14 overflow-hidden">
        {!small && (
          <>
            <At x="7%" y={8}>
              <Pad s={0.5} flower="pink" />
            </At>
            <At x="52%" y={25}>
              <Pad s={0.34} light late={2} />
            </At>
          </>
        )}
        <Duck s={small ? 0.5 : 0.68} y={small ? 14 : 6} />
      </div>
    </div>
  );
}
