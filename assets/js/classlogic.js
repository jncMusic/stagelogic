// 클래스로직 소개 — '기능 소개' ↔ '요금 · 시작하기 · 자주 묻는 질문'을 화면째 옆으로 넘긴다 (아래로 길어지지 않게).
// 메뉴와 탭 줄은 그대로 두고, 그 아래 화면 전체가 왼쪽/오른쪽으로 바뀐다. 새 화면은 맨 위부터 보인다.
// 스크립트가 없으면 두 칸이 위아래로 그대로 보인다.
(() => {
  const box = document.getElementById('cl-panes');
  if (!box) return;
  const panes = [...box.querySelectorAll('.cl-pane')];
  const tabs = [...box.querySelectorAll('.cl-tab')];
  const PRICE = ['#pricing', '#start', '#faq'];
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const root = document.documentElement;
  const paneOf = (name) => panes.find((p) => p.dataset.pane === name);
  const saved = { intro: 0, price: 0 };   // 돌아오면 보던 자리로
  let cur = 'intro';
  let busy = false;

  box.classList.add('js');

  // 새로 보이는 화면의 첫 화면분은 나타나기 효과 없이 바로 보이게 (넘어오는 동안 흐릿하지 않게)
  const settle = (pane) => {
    const now = [...pane.querySelectorAll('.rv:not(.in)')].filter((el) => el.getBoundingClientRect().top < innerHeight);
    now.forEach((el) => { el.style.transition = 'none'; el.classList.add('in'); });
    setTimeout(() => now.forEach((el) => { el.style.transition = ''; }), 50);
  };

  const apply = (name, anchor) => {
    saved[cur] = scrollY;
    cur = name;
    panes.forEach((p) => { p.hidden = p.dataset.pane !== name; });
    tabs.forEach((t) => {
      const on = t.dataset.pane === name;
      t.classList.toggle('is-on', on);
      if (on) t.setAttribute('aria-current', 'true'); else t.removeAttribute('aria-current');
    });
    const el = anchor && anchor !== '#pricing' ? document.querySelector(anchor) : null;
    const y = el ? el.getBoundingClientRect().top + scrollY - 140 : (anchor ? 0 : saved[name]);
    scrollTo({ top: Math.max(0, y), behavior: 'instant' });
    settle(paneOf(name));
  };

  const show = (name, anchor) => {
    if (busy) return;
    if (name === cur) {
      const el = anchor && anchor !== '#pricing' ? document.querySelector(anchor) : null;
      scrollTo({ top: el ? el.getBoundingClientRect().top + scrollY - 140 : 0, behavior: reduce ? 'auto' : 'smooth' });
      return;
    }
    if (reduce || !document.startViewTransition) { apply(name, anchor); return; }
    busy = true;
    const dir = name === 'price' ? 'cl-fwd' : 'cl-back';
    root.classList.add(dir);
    const vt = document.startViewTransition(() => apply(name, anchor));
    vt.finished.finally(() => { root.classList.remove(dir); busy = false; });
  };

  panes.forEach((p) => { if (p.dataset.pane !== cur) p.hidden = true; });

  tabs.forEach((t) => t.addEventListener('click', (e) => {
    e.preventDefault();
    show(t.dataset.pane, t.dataset.pane === 'price' ? '#pricing' : null);
    history.replaceState(null, '', t.dataset.pane === 'price' ? '#pricing' : location.pathname);
  }));
  // 첫 화면의 '요금 보기'처럼 요금 쪽을 가리키는 링크
  document.querySelectorAll('a[href^="#"]').forEach((a) => {
    const h = a.getAttribute('href');
    if (!PRICE.includes(h) || a.classList.contains('cl-tab')) return;
    a.addEventListener('click', (e) => {
      e.preventDefault();
      show('price', h);
      history.replaceState(null, '', h);
    });
  });
  // 다른 화면에서 /classlogic/#pricing · #faq 로 들어온 경우
  if (PRICE.includes(location.hash)) {
    const h = location.hash;
    if ('scrollRestoration' in history) history.scrollRestoration = 'manual';
    apply('price', h);
    // 브라우저가 페이지를 다 읽고 나서 #faq 로 한 번 더 붙이면 탭 줄 밑에 가리므로, 다 읽은 뒤 자리를 다시 잡는다
    addEventListener('load', () => apply('price', h), { once: true });
  }
})();
