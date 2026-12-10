const pages = {
  tunniplaan: ['Tunniplaan', ''],
  ained: ['Õppeained', ''],
  opetajad: ['Õpetajad', 'Õpetajate nimekirja kasutatakse tundide lisamisel ja konfliktide kontrollis.'],
  klassid: ['Klassid', ''],
  huviringid: ['Huviringid', 'Siin saad määrata ringi juhendaja ja osalevad klassid.'],
  ruumid: ['Ruumid', ''],
  sundmused: ['Sündmused', '']
};

function showPage() {
  const hash = location.hash.slice(1);
  const target = document.getElementById(hash);
  const key = Object.hasOwn(pages,hash) ? hash : target?.closest('[data-view]')?.dataset.view || 'opetajad';
  const [title, intro] = pages[key];
  for (const view of document.querySelectorAll('[data-view]')) view.hidden = view.dataset.view !== key;
  for (const link of document.querySelectorAll('.sidebar nav a')) {
    if (link.hash === '#' + key) link.setAttribute('aria-current','page');
    else link.removeAttribute('aria-current');
  }
  document.getElementById('breadcrumb').textContent = title;
  document.getElementById('page-title').textContent = title;
  document.title = title + ' · Halliste tunniplaani haldus';
  document.getElementById('page-intro').textContent = intro;
  document.getElementById('add-teacher').hidden = key !== 'opetajad';
  document.getElementById('add-class').hidden = key !== 'klassid';
  if (target) {
    if (target.tagName === 'DETAILS') target.open = true;
    target.scrollIntoView();
  } else window.scrollTo(0,0);
}
window.addEventListener('hashchange', showPage);
showPage();
