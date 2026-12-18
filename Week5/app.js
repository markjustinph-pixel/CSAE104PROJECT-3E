'use strict';

const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const KEY = { users: 'pcnl_users', session: 'pcnl_session', msgs: 'pcnl_messages', notices: 'pcnl_notices' };
const NOTICE_CATEGORIES = ['academic', 'administrative', 'events', 'urgent'];
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
const PAGES = ['home', 'notices', 'posts', 'academics', 'events', 'about', 'contact'];
const load = (k, d, area = localStorage) => { try { return JSON.parse(area.getItem(k)) ?? d; } catch { return d; } };
const save = (k, v, area = localStorage) => { try { area.setItem(k, JSON.stringify(v)); return true; } catch { return false; } };
const getSession = () => load(KEY.session, null, sessionStorage) || load(KEY.session, null);
const THEME_KEY = 'pcnl_theme';
const themeToggle = $('#theme-toggle');
let themeAnimationTimer;
let themeTransitionId = 0;
function applyTheme(isDark, animate = false) {
  clearTimeout(themeAnimationTimer);
  themeToggle.classList.toggle('theme-animating', animate);
  document.body.classList.toggle('dark-mode', isDark);
  themeToggle.setAttribute('aria-pressed', String(isDark));
  const label = isDark ? 'Light mode' : 'Dark mode';
  themeToggle.setAttribute('aria-label', `Switch to ${label.toLowerCase()}`);
  themeToggle.title = `Switch to ${label.toLowerCase()}`;
  $('.theme-label', themeToggle).textContent = label;
  if (animate) {
    themeAnimationTimer = setTimeout(() => themeToggle.classList.remove('theme-animating'), 1100);
  }
}
applyTheme(load(THEME_KEY, 'light') === 'dark');
themeToggle.addEventListener('click', () => {
  const isDark = !document.body.classList.contains('dark-mode');
  if (typeof document.startViewTransition === 'function') {
    const rect = themeToggle.getBoundingClientRect();
    const x = rect.left + rect.width / 2;
    const y = rect.top + rect.height / 2;
    const radius = Math.max(
      Math.hypot(x, y),
      Math.hypot(innerWidth - x, y),
      Math.hypot(x, innerHeight - y),
      Math.hypot(innerWidth - x, innerHeight - y)
    );
    const root = document.documentElement;
    root.style.setProperty('--theme-wipe-x', `${x}px`);
    root.style.setProperty('--theme-wipe-y', `${y}px`);
    root.style.setProperty('--theme-wipe-radius', `${radius}px`);
    const transitionId = ++themeTransitionId;
    const transition = document.startViewTransition(() => applyTheme(isDark, true));
    const clearOrigin = () => {
      if (transitionId !== themeTransitionId) return;
      root.style.removeProperty('--theme-wipe-x');
      root.style.removeProperty('--theme-wipe-y');
      root.style.removeProperty('--theme-wipe-radius');
    };
    transition.finished.then(clearOrigin, clearOrigin);
  } else {
    applyTheme(isDark, true);
  }
  if (!save(THEME_KEY, isDark ? 'dark' : 'light')) toast('Could not save your theme preference.', 'error');
});

async function hash(text) {
  if (window.crypto && crypto.subtle) {
    const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
    return [...new Uint8Array(buf)].map(b => b.toString(16).padStart(2, '0')).join('');
  }
  return btoa(unescape(encodeURIComponent(text)));
}
const validEmail = v => /^\S+@\S+\.\S+$/.test(v);
const gate = $('#auth-gate');
let focusTimer;
let authCloseTimer;
let authSwitchTimer;
function openAuth(mode = 'login') {
  clearTimeout(authCloseTimer);
  const signup = mode === 'signup';
  const wasOpen = gate.classList.contains('auth-open');
  if (wasOpen) {
    setAuthMode(signup, true);
    return;
  }
  gate.classList.remove('auth-mode-switching');
  openSignup(signup, false);
  void gate.offsetWidth;
  gate.classList.add('auth-open');
  focusTimer = setTimeout(() => {
    (signup ? $('#reg-name') : $('#login-email')).focus({ preventScroll: true });
  }, reduced ? 0 : 250);
}
function resetPasswordVisibility(scope = gate) {
  $$('.password-toggle', scope).forEach(btn => {
    const input = document.getElementById(btn.dataset.passwordToggle);
    if (input) input.type = 'password';
    btn.setAttribute('aria-pressed', 'false');
    btn.setAttribute('aria-label', 'Show password');
  });
}
function closeAuth() {
  clearTimeout(focusTimer);
  clearTimeout(authCloseTimer);
  clearTimeout(authSwitchTimer);
  resetPasswordVisibility();
  gate.classList.remove('auth-open', 'auth-mode-switching', 'leaving');
  authCloseTimer = setTimeout(() => {
    if (!gate.classList.contains('auth-open')) gate.classList.remove('signup-open');
  }, 380);
}
const isMember = () => document.body.classList.contains('is-member');
function updateAccessControls() {
  const canWrite = isMember();
  $('#notice-composer').hidden = !canWrite;
  $('#notice-post-prompt').hidden = canWrite;
  $('#contact-form').querySelectorAll('input, textarea, button').forEach(control => {
    control.disabled = !canWrite;
  });
  const msg = $('#contact-msg');
  msg.className = 'form-msg';
  msg.textContent = canWrite ? '' : 'Sign in to send a message.';
  $$('.bookmark').forEach(button => {
    button.disabled = !canWrite;
    button.title = canWrite ? 'Save notice' : 'Sign in to save notices';
  });
  $$('.post-delete-btn').forEach(button => {
    button.hidden = !canWrite;
    button.disabled = !canWrite;
  });
}
const openSignup = (open, focus = true) => {
  resetPasswordVisibility();
  gate.classList.toggle('signup-open', open);
  $('#signup-error').textContent = '';
  $('#signup-ok').textContent = '';
  clearTimeout(focusTimer);
  if (focus) focusTimer = setTimeout(() => {
    (open ? $('#reg-name') : $('#login-email')).focus({ preventScroll: true });
  }, reduced ? 0 : 250);
};
function setAuthMode(signup, focus = false) {
  const isSwitching = gate.classList.contains('auth-open')
    && gate.classList.contains('signup-open') !== signup;
  if (isSwitching && !reduced) {
    clearTimeout(authSwitchTimer);
    gate.classList.remove('auth-mode-switching');
    void $('.auth-stage').offsetWidth;
    gate.classList.add('auth-mode-switching');
    authSwitchTimer = setTimeout(() => gate.classList.remove('auth-mode-switching'), 360);
  }
  openSignup(signup, focus);
}
document.addEventListener('keydown', e => {
  if (e.key === 'Escape' && gate.classList.contains('auth-open')) closeAuth();
});
$$('.password-toggle', gate).forEach(btn => {
  btn.addEventListener('click', () => {
    const input = document.getElementById(btn.dataset.passwordToggle);
    if (!input) return;
    const show = input.type === 'password';
    input.type = show ? 'text' : 'password';
    btn.setAttribute('aria-pressed', String(show));
    btn.setAttribute('aria-label', show ? 'Hide password' : 'Show password');
  });
});
$('#open-signup').addEventListener('click', () => setAuthMode(true, true));
$('#open-login').addEventListener('click', () => setAuthMode(false, true));
$('#top-signup').addEventListener('click', () => openAuth('signup'));
$('#top-signin').addEventListener('click', () => openAuth('login'));
$('#continue-guest').addEventListener('click', () => {
  setTimeout(() => {
    closeAuth();
    updateAccessControls();
    show(currentPage(), false);
    toast('Browsing as a guest. Sign in to save notices or send messages.');
  }, reduced ? 0 : 300);
});
$('#close-auth').addEventListener('click', closeAuth);
$('#notice-post-login').addEventListener('click', () => openAuth('login'));
document.addEventListener('pointerdown', e => {
  if (!gate.classList.contains('auth-open') || gate.contains(e.target) || e.target.closest('#top-signup, #top-signin')) return;
  closeAuth();
});
updateAccessControls();

$('#signup_form').addEventListener('submit', async e => {
  e.preventDefault();
  const err = $('#signup-error');
  $('#signup-ok').textContent = '';
  const name = $('#reg-name').value.trim();
  const email = $('#reg-email').value.trim().toLowerCase();
  const pass = $('#reg-pass').value;
  if (!name) return err.textContent = 'Enter your full name.';
  if (!validEmail(email)) return err.textContent = 'Enter a valid email address.';
  if (pass.length < 6) return err.textContent = 'Password needs at least 6 characters.';
  const users = load(KEY.users, []);
  if (users.some(u => u.email === email)) return err.textContent = 'That email is already registered.';
  const saved = await withLoading($('.btn-submit', e.target), async () => {
    users.push({ name, email, pass: await hash(pass) });
    return save(KEY.users, users);
  }, 700, 'Creating account...');
  if (!saved) {
    err.textContent = 'Could not save your account. Check your browser storage and try again.';
    return;
  }
  e.target.reset();
  resetPasswordVisibility(e.target);
  $('#login-email').value = email;
  $('#login-pass').value = '';
  $('#login-error').textContent = '';
  $('#login-ok').textContent = 'Account created. Sign in to continue.';
  setAuthMode(false);
  focusTimer = setTimeout(() => $('#login-email').focus({ preventScroll: true }), reduced ? 0 : 350);
});

$('#login_form').addEventListener('submit', async e => {
  e.preventDefault();
  const err = $('#login-error');
  $('#login-ok').textContent = err.textContent = '';
  const email = $('#login-email').value.trim().toLowerCase();
  const pass = $('#login-pass').value;
  if (!email || !pass) return err.textContent = 'Enter your email and password.';
  const user = await withLoading($('.btn-submit', e.target), async () => {
    const u = load(KEY.users, []).find(x => x.email === email);
    return u && u.pass === await hash(pass) ? u : null;
  }, 900, 'Logging in...');
  if (!user) return err.textContent = 'Email or password is incorrect.';
  const s = { name: user.name, email };
  if (!save(KEY.session, s, $('#remember-me').checked ? localStorage : sessionStorage)) {
    err.textContent = 'Could not start your session. Check your browser storage and try again.';
    return;
  }
  e.target.reset();
  resetPasswordVisibility(e.target);
  enter(true);
});

const modal = $('#logout-modal');
function openModal() {
  modal.hidden = false;
  requestAnimationFrame(() => modal.classList.add('open'));
  $('#logout-cancel').focus();
}
function closeModal(refocus = true) {
  modal.classList.remove('open');
  setTimeout(() => { modal.hidden = true; }, reduced ? 0 : 300);
  if (refocus) $('#logout').focus();
}
function doLogout() {
  try { sessionStorage.removeItem(KEY.session); localStorage.removeItem(KEY.session); } catch { /* blocked */ }
  history.replaceState(null, '', location.pathname);
  closeAuth();
  document.body.classList.replace('is-member', 'is-guest');
  updateAccessControls();
  show('home', false);
  toast('You have been logged out.');
}
$('#logout').addEventListener('click', e => { e.preventDefault(); openModal(); });
$('#logout-cancel').addEventListener('click', () => closeModal());
$('#logout-confirm').addEventListener('click', () => { closeModal(false); doLogout(); });
modal.addEventListener('click', e => { if (e.target === modal) closeModal(); });
addEventListener('keydown', e => { if (e.key === 'Escape' && !modal.hidden) closeModal(); });

function enter(animated) {
  const go = () => {
    document.body.classList.replace('is-guest', 'is-member');
    closeAuth();
    const s = getSession();
    $('#logout').title = `Log Out (${s.name})`;
    $('#ct-name').value = s.name;
    $('#ct-email').value = s.email;
    updateAccessControls();
    show(currentPage(), animated ? 'skeleton' : false);
    if (animated) toast(`Welcome back, ${s.name.split(' ')[0]}!`);
  };
  if (animated) {                    
    gate.classList.add('leaving');
    setTimeout(go, 450);
  } else go();
}

const currentPage = () => {
  const p = location.hash.slice(1);
  return PAGES.includes(p) ? p : 'home';
};

let navTimer;
function show(page, animate) {
  clearTimeout(navTimer);
  const title = $(`#page-${page}`).dataset.title;
  $$('#nav a').forEach(a => a.classList.toggle('active', a.dataset.page === page));
  $('#current-page').textContent = title;
  document.title = `${title[0] + title.slice(1).toLowerCase()} · PCNL Campus Notice`;
  if (innerWidth <= 768) document.body.classList.remove('menu-toggled');  
  scrollTo(0, 0);

  const reveal = () => {
    $('#page-loader').hidden = true;
    $('#page-skeleton').hidden = true;
    $$('.page').forEach(s => s.hidden = s.id !== `page-${page}`);
    fitReadMore();
  };
  if (!animate) return reveal();

  $$('.page').forEach(s => s.hidden = true);
  const sk = animate === 'skeleton';       
  $(sk ? '#page-skeleton' : '#page-loader').hidden = false;
  const bar = $('#nav-progress');
  bar.classList.remove('run');
  void bar.offsetWidth;                       
  bar.classList.add('run');
  navTimer = setTimeout(reveal, sk ? 2000 : 600);
}
addEventListener('hashchange', () => {
  if (PAGES.includes(location.hash.slice(1))) show(currentPage(), true);
});
document.addEventListener('click', e => {
  if (e.target.closest('a[href="#"]')) e.preventDefault();             
});

$('#hamburger').addEventListener('click', () => document.body.classList.toggle('menu-toggled'));

let cat = 'all';
let noticesFetchState = 'idle';
function applyFilter() {
  const q = $('#notice-search').value.trim().toLowerCase();
  const cards = $$('#notices-grid .notice-card');
  let n = 0;
  cards.forEach(c => {
    const ok = (cat === 'all' || (cat === 'saved' ? saved.has($('h3', c).textContent) : c.dataset.cat === cat)) && (!q || c.textContent.toLowerCase().includes(q));
    c.hidden = !ok;
    if (ok) n++;
  });
  cards.filter(c => !c.hidden).forEach((c, i) => replay(c, i));
  $$('#filter-bar .filter-btn').forEach(b => b.classList.toggle('active', b.dataset.cat === cat));
  if (noticesFetchState === 'loading') {
    $('#notice-count').textContent = 'Loading notices...';
    $('#notices-empty').hidden = true;
    return;
  }
  if (noticesFetchState === 'error' && cards.length === 0) {
    $('#notice-count').textContent = '';
    $('#notices-empty').hidden = true;
    return;
  }
  $('#notice-count').textContent = `Showing ${n} of ${cards.length} notices`;
  $('#notices-empty').hidden = n > 0;
  fitReadMore();
}
$('#filter-bar').addEventListener('click', e => {
  const b = e.target.closest('.filter-btn');
  if (b) { cat = b.dataset.cat; applyFilter(); }
});
$('#notice-search').addEventListener('input', applyFilter);

const searchFocusLayer = $('#search-focus-layer');
const searchFocusField = $('#search-focus-field');
const searchFocusLabel = $('#search-focus-label');
const searchFocusSubmit = $('#search-focus-submit');
const searchFocusCancel = $('#search-focus-cancel');
let activeSearchSource;
let activeSearchInput;
let activeSearchOrigin;
let searchFocusCloseTimer;
let suppressSearchFocus = false;
function syncSearchFocusValue() {
  if (!activeSearchSource || !activeSearchInput) return;
  activeSearchSource.value = activeSearchInput.value;
  if (activeSearchSource.id === 'notice-search') {
    activeSearchSource.dispatchEvent(new Event('input', { bubbles: true }));
  }
}
function closeSearchFocus(restoreFocus = true) {
  if (!activeSearchSource) return;
  const source = activeSearchSource;
  syncSearchFocusValue();
  searchFocusLayer.classList.remove('open');
  clearTimeout(searchFocusCloseTimer);
  searchFocusCloseTimer = setTimeout(() => {
    searchFocusLayer.hidden = true;
    searchFocusField.replaceChildren();
    document.body.classList.remove('search-focus-open');
    activeSearchOrigin.classList.remove('search-focus-origin');
    activeSearchSource = activeSearchInput = activeSearchOrigin = null;
    if (restoreFocus && source.isConnected && !source.closest('[hidden]')) {
      suppressSearchFocus = true;
      source.focus({ preventScroll: true });
      suppressSearchFocus = false;
    }
  }, 300);
}
function openSearchFocus(source) {
  if (suppressSearchFocus || activeSearchSource) return;
  activeSearchSource = source;
  activeSearchInput = source.cloneNode(false);
  activeSearchInput.id = 'search-focus-input';
  activeSearchInput.className = 'search-focus-input';
  activeSearchInput.value = source.value;
  activeSearchOrigin = source.id === 'hero-q' ? $('#hero-search') : source;
  activeSearchOrigin.classList.add('search-focus-origin');
  searchFocusField.replaceChildren(activeSearchInput);
  searchFocusLabel.textContent = source.getAttribute('aria-label') || source.placeholder;
  searchFocusSubmit.textContent = source.id === 'hero-q' ? 'Search' : 'Done';
  document.body.classList.add('search-focus-open');
  searchFocusLayer.hidden = false;
  const focusedInput = activeSearchInput;
  focusedInput.addEventListener('input', syncSearchFocusValue);
  focusedInput.addEventListener('keydown', e => {
    if (e.key === 'Enter') {
      e.preventDefault();
      searchFocusSubmit.click();
    }
  });
  requestAnimationFrame(() => {
    if (activeSearchInput !== focusedInput) return;
    searchFocusLayer.classList.add('open');
    focusedInput.focus({ preventScroll: true });
  });
}
[$('#hero-q'), $('#notice-search')].forEach(input => {
  input.addEventListener('focus', e => openSearchFocus(e.currentTarget));
  input.addEventListener('click', e => openSearchFocus(e.currentTarget));
});
searchFocusSubmit.addEventListener('click', () => {
  if (!activeSearchSource) return;
  const isHeroSearch = activeSearchSource.id === 'hero-q';
  syncSearchFocusValue();
  closeSearchFocus(!isHeroSearch);
  if (isHeroSearch) $('#hero-search').requestSubmit();
});
searchFocusCancel.addEventListener('click', () => closeSearchFocus());
searchFocusLayer.addEventListener('click', e => {
  if (e.target === searchFocusLayer || e.target.classList.contains('search-focus-backdrop')) {
    closeSearchFocus();
  }
});
searchFocusLayer.addEventListener('keydown', e => {
  if (e.key === 'Escape') {
    closeSearchFocus();
    return;
  }
  if (e.key !== 'Tab' || !activeSearchInput) return;
  const focusable = [activeSearchInput, searchFocusSubmit, searchFocusCancel];
  if (e.shiftKey && document.activeElement === focusable[0]) {
    e.preventDefault();
    focusable.at(-1).focus();
  } else if (!e.shiftKey && document.activeElement === focusable.at(-1)) {
    e.preventDefault();
    focusable[0].focus();
  }
});

$('#hero-search').addEventListener('submit', e => {                         
  e.preventDefault();
  cat = 'all';
  $('#notice-search').value = $('#hero-q').value.trim();
  applyFilter();
  location.hash = '#notices';
});

document.addEventListener('click', e => {
  const b = e.target.closest('.notice-read-more');
  if (!b) return;
  const card = b.closest('.notice-card');
  const open = card.classList.toggle('expanded');
  b.innerHTML = open ? 'Show less &uarr;' : 'Read more &rarr;';
  const body = $('.notice-body', card);
  body.style.maxHeight = open ? body.scrollHeight + 'px' : '';
});
function fitReadMore() {                  
  $$('.page:not([hidden]) .notice-card:not([hidden]):not(.expanded)').forEach(c => {
    const body = $('.notice-body', c);
    $('.notice-read-more', c).hidden = body.scrollHeight <= body.clientHeight + 1;
  });
}
addEventListener('resize', () => {
  $$('.notice-card.expanded .notice-body').forEach(b => b.style.maxHeight = b.scrollHeight + 'px');
  fitReadMore();
});

const today = new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Manila' });   
$$('.event-card').forEach(c => {
  if (c.dataset.date < today) {
    c.classList.add('past');
    $('h3', c).insertAdjacentHTML('beforeend', '<span class="past-tag">Past</span>');
  }
});

$('#contact-form').addEventListener('submit', e => {
  e.preventDefault();
  const msg = $('#contact-msg');
  if (!isMember()) {
    msg.className = 'form-msg error';
    msg.textContent = 'Sign in to send a message.';
    return;
  }
  const d = { name: $('#ct-name').value.trim(), email: $('#ct-email').value.trim(), subject: $('#ct-subject').value.trim(), message: $('#ct-msg').value.trim() };
  msg.className = 'form-msg error';
  msg.textContent = '';
  if (Object.values(d).some(v => !v)) return msg.textContent = 'Fill in every field before sending.';
  if (!validEmail(d.email)) return msg.textContent = 'Enter a valid email address.';
  msg.className = 'form-msg';

  const li = document.createElement('li');
  li.className = 'sent-item sending';
  li.innerHTML = '<span class="sent-state"></span><div class="sent-text"><strong></strong><small></small></div><span class="sent-status">Sending...</span>';
  $('strong', li).textContent = d.subject;
  $('small', li).textContent = d.message;
  const list = $('#sent-list');
  list.prepend(li);
  while (list.children.length > 3) list.lastChild.remove();
  $('#ct-subject').value = $('#ct-msg').value = '';

  setTimeout(() => {
    const ok = save(KEY.msgs, [...load(KEY.msgs, []), { ...d, at: new Date().toISOString() }]);
    li.classList.remove('sending');
    li.classList.add(ok ? 'sent' : 'failed');
    $('.sent-status', li).textContent = ok ? 'Sent' : 'Not sent';
    if (ok) return toast('Message sent');
    $('#ct-subject').value = d.subject;
    $('#ct-msg').value = d.message;
    msg.className = 'form-msg error';
    msg.textContent = 'Your message could not be saved. It is back in the form, so you can try again.';
    toast('Message not sent', 'error');
  }, reduced ? 0 : 1500);
});

const tick = () => {
  $('#live-pst').textContent = new Date().toLocaleString('en-PH', {
    timeZone: 'Asia/Manila', weekday: 'long', year: 'numeric', month: 'long', day: 'numeric',
    hour: 'numeric', minute: '2-digit', second: '2-digit'
  });
};
tick();
setInterval(tick, 1000);

async function withLoading(btn, work, min = 700, label = 'Please wait...') {
  const original = btn.innerHTML;
  btn.classList.add('loading');
  btn.disabled = true;
  btn.innerHTML = `<span class="btn-spinner"></span>${label}`;
  try {
    const [result] = await Promise.all([work(), new Promise(r => setTimeout(r, reduced ? 0 : min))]);
    return result;
  } finally {
    btn.innerHTML = original;
    btn.classList.remove('loading');
    btn.disabled = false;
  }
}

function toast(text, type = 'ok') {
  const t = document.createElement('div');
  t.className = 'toast ' + type;
  const icon = document.createElement('span');
  icon.className = 'toast-icon';
  icon.textContent = type === 'error' ? '!' : '✓';
  const msg = document.createElement('span');
  msg.textContent = text;
  t.append(icon, msg);
  $('#toasts').append(t);
  setTimeout(() => { t.classList.add('out'); setTimeout(() => t.remove(), 350); }, 3200);
}

document.addEventListener('click', e => {
  const b = e.target.closest('.btn-submit, .auth-guest-btn, .hero-search button, .filter-btn');
  if (!b || b.disabled || reduced) return;
  const r = b.getBoundingClientRect(), size = Math.max(r.width, r.height) * 2;
  const dot = document.createElement('span');
  dot.className = 'ripple';
  dot.style.cssText = `width:${size}px;height:${size}px;left:${e.clientX - r.left - size / 2}px;top:${e.clientY - r.top - size / 2}px`;
  b.append(dot);
  setTimeout(() => dot.remove(), 650);
});

function replay(el, i = 0) {
  el.style.setProperty('--d', Math.min(i, 6) * 70 + 'ms');
  el.classList.remove('in');
  void el.offsetWidth;
  el.classList.add('in');
}
const revealThreshold = 0.1;
const io = 'IntersectionObserver' in window
  ? new IntersectionObserver(list => list.forEach(entry => {
    const visible = entry.isIntersecting;
    if (!visible) entry.target.style.removeProperty('--d');
    entry.target.classList.toggle('in', visible);
  }), { threshold: revealThreshold })
  : null;
$$('.notice-card, .event-card, .card, .section-head').forEach(el => {
  el.classList.add('reveal');
  io ? io.observe(el) : el.classList.add('in');
});

const toTop = $('#to-top');
addEventListener('scroll', () => toTop.classList.toggle('show', scrollY > 300), { passive: true });
toTop.addEventListener('click', () => scrollTo({ top: 0, behavior: reduced ? 'auto' : 'smooth' }));
const SAVED_KEY = 'pcnl_saved';
const saved = new Set(load(SAVED_KEY, []));
function paintBookmarks() {
  $$('.bookmark').forEach(b => {
    const on = saved.has(b.dataset.key);
    b.classList.toggle('on', on);
    b.setAttribute('aria-pressed', on);
    b.setAttribute('aria-label', on ? 'Remove from saved' : 'Save notice');
    b.disabled = !isMember();
    b.title = isMember() ? 'Save notice' : 'Sign in to save notices';
  });
}
function addBookmark(card) {
  const b = document.createElement('button');
  b.type = 'button';
  b.className = 'bookmark';
  b.dataset.key = $('h3', card).textContent;
  b.innerHTML = '<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path d="M6 3h12a1 1 0 0 1 1 1v17l-7-4-7 4V4a1 1 0 0 1 1-1z"/></svg>';
  card.append(b);
}
function createNoticeCard(notice, options = {}) {
  if (!notice || typeof notice.title !== 'string' || !notice.title.trim()) return null;
  const rawCategory = typeof notice.category === 'string' ? notice.category.toLowerCase() : 'academic';
  if (!NOTICE_CATEGORIES.includes(rawCategory)) return null;
  const authorName = typeof notice.author === 'string' && notice.author.trim() ? notice.author.trim() : 'Campus Notice';

  const paragraphs = Array.isArray(notice.paragraphs)
    ? notice.paragraphs.filter(p => typeof p === 'string' && p.trim())
    : (typeof notice.message === 'string' && notice.message.trim() ? [notice.message] : []);
  if (paragraphs.length === 0) return null;

  const card = document.createElement('article');
  card.className = `notice-card ${rawCategory}`;
  card.dataset.cat = rawCategory;

  const badge = document.createElement('div');
  badge.className = `notice-badge ${rawCategory}`;
  badge.textContent = rawCategory.toUpperCase();
  card.append(badge);

  if (typeof notice.date === 'string' && notice.date.trim()) {
    const date = document.createElement('div');
    date.className = 'notice-date';
    date.textContent = notice.date;
    card.append(date);
  } else if (notice.createdAt) {
    const createdAt = new Date(notice.createdAt);
    if (!Number.isNaN(createdAt.getTime())) {
      const date = document.createElement('div');
      date.className = 'notice-date';
      date.textContent = createdAt.toLocaleString();
      card.append(date);
    }
  }

  const title = document.createElement('h3');
  title.textContent = notice.title;

  const body = document.createElement('div');
  body.className = 'notice-body';
  paragraphs.forEach(text => {
    const p = document.createElement('p');
    p.textContent = text;
    body.append(p);
  });

  if (Array.isArray(notice.list) && notice.list.length > 0) {
    const ul = document.createElement('ul');
    ul.className = 'notice-list';
    notice.list.forEach(item => {
      const li = document.createElement('li');
      if (item && typeof item === 'object' && typeof item.label === 'string') {
        const strong = document.createElement('strong');
        strong.textContent = `${item.label} `;
        li.append(strong, document.createTextNode(typeof item.text === 'string' ? item.text : ''));
      } else if (typeof item === 'string') {
        li.textContent = item;
      }
      ul.append(li);
    });
    body.append(ul);
  }

  const meta = document.createElement('div');
  meta.className = 'notice-meta';
  const author = document.createElement('span');
  author.className = 'notice-source';
  author.textContent = authorName;
  const actions = document.createElement('div');
  actions.className = 'notice-meta-actions';
  const readMore = document.createElement('button');
  readMore.type = 'button';
  readMore.className = 'notice-read-more';
  readMore.innerHTML = 'Read more &rarr;';
  actions.append(readMore);

  if (options.allowDelete && notice.id !== undefined) {
    const delBtn = document.createElement('button');
    delBtn.type = 'button';
    delBtn.className = 'post-delete-btn';
    delBtn.dataset.deleteId = String(notice.id);
    delBtn.textContent = 'Delete';
    delBtn.hidden = !isMember();
    delBtn.disabled = !isMember();
    actions.append(delBtn);
  }

  meta.append(author, actions);
  card.append(title, body, meta);
  return card;
}

let fetchedNotices = [];
let activeNoticeAbort = null;

function setNoticesUi(state, errorMessage = '') {
  const panels = [
    {
      wrap: $('#home-notices-status'),
      loading: $('#home-notices-loading'),
      error: $('#home-notices-error'),
      errorText: $('#home-notices-error-text')
    },
    {
      wrap: $('#notices-status'),
      loading: $('#notices-loading'),
      error: $('#notices-error'),
      errorText: $('#notices-error-text')
    }
  ];
  panels.forEach(p => {
    if (!p.wrap) return;
    p.wrap.hidden = state === 'ready';
    p.loading.hidden = state !== 'loading';
    p.error.hidden = state !== 'error';
    if (state === 'error') p.errorText.textContent = errorMessage;
  });
}

function attachCardBehaviors(card, withBookmark = true) {
  card.classList.add('reveal');
  io ? io.observe(card) : card.classList.add('in');
  if (withBookmark) addBookmark(card);
}

function renderAllNotices() {
  const noticesGrid = $('#notices-grid');
  const homeGrid = $('#home-notices-grid');
  const postsGrid = $('#posts-grid');
  noticesGrid.replaceChildren();
  homeGrid.replaceChildren();
  postsGrid.replaceChildren();

  const storedNotices = load(KEY.notices, []);
  let validPostsCount = 0;
  if (Array.isArray(storedNotices)) {
    storedNotices.forEach(notice => {
      const boardCard = createNoticeCard(notice);
      if (boardCard) {
        attachCardBehaviors(boardCard, true);
        noticesGrid.append(boardCard);
      }
      const postCard = createNoticeCard(notice, { allowDelete: true });
      if (postCard) {
        attachCardBehaviors(postCard, false);
        postsGrid.append(postCard);
        validPostsCount++;
      }
    });
  }
  $('#posts-empty').hidden = validPostsCount > 0;

  if (Array.isArray(fetchedNotices)) {
    fetchedNotices.forEach(notice => {
      const card = createNoticeCard(notice);
      if (!card) return;
      attachCardBehaviors(card, true);
      noticesGrid.append(card);
    });

    const featured = fetchedNotices.filter(n => n.featured);
    const homeItems = (featured.length > 0 ? featured : fetchedNotices).slice(0, 2);
    homeItems.forEach(notice => {
      const card = createNoticeCard(notice);
      if (!card) return;
      attachCardBehaviors(card, true);
      homeGrid.append(card);
    });
  }

  paintBookmarks();
  applyFilter();
  fitReadMore();
}

async function loadNotices() {
  if (activeNoticeAbort) activeNoticeAbort.abort();
  const controller = new AbortController();
  activeNoticeAbort = controller;

  noticesFetchState = 'loading';
  setNoticesUi('loading');
  renderAllNotices();

  try {
    const response = await fetch('notices.json', { cache: 'no-store', signal: controller.signal });
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    const data = await response.json();
    if (!Array.isArray(data)) throw new TypeError('The notices data file must contain a JSON array.');
    if (activeNoticeAbort !== controller) return;
    fetchedNotices = data;
    noticesFetchState = 'ready';
    setNoticesUi('ready');
    renderAllNotices();
  } catch (error) {
    if (error && error.name === 'AbortError') return;
    if (activeNoticeAbort !== controller) return;
    fetchedNotices = [];
    noticesFetchState = 'error';
    setNoticesUi('error', 'Could not load notices. Check your connection or local server and try again.');
    renderAllNotices();
  }
}

$$('[data-retry-notices]').forEach(btn => {
  btn.addEventListener('click', () => loadNotices());
});

$('#posts-grid').addEventListener('click', e => {
  const delBtn = e.target.closest('.post-delete-btn');
  if (!delBtn) return;
  if (!isMember()) return toast('Sign in to manage posts.', 'error');
  const id = delBtn.dataset.deleteId;
  const current = load(KEY.notices, []);
  const next = Array.isArray(current) ? current.filter(item => String(item.id) !== id) : [];
  if (!save(KEY.notices, next)) {
    toast('Could not delete post. Try again.', 'error');
    return;
  }
  renderAllNotices();
  toast('Post deleted.');
});

$('#notice-form').addEventListener('submit', e => {
  e.preventDefault();
  const status = $('#notice-form-msg');
  status.className = 'form-msg';
  status.textContent = '';
  if (!isMember()) {
    status.classList.add('error');
    status.textContent = 'Sign in to publish a post.';
    openAuth('login');
    return;
  }

  const session = getSession();
  const title = $('#notice-title').value.trim();
  const message = $('#notice-message').value.trim();
  const category = $('#notice-category').value;
  if (!session || !title || !message) {
    status.classList.add('error');
    status.textContent = 'Enter a title and message before publishing.';
    return;
  }

  const notice = { id: Date.now(), title, message, category, author: session.name, createdAt: new Date().toISOString() };
  const notices = load(KEY.notices, []);
  if (!save(KEY.notices, [notice, ...(Array.isArray(notices) ? notices : [])])) {
    status.classList.add('error');
    status.textContent = 'Could not save your post. Check your browser storage and try again.';
    return;
  }

  renderAllNotices();
  e.target.reset();
  resetPasswordVisibility(e.target);
  cat = 'all';
  $('#notice-search').value = '';
  applyFilter();
  status.classList.add('ok');
  status.textContent = 'Your post was published and added to the Notices board.';
  toast('Post published');
});

document.addEventListener('click', e => {
  const b = e.target.closest('.bookmark');
  if (!b) return;
  if (!isMember()) return toast('Sign in to save notices.', 'error');
  const key = b.dataset.key, wasSaved = saved.has(key);
  wasSaved ? saved.delete(key) : saved.add(key);          
  paintBookmarks();
  $$('.bookmark').filter(x => x.dataset.key === key).forEach(x => {
    x.classList.remove('pop'); void x.offsetWidth; x.classList.add('pop', 'syncing');
  });
  setTimeout(() => {                                     
    const ok = save(SAVED_KEY, [...saved]);
    $$('.bookmark').forEach(x => x.classList.remove('syncing'));
    if (ok) {
      toast(wasSaved ? 'Removed from saved' : 'Saved for later');
      if (cat === 'saved') applyFilter();
    } else {                                             
      paintBookmarks();
      b.classList.add('shake');
      setTimeout(() => b.classList.remove('shake'), 500);
      toast('Could not save. Try again.', 'error');
    }
  }, reduced ? 0 : 700);
});

loadNotices();
const splash = $('#splash');
setTimeout(() => {
  document.body.classList.add('splash-done');   
  splash.classList.add('hide');                  
  const page = currentPage();
  if (getSession()) enter();
  else show(page, false);
  setTimeout(() => {
    let index = 0;
    $$('.reveal', $(`#page-${page}`)).forEach(el => {
      const rect = el.getBoundingClientRect();
      if (rect.bottom > 28 && rect.top < innerHeight - 28 && rect.right > 0 && rect.left < innerWidth) {
        replay(el, index++);
      }
    });
  }, reduced ? 0 : 350);
  setTimeout(() => splash.remove(), 5000);
}, reduced ? 2000 : 4000);

document.addEventListener('click', e => {
  const card = e.target.closest('.notice-card');
  if (!card || e.target.closest('a, button') || String(getSelection()).trim()) return;
  const b = $('.notice-read-more', card);
  if (b && !b.hidden) b.click();
});
