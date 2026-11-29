# Background pattern

`assets/images/pattern-dark.png` and `pattern-light.png` come from `docs/pattern.jpg`
(black lines on white). The image is rotated to portrait and resized to 1200×1800. The lines become
transparent tinted strokes: lavender at about 8% opacity for dark mode, and violet at about 7% for
light mode. They are drawn over the page gradient by `Backdrop` in `src/components/ui.js`.
