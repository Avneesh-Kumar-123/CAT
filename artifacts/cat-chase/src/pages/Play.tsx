import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link, useLocation } from "wouter";
import { motion, AnimatePresence } from "framer-motion";
import { Play as PlayIcon, RotateCcw, ChevronRight, Home, X, Settings as SettingsIcon, Trophy } from "lucide-react";
import { GameCanvas } from "@/components/GameCanvas";
import { HUD } from "@/components/HUD";
import { VirtualJoystick } from "@/components/VirtualJoystick";
import { Modal } from "@/components/Modal";
import { StarRating } from "@/components/StarRating";
import { SettingsPanel } from "@/components/SettingsPanel";
import { ShareButton } from "@/components/ShareButton";
import { Button } from "@/components/ui/button";
import { LEVELS } from "@/game/levels";
import { sfx, setAudioMuted } from "@/game/audio";
import { recordLevelComplete, updateSettings } from "@/game/storage";
import type { PowerUpKind, SaveData } from "@/game/types";

type Props = {
  levelId: number;
  save: SaveData;
  onSave: (s: SaveData) => void;
};

type Outcome = null | { kind: "win"; stars: number; timeRemaining: number; score: number } | { kind: "lose"; reason: "time" | "trap"; score: number };

const difficultyMul = (d: SaveData["settings"]["difficulty"]) =>
  d === "easy" ? 0.85 : d === "hard" ? 1.18 : 1;

const computeStars = (timeRemaining: number, totalTime: number) => {
  const pct = timeRemaining / totalTime;
  if (pct >= 0.6) return 3;
  if (pct >= 0.3) return 2;
  return 1;
};

export const Play = ({ levelId, save, onSave }: Props) => {
  const [, setLoc] = useLocation();
  const level = useMemo(() => LEVELS.find((l) => l.id === levelId) ?? LEVELS[0]!, [levelId]);
  const [paused, setPaused] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [outcome, setOutcome] = useState<Outcome>(null);
  const [joy, setJoy] = useState({ x: 0, y: 0 });
  const [catchFlash, setCatchFlash] = useState(false);
  const catchFlashTimer = useRef<ReturnType<typeof setTimeout>>();
  const [hud, setHud] = useState<{
    score: number;
    timeLeft: number;
    activePower: { kind: PowerUpKind; until: number } | null;
    now: number;
    miceLeft: number;
    miceTotal: number;
    combo: number;
  }>({
    score: 0,
    timeLeft: level.time,
    activePower: null,
    now: performance.now(),
    miceLeft: level.mouseCount ?? 1,
    miceTotal: level.mouseCount ?? 1,
    combo: 0,
  });

  // sync mute flag with settings
  useEffect(() => {
    setAudioMuted(!save.settings.sound);
  }, [save.settings.sound]);

  const handleCatch = useCallback(
    (timeRemaining: number, score: number) => {
      const stars = computeStars(timeRemaining, level.time);
      sfx.win();
      // brief yellow flash on catch
      clearTimeout(catchFlashTimer.current);
      setCatchFlash(true);
      catchFlashTimer.current = setTimeout(() => setCatchFlash(false), 350);
      const updated = recordLevelComplete(save, level.id, stars, timeRemaining, score);
      onSave(updated);
      setOutcome({ kind: "win", stars, timeRemaining, score });
    },
    [level, save, onSave],
  );

  const handleTimeUp = useCallback((score: number) => {
    setOutcome({ kind: "lose", reason: "time", score });
  }, []);

  const handleTrap = useCallback(() => {
    setOutcome({ kind: "lose", reason: "trap", score: 0 });
  }, []);

  const restart = () => {
    sfx.click();
    setOutcome(null);
    setPaused(false);
    setCatchFlash(false);
    setKey((k) => k + 1);
  };

  const nextLevel = useMemo(
    () => LEVELS.find((l) => l.id === level.id + 1),
    [level.id],
  );

  const canPlayNext = !!nextLevel && save.highestUnlocked >= (nextLevel?.id ?? Infinity);

  const next = () => {
    sfx.click();
    if (nextLevel) {
      setOutcome(null);
      setPaused(false);
      setCatchFlash(false);
      setLoc(`/play/${nextLevel.id}`);
    } else {
      setLoc("/levels");
    }
  };

  const [key, setKey] = useState(0);

  const toggleSound = () => {
    sfx.click();
    onSave(updateSettings(save, { sound: !save.settings.sound }));
  };

  return (
    <div
      className="flex flex-col w-full overflow-hidden"
      style={{ height: "100dvh", background: level.theme.bgGradient[1] }}
    >
      {/* Game area — fills all space except the mobile controls bar */}
      <div className="relative flex-1 min-h-0 overflow-hidden">
        {/* Canvas wrapper: absolute so it always fills its parent fully */}
        <div className="absolute inset-0">
          <GameCanvas
            key={key}
            level={level}
            difficultyMul={difficultyMul(save.settings.difficulty)}
            paused={paused || outcome !== null}
            joystick={joy}
            onCatch={handleCatch}
            onTimeUp={handleTimeUp}
            onTrap={handleTrap}
            onState={setHud}
          />
        </div>

        <HUD
          level={level.id}
          levelName={level.name}
          score={hud.score}
          timeLeft={hud.timeLeft}
          totalTime={level.time}
          activePower={hud.activePower}
          now={hud.now}
          miceLeft={hud.miceLeft}
          miceTotal={hud.miceTotal}
          combo={hud.combo}
          sound={save.settings.sound}
          onPause={() => {
            sfx.click();
            setPaused(true);
          }}
          onToggleSound={toggleSound}
        />

        {/* Catch flash overlay */}
        <AnimatePresence>
          {catchFlash && (
            <motion.div
              key="flash"
              initial={{ opacity: 0.7 }}
              animate={{ opacity: 0 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.35 }}
              className="absolute inset-0 pointer-events-none z-10"
              style={{ background: "radial-gradient(circle, rgba(253,224,71,0.55) 0%, rgba(251,191,36,0.15) 70%, transparent 100%)" }}
            />
          )}
        </AnimatePresence>

        {/* Hint banner — only shows briefly */}
        <HintBanner hint={level.hint} levelId={level.id} />
      </div>

      {/* Mobile controls bar */}
      <div
        className="md:hidden flex-none flex items-center px-5 bg-black/25 backdrop-blur-sm"
        style={{
          height: 140,
          paddingBottom: "max(8px, env(safe-area-inset-bottom))",
        }}
      >
        <VirtualJoystick onChange={(x, y) => setJoy({ x, y })} />
        <div className="ml-auto flex flex-col gap-3 text-white/60 text-xs font-bold text-center select-none pointer-events-none">
          <div className="flex flex-col items-center gap-0.5">
            <span className="text-lg leading-none">🎮</span>
            <span>Drag to move</span>
          </div>
        </div>
      </div>

      {/* Pause modal */}
      <Modal open={paused && !outcome && !settingsOpen}>
        <div className="p-6 text-center">
          <h2 className="font-display text-3xl font-bold mb-1">Paused</h2>
          <p className="text-muted-foreground mb-5">Take a breath, then go catch that mouse.</p>
          <div className="grid gap-2">
            <Button
              size="lg"
              className="font-display font-bold"
              onClick={() => {
                sfx.click();
                setPaused(false);
              }}
              data-testid="button-resume"
            >
              <PlayIcon className="mr-2 h-5 w-5 fill-current" /> Resume
            </Button>
            {nextLevel && (
              <Button
                variant="secondary"
                className="font-display font-bold"
                onClick={next}
                disabled={!canPlayNext}
                data-testid="button-next-level"
                title={canPlayNext ? undefined : "Complete this level to unlock"}
              >
                <ChevronRight className="mr-2 h-4 w-4" /> Next Level
              </Button>
            )}
            <Button
              variant="secondary"
              className="font-display font-bold"
              onClick={restart}
              data-testid="button-restart"
            >
              <RotateCcw className="mr-2 h-4 w-4" /> Restart Level
            </Button>
            <Button
              variant="secondary"
              className="font-display font-bold"
              onClick={() => {
                sfx.click();
                setSettingsOpen(true);
              }}
              data-testid="button-settings"
            >
              <SettingsIcon className="mr-2 h-4 w-4" /> Settings
            </Button>
            <Link href="/">
              <Button variant="ghost" className="w-full font-display font-bold" data-testid="button-quit">
                <Home className="mr-2 h-4 w-4" /> Quit to Menu
              </Button>
            </Link>
          </div>
        </div>
      </Modal>

      {/* Settings panel (accessible from pause) */}
      <SettingsPanel
        open={settingsOpen}
        onClose={() => setSettingsOpen(false)}
        save={save}
        onSave={onSave}
      />

      {/* Level Complete modal */}
      <Modal open={outcome?.kind === "win"}>
        {outcome?.kind === "win" && (
          <WinPanel outcome={outcome} levelId={level.id} onRestart={restart} onNext={next} canPlayNext={canPlayNext} />
        )}
      </Modal>

      {/* Game Over modal */}
      <Modal open={outcome?.kind === "lose"}>
        {outcome?.kind === "lose" && (
          <LosePanel reason={outcome.reason} score={outcome.score} onRestart={restart} />
        )}
      </Modal>
    </div>
  );
};

const WinPanel = ({
  outcome,
  levelId,
  onRestart,
  onNext,
  canPlayNext,
}: {
  outcome: { stars: number; timeRemaining: number; score: number };
  levelId: number;
  onRestart: () => void;
  onNext: () => void;
  canPlayNext: boolean;
}) => {
  const isLast = levelId >= LEVELS.length;
  return (
    <div className="relative overflow-hidden">
      {/* Confetti */}
      <div className="absolute inset-0 overflow-hidden pointer-events-none">
        {Array.from({ length: 28 }).map((_, i) => (
          <motion.div
            key={i}
            initial={{ y: -20, x: Math.random() * 400, rotate: 0, opacity: 1 }}
            animate={{ y: 600, rotate: 360 * (Math.random() > 0.5 ? 1 : -1), opacity: 0 }}
            transition={{ duration: 2 + Math.random(), delay: i * 0.05, ease: "linear" }}
            className="absolute w-2 h-3"
            style={{
              background: ["#fde047", "#fb7185", "#a78bfa", "#34d399", "#60a5fa"][i % 5],
              left: `${Math.random() * 100}%`,
              borderRadius: "2px",
            }}
          />
        ))}
      </div>

      {/* Header */}
      <div className="bg-gradient-to-br from-primary to-secondary px-6 pt-6 pb-5 text-center text-primary-foreground">
        <motion.div
          initial={{ scale: 0, rotate: -10 }}
          animate={{ scale: 1, rotate: 0 }}
          transition={{ type: "spring", stiffness: 300, damping: 18 }}
          className="text-4xl mb-2"
        >
          🎉
        </motion.div>
        <motion.h2
          initial={{ scale: 0 }}
          animate={{ scale: 1 }}
          transition={{ type: "spring", stiffness: 300, delay: 0.1 }}
          className="font-display text-3xl sm:text-4xl font-bold drop-shadow-md"
        >
          LEVEL COMPLETE!
        </motion.h2>
        <p className="font-bold mt-1 opacity-90">
          {isLast ? "You beat the Mouse King!" : `Level ${levelId} cleared!`}
        </p>
      </div>

      {/* Stats */}
      <div className="p-5 text-center space-y-4">
        <div className="flex justify-center">
          <StarRating stars={outcome.stars} size={44} animate />
        </div>
        <div className="grid grid-cols-2 gap-3 text-center">
          <div className="bg-muted rounded-2xl p-3">
            <div className="text-xs uppercase font-bold text-muted-foreground">Time Left</div>
            <div className="font-display font-bold text-2xl">{outcome.timeRemaining.toFixed(1)}s</div>
          </div>
          <div className="bg-muted rounded-2xl p-3">
            <div className="text-xs uppercase font-bold text-muted-foreground">Score</div>
            <div className="font-display font-bold text-2xl">{outcome.score.toLocaleString()}</div>
          </div>
        </div>
        <div className="grid gap-2 pt-1">
          <motion.div
            whileTap={{ scale: 0.96 }}
            whileHover={{ scale: 1.02 }}
          >
            <Button
              size="lg"
              className="w-full font-display font-bold text-lg h-13"
              onClick={onNext}
              data-testid="button-next"
            >
              {isLast ? (
                <><Trophy className="mr-2 h-5 w-5" /> Back to Levels</>
              ) : (
                <>Next Level <ChevronRight className="ml-2 h-5 w-5" /></>
              )}
            </Button>
          </motion.div>
          <motion.div whileTap={{ scale: 0.96 }}>
            <Button
              variant="secondary"
              className="w-full font-display font-bold"
              onClick={onRestart}
              data-testid="button-replay"
            >
              <RotateCcw className="mr-2 h-4 w-4" /> Replay Level
            </Button>
          </motion.div>
          <ShareButton score={outcome.score} />
          <Link href="/">
            <Button variant="ghost" className="w-full font-display font-bold">
              <Home className="mr-2 h-4 w-4" /> Menu
            </Button>
          </Link>
        </div>
      </div>
    </div>
  );
};

const LosePanel = ({
  reason,
  score,
  onRestart,
}: {
  reason: "time" | "trap";
  score: number;
  onRestart: () => void;
}) => (
  <div>
    {/* Header */}
    <div className="bg-gradient-to-br from-destructive to-rose-700 px-6 pt-6 pb-5 text-center text-destructive-foreground">
      <motion.div
        initial={{ scale: 0.4, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        transition={{ type: "spring", stiffness: 260, damping: 16 }}
        className="text-4xl mb-2"
      >
        {reason === "trap" ? "🪤" : "⏰"}
      </motion.div>
      <motion.div
        initial={{ rotate: 0 }}
        animate={{ rotate: [0, -8, 8, -6, 0] }}
        transition={{ duration: 0.5 }}
      >
        <h2 className="font-display text-4xl font-bold drop-shadow-md">GAME OVER</h2>
      </motion.div>
      <p className="font-bold mt-1 opacity-90 text-sm">
        {reason === "trap" ? "You stepped in a trap! 🪤" : "Time's up — the mouse got away! 🐭"}
      </p>
    </div>

    {/* Body */}
    <div className="p-5 grid gap-2">
      {score > 0 && (
        <div className="bg-muted rounded-2xl p-3 text-center mb-1">
          <div className="text-xs uppercase font-bold text-muted-foreground">Final Score</div>
          <div className="font-display font-bold text-2xl">{score.toLocaleString()}</div>
        </div>
      )}
      <motion.div whileTap={{ scale: 0.96 }} whileHover={{ scale: 1.02 }}>
        <Button
          size="lg"
          className="w-full font-display font-bold text-lg"
          onClick={onRestart}
          data-testid="button-retry"
        >
          <RotateCcw className="mr-2 h-5 w-5" /> Restart Level
        </Button>
      </motion.div>
      <ShareButton score={score} />
      <Link href="/levels">
        <Button variant="secondary" className="w-full font-display font-bold">
          Choose Level
        </Button>
      </Link>
      <Link href="/">
        <Button variant="ghost" className="w-full font-display font-bold">
          <Home className="mr-2 h-4 w-4" /> Quit to Menu
        </Button>
      </Link>
    </div>
  </div>
);

const HintBanner = ({ hint, levelId }: { hint: string; levelId: number }) => {
  const [show, setShow] = useState(true);
  useEffect(() => {
    setShow(true);
    const t = setTimeout(() => setShow(false), 4000);
    return () => clearTimeout(t);
  }, [levelId]);
  return (
    <div
      className="absolute bottom-3 inset-x-0 flex justify-center pointer-events-none z-10 px-4 transition-all duration-500 ease-out"
      style={{
        opacity: show ? 1 : 0,
        transform: show ? "translateY(0)" : "translateY(50px)",
      }}
    >
      <div className="bg-card/95 backdrop-blur border-2 border-primary rounded-full px-5 py-2 shadow-lg max-w-sm text-center">
        <span className="font-display font-bold text-sm">{hint}</span>
      </div>
    </div>
  );
};
