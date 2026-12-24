"use client";

import { useState } from "react";
import { Icon } from "../../ui/Icon";
import { call, useDock } from "./data";
import { Problem } from "./parts";

/** A member's roles, ticked on and off from their profile card. */
export function RolePicker({ user }: { user: string }) {
  const { roles, given, load } = useDock();
  const [err, setErr] = useState<string | null>(null);
  if (!roles.length) return <p className="text-[13.5px] text-mute">No roles yet. Make one in The Dock settings.</p>;
  return (
    <div>
      <Problem>{err}</Problem>
      <div className="flex flex-wrap gap-1.5">
        {roles.map((r) => {
          const has = given.some((g) => g.user_id === user && g.role_id === r.id);
          return (
            <button
              key={r.id}
              type="button"
              aria-pressed={has}
              onClick={() => void call("role_give", { p_user: user, p_role: r.id, p_on: !has }).then((e) => (e ? setErr(e) : load()))}
              className={`tap inline-flex min-h-[34px] items-center gap-1.5 rounded-full border px-3 text-[13.5px] font-semibold ${has ? "border-transparent text-white" : "border-line bg-paper text-ink hover:bg-soft"}`}
              style={has ? { backgroundColor: r.color } : undefined}
            >
              {has ? <Icon name="check" size={13} /> : <span className="h-2 w-2 rounded-full" style={{ backgroundColor: r.color }} aria-hidden="true" />}
              {r.name}
            </button>
          );
        })}
      </div>
    </div>
  );
}
