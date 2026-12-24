"use client";

import { forwardRef, useEffect, useId, useImperativeHandle, useLayoutEffect, useRef, type TextareaHTMLAttributes } from "react";
import { boxParts, emoteWords, fromBox, toBox } from "@/lib/emoteNames";
import { Emote } from "./Emote";

type Props = Omit<TextareaHTMLAttributes<HTMLTextAreaElement>, "value" | "onChange" | "maxLength"> & {
  /** Text of a box (toBox): every moving emoji is one letter. */
  value: string;
  onText: (text: string, caret: number) => void;
  /** Counted as the message is sent, with the codes. */
  max: number;
  /** Grows with the text up to this height. */
  grow?: number;
  /** For the place around the box. */
  wrap?: string;
};

/**
 * A message box that shows moving emoji between the words, where they are written.
 * It is a normal textarea. A copy of the text without colour lies on it, line for line, and carries the pictures.
 */
export const EmoteBox = forwardRef<HTMLTextAreaElement, Props>(function EmoteBox({ value, onText, max, grow, wrap = "", className = "", ...rest }, out) {
  const box = useRef<HTMLTextAreaElement>(null);
  const copy = useRef<HTMLDivElement>(null);
  const said = useId();
  useImperativeHandle(out, () => box.current!);
  const parts = boxParts(value);
  const some = parts.some((p) => p.emote);

  const fit = useRef(() => {});
  fit.current = () => {
    const el = box.current;
    if (!el) return;
    if (grow) {
      el.style.height = "auto";
      el.style.height = `${Math.min(el.scrollHeight, grow)}px`;
    }
    if (!copy.current) return;
    // A scroll bar makes the lines shorter; the copy needs the same width.
    copy.current.style.width = `${el.clientWidth + 2 * el.clientLeft}px`;
    copy.current.style.height = `${el.offsetHeight}px`;
    copy.current.scrollTop = el.scrollTop;
  };
  useLayoutEffect(() => fit.current(), [value, grow]);
  useEffect(() => {
    const el = box.current;
    if (!el) return;
    let width = 0;
    const see = new ResizeObserver(() => {
      if (el.offsetWidth === width && !copy.current) return;
      width = el.offsetWidth;
      fit.current();
    });
    see.observe(el.parentElement!);
    return () => see.disconnect();
  }, []);

  /** Outside the box the codes go out, so they can be pasted anywhere. */
  const take = (e: React.ClipboardEvent<HTMLTextAreaElement>, cut: boolean) => {
    const el = e.currentTarget;
    const part = el.value.slice(el.selectionStart, el.selectionEnd);
    if (fromBox(part) === part) return;
    e.preventDefault();
    e.clipboardData.setData("text/plain", fromBox(part));
    if (cut) document.execCommand("delete");
  };

  return (
    <div className={`relative ${wrap}`}>
      <textarea
        {...rest}
        ref={box}
        value={value}
        maxLength={max}
        aria-describedby={some ? said : undefined}
        onChange={(e) => {
          const el = e.target;
          const at = el.selectionStart ?? el.value.length;
          const next = toBox(el.value);
          if (fromBox(next).length > max) return;
          const caret = next === el.value ? at : toBox(el.value.slice(0, at)).length;
          onText(next, caret);
          // A code was typed or pasted and is one letter now.
          if (next !== el.value) requestAnimationFrame(() => el.setSelectionRange(caret, caret));
        }}
        onCopy={(e) => take(e, false)}
        onCut={(e) => take(e, true)}
        onScroll={(e) => copy.current && (copy.current.scrollTop = e.currentTarget.scrollTop)}
        className={`emote-box block w-full resize-none ${className}`}
      />
      {some && (
        <>
          <div ref={copy} aria-hidden="true" className={`emote-box pointer-events-none absolute left-0 top-0 overflow-hidden whitespace-pre-wrap break-words ${className} !max-h-none !border-transparent !bg-transparent !text-transparent`}>
            {parts.map((p, i) =>
              p.emote ? (
                <span key={i} className="relative">
                  {p.text}
                  <Emote e={p.emote} size={32} quiet className="!absolute left-0 top-1/2 -translate-y-1/2" />
                </span>
              ) : (
                <span key={i}>{p.text}</span>
              ),
            )}
            {"\u200b"}
          </div>
          <span id={said} className="sr-only">
            {emoteWords(fromBox(value))}
          </span>
        </>
      )}
    </div>
  );
});
