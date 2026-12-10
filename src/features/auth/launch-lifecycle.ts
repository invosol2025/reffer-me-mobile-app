/** A native animation or accessibility callback must never hold the app forever. */
export function startLaunchMotion({ reducedMotion, animate, onReady, maximumDuration = 3000 }: {
  reducedMotion: () => Promise<boolean>;
  animate: (complete: () => void) => () => void;
  onReady: () => void;
  maximumDuration?: number;
}) {
  let active = true;
  let completed = false;
  let stop: (() => void) | undefined;
  const complete = () => {
    if (!active || completed) return;
    completed = true;
    clearTimeout(deadline);
    onReady();
  };
  const deadline = setTimeout(complete, maximumDuration);
  void Promise.resolve().then(reducedMotion).then(reduced => {
    if (!active || completed) return;
    if (reduced) complete();
    else stop = animate(complete);
  }).catch(complete);
  return () => { active = false; clearTimeout(deadline); stop?.(); };
}
