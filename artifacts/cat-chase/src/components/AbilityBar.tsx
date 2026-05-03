import { memo, useEffect, useRef, useState } from "react";

type AbilityBarProps = {
  cheeseCooldownUntil: number;
  freezeCooldownUntil: number;
  frozenUntil: number;
  onCheese: () => void;
  onFreeze: () => void;
  disabled?: boolean;
};

const CHEESE_CD = 8000;
const FREEZE_CD = 10000;

const CooldownRing = ({ pct, color }: { pct: number; color: string }) => {
  const r = 30;
  const circ = 2 * Math.PI * r;
  const dash = `${(1 - pct) * circ} ${circ}`;
  return (
    <svg
      width="76"
      height="76"
      viewBox="0 0 76 76"
      className="absolute inset-0 pointer-events-none"
      style={{ transform: "rotate(-90deg)" }}
    >
      <circle cx="38" cy="38" r={r} fill="none" stroke="rgba(255,255,255,0.12)" strokeWidth="5" />
      {pct > 0.005 && (
        <circle
          cx="38"
          cy="38"
          r={r}
          fill="none"
          stroke={color}
          strokeWidth="5"
          strokeLinecap="round"
          strokeDasharray={dash}
          style={{ transition: "stroke-dasharray 0.05s linear" }}
        />
      )}
    </svg>
  );
};

const AbilityButton = ({
  icon,
  label,
  cooldownUntil,
  cooldownTotal,
  isActive,
  readyBorderClass,
  readyBgClass,
  activeShadow,
  ringColor,
  onClick,
  disabled,
}: {
  icon: string;
  label: string;
  cooldownUntil: number;
  cooldownTotal: number;
  isActive?: boolean;
  readyBorderClass: string;
  readyBgClass: string;
  activeShadow: string;
  ringColor: string;
  onClick: () => void;
  disabled?: boolean;
}) => {
  const [localNow, setLocalNow] = useState(() => performance.now());
  const rafRef = useRef(0);

  useEffect(() => {
    const tick = () => {
      setLocalNow(performance.now());
      rafRef.current = requestAnimationFrame(tick);
    };
    rafRef.current = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafRef.current);
  }, []);

  const remaining = Math.max(0, cooldownUntil - localNow);
  const onCooldown = remaining > 0;
  const pct = onCooldown ? remaining / cooldownTotal : 0;
  const ready = !onCooldown && !disabled;

  const borderClass = isActive
    ? "border-cyan-300"
    : ready
    ? readyBorderClass
    : "border-white/20";

  const bgClass = isActive
    ? "bg-cyan-400/20"
    : ready
    ? readyBgClass
    : "bg-black/30";

  return (
    <div className="flex flex-col items-center gap-1.5">
      <div className="relative w-[76px] h-[76px]">
        <button
          onPointerDown={(e) => {
            if (!ready) return;
            e.preventDefault();
            onClick();
          }}
          className={[
            "absolute inset-0 rounded-full border-[3px] flex flex-col items-center justify-center gap-0.5",
            "transition-all duration-150 select-none touch-none",
            borderClass,
            bgClass,
            ready
              ? "cursor-pointer hover:scale-105 active:scale-95 shadow-lg"
              : "cursor-not-allowed opacity-50",
          ].join(" ")}
          style={isActive ? { boxShadow: activeShadow } : undefined}
          aria-label={label}
        >
          <span className="text-[28px] leading-none">{icon}</span>
          {onCooldown && (
            <span className="text-[9px] font-bold tabular-nums text-white/75 leading-none">
              {(remaining / 1000).toFixed(1)}s
            </span>
          )}
          {isActive && !onCooldown && (
            <span className="text-[8px] font-bold text-cyan-200 leading-none uppercase tracking-wide">
              active
            </span>
          )}
        </button>
        <CooldownRing pct={pct} color={ringColor} />
      </div>
      <span
        className={[
          "text-[11px] font-bold uppercase tracking-wider leading-none",
          "drop-shadow-[0_1px_3px_rgba(0,0,0,0.8)]",
          isActive ? "text-cyan-200" : ready ? "text-white" : "text-white/40",
        ].join(" ")}
      >
        {label}
      </span>
    </div>
  );
};

const AbilityBarInner = ({
  cheeseCooldownUntil,
  freezeCooldownUntil,
  frozenUntil,
  onCheese,
  onFreeze,
  disabled,
}: AbilityBarProps) => {
  const [localNow, setLocalNow] = useState(() => performance.now());
  const rafRef = useRef(0);
  useEffect(() => {
    const tick = () => {
      setLocalNow(performance.now());
      rafRef.current = requestAnimationFrame(tick);
    };
    rafRef.current = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafRef.current);
  }, []);

  const isFrozen = frozenUntil > localNow;

  return (
    <div className="absolute bottom-3 left-1/2 -translate-x-1/2 z-20 pointer-events-none select-none">
      <div
        className="flex items-end gap-5 px-5 py-3 rounded-2xl pointer-events-auto"
        style={{
          background: "rgba(0,0,0,0.45)",
          backdropFilter: "blur(8px)",
          border: "1px solid rgba(255,255,255,0.12)",
          boxShadow: "0 4px 24px rgba(0,0,0,0.4)",
        }}
      >
        <AbilityButton
          icon="🧀"
          label="Bait"
          cooldownUntil={cheeseCooldownUntil}
          cooldownTotal={CHEESE_CD}
          readyBorderClass="border-amber-400"
          readyBgClass="bg-amber-400/15"
          activeShadow=""
          ringColor="#f59e0b"
          onClick={onCheese}
          disabled={disabled}
        />

        <div
          className="self-center text-white/20 font-bold text-lg leading-none"
          style={{ userSelect: "none" }}
        >
          ·
        </div>

        <AbilityButton
          icon="❄️"
          label="Freeze"
          cooldownUntil={freezeCooldownUntil}
          cooldownTotal={FREEZE_CD}
          isActive={isFrozen}
          readyBorderClass="border-sky-400"
          readyBgClass="bg-sky-400/15"
          activeShadow="0 0 24px rgba(34,211,238,0.8), 0 0 48px rgba(34,211,238,0.3)"
          ringColor="#38bdf8"
          onClick={onFreeze}
          disabled={disabled}
        />
      </div>
    </div>
  );
};

export const AbilityBar = memo(AbilityBarInner);
