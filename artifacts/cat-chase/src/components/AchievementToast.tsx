import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { ACHIEVEMENTS } from "@/game/achievements";

type Props = {
  newIds: string[];
  onDone: () => void;
};

export const AchievementToast = ({ newIds, onDone }: Props) => {
  const [queue, setQueue] = useState<string[]>(newIds);
  const [visible, setVisible] = useState(true);

  // Stable ref so an inline onDone never causes the timer to restart
  const onDoneRef = useRef(onDone);
  useLayoutEffect(() => { onDoneRef.current = onDone; }, [onDone]);

  useEffect(() => {
    if (queue.length === 0) return;
    setVisible(true);
    const timer = setTimeout(() => {
      setVisible(false);
      setTimeout(() => {
        setQueue((q) => {
          const next = q.slice(1);
          if (next.length > 0) setVisible(true);
          else onDoneRef.current();
          return next;
        });
      }, 400);
    }, 2800);
    return () => clearTimeout(timer);
  }, [queue]); // onDone intentionally excluded — accessed via ref

  const current = queue[0] ? ACHIEVEMENTS.find((a) => a.id === queue[0]) : null;

  return (
    <AnimatePresence>
      {current && visible && (
        <motion.div
          key={current.id}
          initial={{ y: -80, opacity: 0, scale: 0.9 }}
          animate={{ y: 0, opacity: 1, scale: 1 }}
          exit={{ y: -80, opacity: 0, scale: 0.9 }}
          transition={{ type: "spring", stiffness: 320, damping: 22 }}
          className="fixed top-4 left-1/2 -translate-x-1/2 z-[999] w-[min(90vw,340px)]"
        >
          <div className="flex items-center gap-3 bg-card border-2 border-primary rounded-2xl px-4 py-3 shadow-2xl">
            <div className="text-3xl flex-shrink-0">{current.icon}</div>
            <div className="min-w-0">
              <div className="text-[10px] uppercase font-bold tracking-widest text-primary mb-0.5">
                Achievement Unlocked!
              </div>
              <div className="font-display font-bold text-base leading-tight truncate">{current.title}</div>
              <div className="text-xs text-muted-foreground leading-tight">{current.description}</div>
            </div>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
