export function createBellAudio(browser = globalThis.window) {
  let context; let disposed = false;
  const supported = () => Boolean(browser?.Notification && (browser.AudioContext || browser.webkitAudioContext));
  return {
    permission: () => supported() ? browser.Notification.permission : 'unavailable',
    async activate() {
      if (disposed || !supported()) return 'unavailable';
      // Audio activation must begin synchronously inside the user's click handler.
      context ||= new (browser.AudioContext || browser.webkitAudioContext)();
      const resumed = context.resume();
      let permission = browser.Notification.permission;
      if (permission === 'default') permission = await browser.Notification.requestPermission();
      await resumed;
      return disposed ? 'unavailable' : permission;
    },
    async play(enabled) {
      if (!enabled || disposed || !context || context.state !== 'running' || browser.Notification.permission !== 'granted') return false;
      try {
        const oscillator = context.createOscillator(); const gain = context.createGain(); const now = context.currentTime;
        oscillator.frequency.setValueAtTime(660, now);
        gain.gain.setValueAtTime(0.07, now); gain.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
        oscillator.connect(gain); gain.connect(context.destination); oscillator.start(); oscillator.stop(now + 0.2);
        return true;
      } catch { return false; }
    },
    dispose() { disposed = true; context?.close().catch(() => {}); },
  };
}
