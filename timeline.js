// Experience timeline: fills in the bar for the job on screen, and a click on a bar goes to that job
{
  const bars = [...document.querySelectorAll('.timeline button')];
  const jobs = bars.map(b => document.getElementById(b.dataset.job));
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  function mark() {
    if (!jobs[0].offsetHeight) return; // its tab is closed
    const atEnd = innerHeight + scrollY >= document.documentElement.scrollHeight - 2;
    const now = atEnd ? jobs.length - 1 : Math.max(0, jobs.findLastIndex(j => j.getBoundingClientRect().top < innerHeight * .4));
    bars.forEach((b, i) => b.classList.toggle('is-now', i === now));
  }
  bars.forEach((b, i) => b.addEventListener('click', () => {
    jobs[i].scrollIntoView({ behavior: calm.matches ? 'instant' : 'smooth' });
    const title = jobs[i].querySelector('h3');
    title.tabIndex = -1;
    title.focus({ preventScroll: true });
  }));
  addEventListener('scroll', mark, { passive: true });
  addEventListener('resize', mark);
  addEventListener('hashchange', mark);
  mark();
}
