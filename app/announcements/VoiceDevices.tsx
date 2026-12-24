"use client";

import { useEffect, useRef, useState } from "react";
import { keyName, saveVoicePrefs, useVoicePrefs } from "@/lib/voice/prefs";
import { audioContext, meter } from "@/lib/voice/sound";
import { Switch } from "../ui/SettingsParts";

function Pick({ label, value, list, onChange }: { label: string; value: string; list: MediaDeviceInfo[]; onChange: (id: string) => void }) {
  return (
    <label className="block px-4 py-3">
      <span className="font-semibold">{label}</span>
      <select value={list.some((d) => d.deviceId === value) ? value : ""} onChange={(e) => onChange(e.target.value)} className="mt-1.5 min-h-[46px] w-full rounded-xl border-2 border-line bg-paper px-3 text-[15px] outline-none focus:border-co">
        <option value="">The device’s own choice</option>
        {list.map((d, i) => (
          <option key={d.deviceId} value={d.deviceId}>
            {d.label || `${label} ${i + 1}`}
          </option>
        ))}
      </select>
    </label>
  );
}

/** Microphone, speaker and push to talk, for the voice rooms. */
export function VoiceDevices() {
  const p = useVoicePrefs();
  const [devices, setDevices] = useState<MediaDeviceInfo[]>([]);
  const [test, setTest] = useState<MediaStream | null>(null);
  const [level, setLevel] = useState(0);
  const [bad, setBad] = useState(false);
  const [waiting, setWaiting] = useState(false);
  const running = useRef<MediaStream | null>(null);

  useEffect(() => {
    const md = navigator.mediaDevices;
    if (!md?.enumerateDevices) return;
    const read = () => void md.enumerateDevices().then((d) => setDevices(d.filter((x) => x.deviceId && x.deviceId !== "default"))).catch(() => {});
    read();
    md.addEventListener("devicechange", read);
    return () => md.removeEventListener("devicechange", read);
  }, [test]);
  useEffect(() => {
    if (!test) return;
    const m = meter(test);
    const t = window.setInterval(() => setLevel(m?.level() ?? 0), 80);
    return () => {
      window.clearInterval(t);
      m?.stop();
      test.getTracks().forEach((x) => x.stop());
      setLevel(0);
    };
  }, [test]);
  // A closed window never leaves the microphone on.
  useEffect(() => {
    running.current = test;
  }, [test]);
  // Another microphone or setting: the test begins again with it.
  useEffect(() => setTest(null), [p.mic, p.noise]);
  useEffect(() => {
    if (!waiting) return;
    const key = (e: KeyboardEvent) => {
      e.preventDefault();
      e.stopImmediatePropagation();
      setWaiting(false);
      if (e.code && !["Escape", "Tab", "Enter"].includes(e.code)) saveVoicePrefs({ key: e.code });
    };
    window.addEventListener("keydown", key, true);
    return () => window.removeEventListener("keydown", key, true);
  }, [waiting]);

  async function start() {
    audioContext();
    setBad(false);
    try {
      setTest(await navigator.mediaDevices.getUserMedia({ audio: { ...(p.mic ? { deviceId: { ideal: p.mic } } : {}), noiseSuppression: p.noise, echoCancellation: true, autoGainControl: true } }));
    } catch {
      setBad(true);
    }
  }
  const speakers = devices.filter((d) => d.kind === "audiooutput");
  const row = "flex items-center gap-4 px-4 py-3";
  return (
    <div className="card divide-y divide-line">
      <Pick label="Microphone" value={p.mic} list={devices.filter((d) => d.kind === "audioinput")} onChange={(mic) => saveVoicePrefs({ mic })} />
      {speakers.length > 0 && <Pick label="Speaker" value={p.speaker} list={speakers} onChange={(speaker) => saveVoicePrefs({ speaker })} />}
      <div className="px-4 py-3">
        <div className="flex items-center gap-3">
          <button type="button" onClick={() => (test ? setTest(null) : void start())} className="btn btn-ghost min-h-[42px] shrink-0 px-4 text-[15px]">
            {test ? "Stop" : "Test the microphone"}
          </button>
          <span className="h-3 min-w-0 flex-1 overflow-hidden rounded-full bg-soft" role="meter" aria-label="How loud you are" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(level * 100)}>
            <span className="block h-full rounded-full bg-ok transition-[width] duration-75" style={{ width: `${Math.min(100, level * 180)}%` }} />
          </span>
        </div>
        <p className={`mt-1.5 text-[13.5px] ${bad ? "text-bad" : "text-mute"}`} role="status">
          {bad ? "MIMO can’t use your microphone. Allow it in the browser, beside the address." : test ? "Say something. The bar moves when we hear you." : "Nobody hears the test."}
        </p>
      </div>
      <div className={row}>
        <div className="min-w-0 flex-1">
          <p className="font-semibold">Quiet the background</p>
          <p className="text-[14px] text-mute">Takes away fans and keyboards.</p>
        </div>
        <Switch on={p.noise} label="Quiet the background" onClick={() => saveVoicePrefs({ noise: !p.noise })} />
      </div>
      <div className={row}>
        <div className="min-w-0 flex-1">
          <p className="font-semibold">Push to talk</p>
          <p className="text-[14px] text-mute">Others hear you only while you hold a key. It works while MIMO is in front.</p>
          {p.key && (
            <button type="button" onClick={() => setWaiting(true)} className="tap mt-2 min-h-[40px] rounded-xl bg-soft px-3.5 text-[14.5px] font-semibold hover:bg-line">
              {waiting ? "Press a key…" : `Key: ${keyName(p.key)} · change`}
            </button>
          )}
        </div>
        <Switch on={p.key !== null} label="Push to talk" onClick={() => saveVoicePrefs({ key: p.key === null ? "KeyV" : null })} />
      </div>
      <div className={row}>
        <div className="min-w-0 flex-1">
          <p className="font-semibold">Sounds</p>
          <p className="text-[14px] text-mute">When someone comes or goes, and when you mute.</p>
        </div>
        <Switch on={p.sounds} label="Voice room sounds" onClick={() => saveVoicePrefs({ sounds: !p.sounds })} />
      </div>
    </div>
  );
}
