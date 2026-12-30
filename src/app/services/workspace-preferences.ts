export function clearLocalDataExceptAppearance() {
  const modes = ['mp.appearance', 'mp.mode'].map((key) => [key, localStorage.getItem(key)] as const);
  localStorage.clear();
  for (const [key, value] of modes) if (value !== null) localStorage.setItem(key, value);
}
