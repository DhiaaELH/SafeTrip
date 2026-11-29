# Backgrounds

- `assets/images/pattern-dark.png` / `pattern-light.png` come from `docs/pattern.jpg`. The pattern is shrunk
  to 480×320 and repeated in a mirrored grid (mirroring makes the joins seamless) on a 1200×1800 canvas.
  The lines become transparent tinted strokes: lavender at about 13% for dark mode, violet at about 10%
  for light mode. They are drawn over the page gradient by `Backdrop` in `src/components/ui.js`, which
  every screen except login uses.
- `assets/images/login-background.jpg` comes from `docs/loginbackground.jpg` and is used only by the login screen.
