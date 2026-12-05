// 클래스로직 소개 — '기능 소개' ↔ '요금 · 시작하기 · 자주 묻는 질문'을 옆으로 밀어 바꾼다 (아래로 길어지지 않게).
// 스크립트가 없으면 두 칸이 위아래로 그대로 보인다.
(() => {
  const box = document.getElementById('cl-panes');
  if (!box) return;
  const track = box.querySelector('.cl-track');
  const panes = [...box.querySelectorAll('.cl-pane')];
  const tabs = [...box.querySelectorAll('.cl-tab')];
  const PRICE = ['#pricing', '#start', '#faq'];
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let cur = 'intro';

  box.classList.add('js');
  const paneOf = (name) => panes.find((p) => p.dataset.pane === name);
  panes.forEach((p) => { if (p.dataset.pane !== cur) p.hidden = true; });

  const top = () => box.getBoundingClientRect().top + scrollY - (document.querySelector('.site-header')?.offsetHeight || 0);

  const show = (name, anchor) => {
    const target = anchor ? document.querySelector(anchor) : null;
    const go = () => {
      const y = target && anchor !== '#day' ? target.getBoundingClientRect().top + scrollY - 140 : top();
      scrollTo({ top: Math.max(0, y), behavior: reduce ? 'auto' : 'smooth' });
    };
    tabs.forEach((t) => {
      const on = t.dataset.pane === name;
      t.classList.toggle('is-on', on);
      if (on) t.setAttribute('aria-current', 'true'); else t.removeAttribute('aria-current');
    });
    if (name === cur) { go(); return; }
    const from = paneOf(cur);
    const to = paneOf(name);
    const dir = name === 'price' ? -1 : 1;
    cur = name;
    if (reduce) { to.hidden = false; from.hidden = true; go(); return; }
    // 탭 줄이 화면 밖이면(첫 화면의 '요금 보기' 등) 먼저 탭 줄까지 내려간 다음 밀어야 바뀌는 게 보인다
    const away = Math.abs(scrollY - top()) > 8;
    if (away) scrollTo({ top: Math.max(0, top()), behavior: 'smooth' });
    setTimeout(() => {
      to.hidden = false;
      // 두 칸을 나란히 두고 옆으로 민 다음, 안 보이는 칸은 접는다
      track.classList.add('sliding', dir < 0 ? 'to-left' : 'to-right');
      requestAnimationFrame(() => requestAnimationFrame(() => track.classList.add('go')));
      setTimeout(() => {
        track.classList.remove('sliding', 'to-left', 'to-right', 'go');
        from.hidden = true;
        // 요금 칸의 맨 위(#pricing)나 탭으로 왔으면 이미 제자리 — 더 움직이지 않는다
        if (anchor && anchor !== '#pricing') go();
        else if (!away) scrollTo({ top: Math.max(0, top()), behavior: 'smooth' });
      }, 460);
    }, away ? 650 : 0);
  };

  tabs.forEach((t) => t.addEventListener('click', (e) => {
    e.preventDefault();
    show(t.dataset.pane);
    history.replaceState(null, '', t.dataset.pane === 'price' ? '#pricing' : location.pathname);
  }));
  // 첫 화면의 '요금 보기' 같은, 요금 쪽을 가리키는 링크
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
    paneOf('intro').hidden = true;
    paneOf('price').hidden = false;
    cur = 'price';
    tabs.forEach((t) => t.classList.toggle('is-on', t.dataset.pane === 'price'));
    const el = document.querySelector(location.hash);
    if (el) requestAnimationFrame(() => scrollTo(0, el.getBoundingClientRect().top + scrollY - 140));
  }
})();
