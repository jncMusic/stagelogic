// 스테이지로직 컴퍼니 — 공통 스크립트

// 대표 연락처. 확정되면 여기만 채우면 문의 화면과 꼬리말에 함께 반영된다.
const CONTACT = {
  email: 'stagelogic@naver.com',
  phone: '010-5713-0050',
};

// 모바일 메뉴 열고 닫기
const toggle = document.querySelector('.nav-toggle');
const nav = document.getElementById('site-nav');
if (toggle && nav) {
  toggle.addEventListener('click', () => {
    const open = nav.classList.toggle('open');
    toggle.setAttribute('aria-expanded', String(open));
  });
}

// 연락처 채우기. 값이 없으면 '준비 중'으로 둔다.
document.querySelectorAll('[data-contact]').forEach((el) => {
  const key = el.dataset.contact;
  const value = CONTACT[key];
  if (!value) {
    el.textContent = '준비 중';
    return;
  }
  const href = key === 'email' ? `mailto:${value}` : `tel:${value.replace(/[^0-9+]/g, '')}`;
  el.innerHTML = '';
  const a = document.createElement('a');
  a.href = href;
  a.textContent = value;
  el.appendChild(a);
});

// 포트폴리오 분야별 거르기
const filters = document.querySelector('.filters');
if (filters) {
  const works = document.querySelectorAll('.work');
  const apply = (category) => {
    filters.querySelectorAll('button').forEach((b) => {
      b.setAttribute('aria-pressed', String(b.dataset.filter === category));
    });
    works.forEach((w) => {
      w.hidden = category !== 'all' && w.dataset.category !== category;
    });
  };
  filters.addEventListener('click', (e) => {
    const btn = e.target.closest('button[data-filter]');
    if (btn) apply(btn.dataset.filter);
  });
  // /portfolio/#stage 처럼 들어오면 그 분야만 보여 준다.
  const fromHash = location.hash.slice(1);
  if (['stage', 'web', 'solution'].includes(fromHash)) apply(fromHash);
}

// 문의 양식은 /assets/js/ask.js 에 있다 (문의 화면에서만 불러온다).

// 내려가면서 내용이 하나씩 펼쳐지는 효과. <body data-reveal> 인 화면에서만 (공개 화면 전부, 2026-12-05).
// 움직임 줄이기를 켠 사람과 오래된 브라우저에는 그냥 보여 준다.
if (document.body.hasAttribute('data-reveal') && 'IntersectionObserver' in window
    && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
  const targets = document.querySelectorAll([
    '.page-head .wrap > *', '.section-title', '.lede', '.photo-card', '.case', '.cases-more',
    '.sample-card', '.photo-split > img', '.line-list > div', '.plan', '.diag', '.ai-note',
    '.care-rules li', '.pay-steps li', '.cl-notes li', '.num-steps li', '.faq details',
    '.faq-more', '.photo-band .btn',
    // 다른 화면들
    '.card', '.scene', '.split > *', '.cl-maker-line', '.cl-hero-shot', '.act', '.works-list > *',
    '.timeline .year', '.pack', '.sub-col', '.doc h2', '.doc .shot', '.doc-table',
  ].join(','));
  const io = new IntersectionObserver((entries) => {
    entries.forEach((en) => {
      if (!en.isIntersecting) return;
      en.target.classList.add('in');
      io.unobserve(en.target);
    });
  }, { rootMargin: '0px 0px -8% 0px', threshold: 0.12 });
  const set = new Set(targets);
  targets.forEach((el) => {
    // 같은 줄에 놓인 것들은 조금씩 늦게 나와 차례로 펼쳐지게
    const sibs = [...el.parentElement.children].filter((c) => set.has(c));
    el.style.setProperty('--d', `${Math.min(sibs.indexOf(el), 6) * 0.08}s`);
    el.classList.add('rv');
    io.observe(el);
  });
}
