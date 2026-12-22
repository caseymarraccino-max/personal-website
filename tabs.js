// Each section is a tab. The address keeps the section's name (#projects), so links and the back button work.
{
  const root = document.documentElement;
  const sections = [...document.querySelectorAll('main > section')];
  const links = [...document.querySelectorAll('.nav__links a[href^="#"]')];
  const label = s => s.id === 'top' ? 'Home' : links.find(a => a.hash === `#${s.id}`).textContent;

  // Links to the tabs on either side, at the end of each one
  sections.forEach((section, i) => {
    if (section.id === 'top') return;
    const turn = document.createElement('nav');
    turn.className = 'turn';
    turn.setAttribute('aria-label', 'Previous and next section');
    [[sections[i - 1], s => `← ${label(s)}`], [sections[i + 1], s => `${label(s)} →`]].forEach(([to, text]) => {
      if (!to) return;
      const a = document.createElement('a');
      a.href = `#${to.id}`;
      a.textContent = text(to);
      turn.append(a);
    });
    if (section.matches('.wrap')) { section.append(turn); return; }
    const wrap = document.createElement('div');
    wrap.className = 'wrap';
    wrap.append(turn);
    section.append(wrap);
  });

  function open(moved) {
    const name = location.hash.slice(1);
    if (moved && name && !sections.some(s => s.id === name)) return; // the skip link
    const section = sections.find(s => s.id === name) || sections[0];
    sections.forEach(s => s.classList.toggle('is-open', s === section));
    links.forEach(a => a.hash === `#${section.id}` ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current'));
    if (!moved) return;
    scrollTo({ top: 0, behavior: 'instant' });
    const title = section.querySelector('h1, h2');
    title.tabIndex = -1;
    title.focus({ preventScroll: true });
  }
  root.classList.add('has-tabs');
  open(false);
  addEventListener('hashchange', () => open(true));
}
