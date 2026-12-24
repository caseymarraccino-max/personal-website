// The opening photo. The button shows the others in a random order, each one once before any repeats.
// The page always opens on the first photo, which is written in index.html. An entry with a video plays it, silent and looping.
{
  const photos = [
    { src: 'img/nv5-deck-pour.jpg' },
    { src: 'img/opening-bridge-team.jpg', caption: '2026 Steel Bridge Team' },
    { src: 'img/opening-cville.jpg', video: 'video/opening-cville.mp4', caption: 'Cville at sunrise' },
    { src: 'img/opening-garden.jpg', caption: 'UVA beating UConn at the Garden' },
    { src: 'img/opening-san-pedro.jpg', caption: 'Overlooking San Pedro La Laguna' },
    { src: 'img/opening-study-abroad.jpg', caption: 'Study abroad friends' },
    { src: 'img/opening-grand-canyon.jpg', caption: 'Grand Canyoning' },
    { src: 'img/opening-bike.jpg', caption: 'My beautiful bike' },
    { src: 'img/opening-basketball.jpg', caption: 'Me getting rim stuffed' },
    { src: 'img/opening-atitlan-cliff-jump.jpg', caption: 'Lake Atitlán cliff jump' },
    { src: 'img/opening-uva-field-rush.jpg', caption: 'UVA field rush' },
    { src: 'img/opening-ultimate-frisbee.jpg', video: 'video/opening-ultimate-frisbee.mp4', caption: 'Short-lived ultimate frisbee days' },
  ];
  const figure = document.querySelector('.hero__photo');
  const img = figure.querySelector('img');
  const caption = figure.querySelector('figcaption');
  const button = figure.querySelector('.hero__more');
  photos[0].caption = caption.textContent;
  photos[0].alt = img.alt;
  let now = 0;
  let next;
  let left = photos.map((_, i) => i).slice(1);
  const draw = () => {
    if (!left.length) left = photos.map((_, i) => i).filter(i => i !== now);
    next = left.splice(Math.floor(Math.random() * left.length), 1)[0];
  };
  draw();
  let video;
  const load = i => { const p = photos[i]; if (!p.file) { p.file = new Image(); p.file.src = p.src; } return p.file; };

  button.hidden = false;
  // Fetch the next photo as soon as someone reaches for the button
  ['pointerenter', 'focus'].forEach(e => button.addEventListener(e, () => load(next)));
  button.addEventListener('click', async () => {
    const want = now = next;
    draw();
    try { await load(want).decode(); } catch {}
    if (want !== now) return; // clicked again while it loaded
    const p = photos[now];
    video?.remove();
    video = null;
    img.src = p.src;
    img.alt = p.alt || p.caption;
    img.hidden = !!p.video;
    if (p.video) {
      video = document.createElement('video');
      Object.assign(video, { src: p.video, poster: p.src, muted: true, loop: true, playsInline: true, controls: true });
      video.setAttribute('aria-label', p.caption);
      img.after(video);
      if (!matchMedia('(prefers-reduced-motion: reduce)').matches) video.play().catch(() => {});
    }
    caption.textContent = p.caption;
    load(next);
  });
  // Leaving the tab pauses the video
  addEventListener('hashchange', () => setTimeout(() => { if (video && !figure.getClientRects().length) video.pause(); }));
}
