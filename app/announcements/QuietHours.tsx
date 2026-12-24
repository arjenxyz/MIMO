"use client";

import { clock, clockOf, endQuiet, nextMorning, saveQuiet, useQuiet, type Quiet } from "@/lib/quiet";
import { Icon } from "../ui/Icon";
import { Modal } from "../ui/Modal";
import { PixelFriend } from "../ui/pond/PixelFriend";
import { Switch } from "../ui/SettingsParts";

const HALVES = Array.from({ length: 48 }, (_, i) => i * 30);
const DAYS: [number, string, string][] = [
  [1, "Mo", "Monday"],
  [2, "Tu", "Tuesday"],
  [3, "We", "Wednesday"],
  [4, "Th", "Thursday"],
  [5, "Fr", "Friday"],
  [6, "Sa", "Saturday"],
  [0, "Su", "Sunday"],
];

function Time({ label, value, onChange }: { label: string; value: number; onChange: (n: number) => void }) {
  return (
    <label className="min-w-0 flex-1">
      <span className="block text-[14px] text-mute">{label}</span>
      <select value={value} onChange={(e) => onChange(Number(e.target.value))} className="mt-1 min-h-[48px] w-full rounded-xl border-2 border-line bg-paper px-3 font-show text-[19px] font-bold outline-none focus:border-co">
        {HALVES.map((m) => (
          <option key={m} value={m}>
            {clock(m)}
          </option>
        ))}
      </select>
    </label>
  );
}

/** Quiet hours: a rest right now, or the same hours on the days you choose. */
export function QuietHours({ onClose }: { onClose: () => void }) {
  const { quiet, until } = useQuiet();
  const set = (patch: Partial<Quiet>) => saveQuiet({ ...quiet, ...patch });
  // A changed plan counts at once, also after "End now".
  const plan = (patch: Partial<Quiet>) => set({ ...patch, awake: 0 });
  const hours = (n: number) => () => set({ until: Date.now() + n * 3_600_000 });
  const now: [string, () => void][] = [
    ["1 hour", hours(1)],
    ["2 hours", hours(2)],
    ["Until the morning", () => set({ until: nextMorning(new Date()) })],
  ];
  return (
    <Modal onClose={onClose} label="Quiet hours" width={440}>
      <div className="flex items-end justify-between gap-3">
        <div className="min-w-0">
          <h2 className="headword text-[27px] leading-tight">Quiet hours</h2>
          <p className="mt-1 text-[15px] leading-relaxed text-mute">No marks for new messages. They wait for you.</p>
        </div>
        <PixelFriend who="mimo" scale={3} act={until ? "sleep" : "stand"} className="-mt-3 shrink-0" />
      </div>

      <section aria-label="Quiet now" className="mt-4 rounded-[20px] bg-[#dfe9ff] p-4">
        {until ? (
          <div className="flex items-center gap-3">
            <Icon name="moon" size={22} className="shrink-0 text-co" />
            <p className="min-w-0 flex-1 font-show text-[18px] font-bold leading-tight" role="status">
              Quiet until {clockOf(until)}
            </p>
            <button type="button" onClick={() => saveQuiet(endQuiet(quiet, new Date()))} className="press tap min-h-[42px] shrink-0 rounded-xl bg-white px-4 font-semibold text-co">
              End now
            </button>
          </div>
        ) : (
          <>
            <h3 className="font-show text-[18px] font-bold leading-tight">Start now</h3>
            <div className="mt-2.5 flex flex-wrap gap-2">
              {now.map(([label, go]) => (
                <button key={label} type="button" onClick={go} className="press tap min-h-[42px] rounded-xl bg-white px-3.5 text-[15px] font-semibold text-co">
                  {label}
                </button>
              ))}
            </div>
          </>
        )}
      </section>

      <section aria-label="Your plan" className="mt-3 rounded-[20px] p-4 ring-1 ring-line">
        <div className="flex items-center gap-3">
          <div className="min-w-0 flex-1">
            <h3 className="font-show text-[18px] font-bold leading-tight">My hours</h3>
            <p className="text-[14px] text-mute">On the days you choose.</p>
          </div>
          <Switch on={quiet.on} label="My hours" onClick={() => plan({ on: !quiet.on })} />
        </div>
        {quiet.on && (
          <>
            <div className="mt-3 flex items-end gap-2.5">
              <Time label="From" value={quiet.from} onChange={(from) => plan({ from })} />
              <Time label="To" value={quiet.to} onChange={(to) => plan({ to })} />
            </div>
            <div className="mt-3 flex justify-between gap-1" role="group" aria-label="Days">
              {DAYS.map(([d, short, long]) => {
                const on = quiet.days.includes(d);
                return (
                  <button
                    key={d}
                    type="button"
                    aria-label={long}
                    aria-pressed={on}
                    // One day always stays on; the switch above turns everything off.
                    onClick={() => (on && quiet.days.length === 1 ? undefined : plan({ days: on ? quiet.days.filter((x) => x !== d) : [...quiet.days, d].sort() }))}
                    className={`tap grid h-10 min-w-0 flex-1 place-items-center rounded-xl text-[14px] font-semibold ${on ? "bg-co text-white" : "bg-soft text-mute"}`}
                  >
                    {short}
                  </button>
                );
              })}
            </div>
            <p className={`mt-3 text-[14px] ${quiet.from === quiet.to ? "font-medium text-bad" : "text-mute"}`} role="status">
              {quiet.from === quiet.to ? "Choose two different times." : quiet.to < quiet.from ? `It ends at ${clock(quiet.to)} the next day.` : `It ends at ${clock(quiet.to)} the same day.`}
            </p>
          </>
        )}
      </section>

      <div className="mt-4 flex items-center gap-3">
        <p className="min-w-0 flex-1 text-[13.5px] text-mute">It works on this device.</p>
        <button type="button" onClick={onClose} className="btn btn-primary press min-h-[48px] px-7 text-[16px]">
          Done
        </button>
      </div>
    </Modal>
  );
}
