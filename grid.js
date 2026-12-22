// Field notebook: round photo blocks up to whole 24px squares, so the text after them stays on the grid
{
  const square = 24;
  const blocks = document.querySelectorAll('.hero__photo, .deco--sketch, .photos, .case, .globe, .globe__controls, .place__photos');
  const extra = new WeakMap();
  function snap(block) {
    const was = extra.get(block) || 0;
    const height = block.offsetHeight ? parseFloat(getComputedStyle(block).height) : 0;
    const add = height ? (square - height % square) % square : 0;
    if (Math.abs(add - was) < .1) return;
    extra.set(block, add);
    block.style.marginBottom = add ? `calc(${add}px + var(--after, 0px))` : '';
  }
  const watch = new ResizeObserver(list => list.forEach(e => snap(e.target)));
  blocks.forEach(b => watch.observe(b));
}
