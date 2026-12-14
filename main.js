'use strict';

const $ = selector => document.querySelector(selector);
const all = selector => [...document.querySelectorAll(selector)];
const icon = id => '<svg class="ico" aria-hidden="true"><use href="#' + id + '"/></svg>';
const pad = number => String(number).padStart(2, '0');
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const mobile = matchMedia('(max-width: 900px)');
const tr = (en, turkish) => language === 'tr' ? turkish : en;
const local = pair => tr(...pair);

let language = 'en';
try {
  if (localStorage.getItem('oe-v5-language') === 'tr') language = 'tr';
} catch { /* Local storage can be disabled for files. */ }

// Header and in-page navigation
const mast = $('.mast');
const menu = $('.mobile-toggle');
function toggleMenu(open) {
  mast.classList.toggle('menu-open', open);
  menu.setAttribute('aria-expanded', open);
}
menu.addEventListener('click', e => {
  const opening = !mast.classList.contains('menu-open');
  toggleMenu(opening);
  if (opening && e.detail === 0) $('#navigation a').focus();
});
document.addEventListener('click', e => {
  if (!mast.contains(e.target) || e.target.closest('.mast a')) toggleMenu(false);
});
document.addEventListener('keydown', e => {
  if (e.key === 'Escape' && mast.classList.contains('menu-open')) {
    toggleMenu(false);
    menu.focus();
  }
});
mast.addEventListener('focusout', e => {
  if (e.relatedTarget && !mast.contains(e.relatedTarget)) toggleMenu(false);
});
mobile.addEventListener('change', () => toggleMenu(false));

const navigation = all('#navigation a').map(a => [a, $(a.hash)]);
function markSection() {
  const y = mast.offsetHeight + 80;
  for (const [a, section] of navigation) {
    const box = section.getBoundingClientRect();
    if (box.top <= y && box.bottom > y) a.setAttribute('aria-current', 'location');
    else a.removeAttribute('aria-current');
  }
}
window.addEventListener('scroll', markSection, { passive: true });

// Keep the two previews first, with all ten rigs in the same filterable grid.
const products = $('.products');
for (const rig of rigs) {
  const card = document.createElement('a');
  card.dataset.app = rig.tool;
  card.href = rig.url;
  card.target = '_blank';
  card.rel = 'noopener';
  card.innerHTML = '<span class="cover"><img loading="lazy" alt="" src="' + rig.src +
    '"></span><h3>' + rig.title + ' | ' + rig.tool + icon('up-right') + '</h3>';
  products.append(card);
}
all('[data-tool]').forEach(button => button.addEventListener('click', () => {
  const tool = button.dataset.tool;
  all('[data-tool]').forEach(other => other.setAttribute('aria-pressed', other === button));
  let count = 0;
  for (const card of products.children) {
    card.hidden = tool !== 'all' && tool !== card.dataset.app;
    if (!card.hidden) count++;
  }
  $('#product-title sup').textContent = pad(count);
}));

// Work carousel, alternate index and native project dialog
const gallery = $('#gallery');
const viewButton = $('#change-view');
const modal = $('#project');
const art = project => '<span class="art ' + project.id + '"><img src="assets/work/' + project.id + '.webp" alt=""></span>';
let indexMode = false;
let currentProject = 0;
function projectList() {
  gallery.innerHTML = projects.map((p,i) =>
    '<button type="button" class="entry" aria-haspopup="dialog" data-project="' + i + '">' +
    art(p) + '<strong>' + p.title + '</strong><small>' + local(p.role) + '</small>' +
    '<span class="date">' + local(p.date) + '</span>' + icon('up-right') + '</button>'
  ).join('');
  updateView();
}
function progress() {
  if (indexMode) return;
  const indicator = $('.runway span');
  indicator.style.width = (gallery.clientWidth / gallery.scrollWidth) * 100 + '%';
  indicator.style.transform = 'translateX(' + (gallery.scrollLeft / gallery.clientWidth) * 100 + '%)';
}
function updateView() {
  $('#work').classList.toggle('index-mode', indexMode);
  viewButton.setAttribute('aria-pressed', indexMode);
  viewButton.innerHTML = icon(indexMode ? 'grid' : 'list') + '<span>' +
    (indexMode ? tr('Gallery', 'Galeri') : tr('Project index','Tüm projeler')) + '</span>';
  progress();
}
viewButton.addEventListener('click', () => {
  indexMode = !indexMode;
  updateView();
  gallery.scrollLeft = 0;
});
function moveGallery(dir) {
  const max = gallery.scrollWidth - gallery.clientWidth;
  const step = gallery.children[1].offsetLeft - gallery.firstElementChild.offsetLeft;
  let left = gallery.scrollLeft + step * dir;
  if (dir > 0 && gallery.scrollLeft >= max - 2) left = 0;
  if (dir < 0 && gallery.scrollLeft <= 2) left = max;
  gallery.scrollTo({ left, behavior: reduced.matches ? 'instant' : 'smooth' });
}
$('#work-prev').addEventListener('click', () => moveGallery(-1));
$('#work-next').addEventListener('click', () => moveGallery(1));
gallery.addEventListener('scroll', progress, {passive:true});
new ResizeObserver(() => { progress(); markSection(); }).observe(gallery);

const toolTranslations = {
  'Control rigs':'Kontrol rigleri', 'Cinematics':'Sinematik', 'Editing':'Kurgu',
  'Gameplay animation':'Oyun içi animasyon', 'Animation':'Animasyon',
  'Trailer editing':'Fragman kurgusu', 'Rigging':'Rigleme'
};
function openProject(i) {
  currentProject = (i + projects.length) % projects.length;
  const p = projects[currentProject];
  $('#detail').innerHTML = art(p) +
    '<div class="project-info"><div class="facts"><span>' + local(p.kind) + '</span><span>' + local(p.date) + '</span></div>' +
    '<h2 id="project-name">' + p.title + '</h2><h3>' + local(p.role) + '</h3><p>' + local(p.description) + '</p>' +
    '<div class="tech">' + p.tools.map(t => '<span>' + tr(t,toolTranslations[t] || t) + '</span>').join('') + '</div>' +
    p.links.map(link => '<a class="text-link" rel="noopener" target="_blank" href="' + link.url + '">' +
      local(link.label) + icon('up-right') + '</a>').join('') + '</div>';
  $('#project-count').textContent = pad(currentProject+1) + ' / ' + pad(projects.length);
  if (!modal.open) modal.showModal();
  modal.scrollTop = 0;
}
gallery.addEventListener('click', e => {
  const item = e.target.closest('.entry');
  if (item) openProject(+item.dataset.project);
});
$('#dismiss').addEventListener('click', () => modal.close());
$('#next-project').addEventListener('click', () => openProject(currentProject + 1));
modal.addEventListener('click', e => {
  const box = modal.getBoundingClientRect();
  if (e.target === modal && (e.clientX < box.left || e.clientX > box.right ||
      e.clientY < box.top || e.clientY > box.bottom)) modal.close();
});
modal.addEventListener('keydown', e => {
  if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') openProject(currentProject + (e.key === 'ArrowRight' ? 1 : -1));
});

// About and employment
const tabs = all('.about-tabs [role=tab]');
function chooseTab(selected) {
  tabs.forEach(tab => {
    const active = tab === selected;
    tab.setAttribute('aria-selected', active);
    tab.tabIndex = active ? 0 : -1;
    document.getElementById(tab.getAttribute('aria-controls')).hidden = !active;
  });
}
tabs.forEach((tab,index) => {
  tab.addEventListener('click', () => chooseTab(tab));
  tab.addEventListener('keydown', e => {
    const next = { ArrowLeft: index - 1, ArrowRight: index + 1, Home: 0, End: tabs.length-1 }[e.key];
    if (next === undefined) return;
    e.preventDefault();
    const target = tabs[(next + tabs.length) % tabs.length];
    chooseTab(target);
    target.focus();
  });
});
function career() {
  const jobs = all('#positions details');
  $('#positions').innerHTML = positions.map((p,i) =>
    '<details' + (jobs[i]?.open ? ' open' : '') + '><summary><strong>' + p.studio + '</strong>' +
    '<span class="role">' + local(p.role) + '</span><span class="date">' + local(p.date) +
    '</span><i aria-hidden="true"></i></summary><div class="job-detail"><small>' + local(p.location) +
    '</small><p>' + local(p.description) + '</p></div></details>'
  ).join('');
}

// The static copy stays readable in English without a network request.
const translations = [
  ...all('[data-tr]').map(el => [el, null, el.textContent, el.dataset.tr]),
  ...all('[data-label]').map(el => [el, 'aria-label', el.getAttribute('aria-label'), el.dataset.label])
];
function setLanguage(next) {
  language = next;
  document.documentElement.lang = language;
  document.title = 'Oguz Emir — ' + tr('Technical Artist','Teknik Sanatçı');
  all('[data-lang]').forEach(b => b.setAttribute('aria-pressed', b.dataset.lang === language));
  for (const [el, attribute, en, turkish] of translations) {
    if (attribute) el.setAttribute(attribute,tr(en,turkish));
    else el.textContent = tr(en,turkish);
  }
  projectList();
  career();
  markSection();
}
all('[data-lang]').forEach(b => b.addEventListener('click', () => {
  if (language !== b.dataset.lang) {
    setLanguage(b.dataset.lang);
    try { localStorage.setItem('oe-v5-language', language); } catch {}
  }
}));
setLanguage(language);

const clock = new Intl.DateTimeFormat('en-GB', {timeZone:'Europe/Istanbul',hour:'2-digit',minute:'2-digit'});
function updateTime() {
  $('#istanbul').textContent = clock.format(new Date());
}
updateTime();
setInterval(updateTime, 15000);
$('#year').textContent = new Date().getFullYear();
let copyTimer;
$('#copy-mail').addEventListener('click', async () => {
  const email = $('#email');
  let done = false;
  try {
    await navigator.clipboard.writeText(email.textContent);
    done = true;
  } catch {
    const selection = getSelection();
    selection.selectAllChildren(email);
    try { done = document.execCommand('copy'); } catch {}
    if (done) selection.removeAllRanges();
  }
  $('#copied').textContent = done ? tr('Copied!', 'Kopyalandı!') : tr('Select and copy','Seçip kopyala');
  clearTimeout(copyTimer);
  copyTimer = setTimeout(() => { $('#copied').textContent = ''; }, 2400);
});
