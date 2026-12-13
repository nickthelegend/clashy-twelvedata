// Loaded first by app/_layout.tsx, before Privy's modules evaluate.
//
// Dev only: styled-components (inside Privy's sign-in UI) calls a hook on purpose to spot styled() made during render,
// and hides React's warning by matching its old wording. React 19.3 reworded it ("Do not call Hooks inside
// useEffect…"), so the deliberate probe leaks as a red dev toast. Production builds skip the probe entirely.
// It fires while Privy's module loads (styled() at module scope), before any app code runs, hence its own module.
// LogBox.ignoreLogs is a no-op on web, so drop that one message here. Dev stacks name the bundle, not the module, so
// the source can't be checked; our own code is covered by `expo lint` (react-hooks/rules-of-hooks).
if (__DEV__ && typeof window !== 'undefined') {
  const err = console.error;
  console.error = (...a: unknown[]) => {
    if (typeof a[0] === 'string' && a[0].startsWith('Do not call Hooks inside useEffect')) return;
    err(...a);
  };
}

export {};
