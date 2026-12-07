import {createCloud} from './cloud.mjs';

const cloud = createCloud();
const fragment = new URLSearchParams(location.hash.slice(1));
let recoveryToken = fragment.get('type') === 'recovery' ? fragment.get('access_token') : null;
const status = document.getElementById('recovery-status');
const login = document.getElementById('cloud-login');
const resetForm = document.getElementById('recovery-password-form');
const requestPanel = document.getElementById('recovery-request');

if (fragment.has('access_token') || fragment.has('error')) {
  history.replaceState(null, '', location.pathname + location.search + '#publication');
  login.hidden = Boolean(recoveryToken);
  resetForm.hidden = !recoveryToken;
  requestPanel.hidden = Boolean(recoveryToken);
  if (!recoveryToken) {
    requestPanel.open = true;
    status.textContent = 'Taastamislink ei kehti. Telli uus link.';
  }
}

function handle(form, action) {
  form.addEventListener('submit', async event => {
    event.preventDefault();
    const button = form.querySelector('button');
    if (button.disabled) return;
    button.disabled = true;
    try {
      await action(new FormData(form));
    } catch {
      status.textContent = form === resetForm
        ? 'Parooli ei õnnestunud muuta. Proovi teist parooli või värskenda lehte ja telli uus link.'
        : 'Taastamislingi saatmine ebaõnnestus. Proovi hiljem uuesti.';
    } finally {
      button.disabled = false;
    }
  });
}

handle(document.getElementById('recovery-email-form'), async data => {
  await cloud.recover(data.get('email'), 'https://soouni.github.io/tunniplaan/test/admin/');
  status.textContent = 'Kui aadress on registreeritud, saadetakse sinna taastamislink.';
});

handle(resetForm, async data => {
  if (!recoveryToken) return;
  if (data.get('password') !== data.get('confirmation')) {
    status.textContent = 'Paroolid ei kattu.';
    return;
  }
  await cloud.resetPassword(data.get('password'), recoveryToken);
  recoveryToken = null;
  resetForm.reset();
  resetForm.hidden = true;
  login.hidden = false;
  requestPanel.hidden = false;
  status.textContent = 'Parool muudetud. Logi sisse uue parooliga.';
  document.getElementById('cloud-email').focus();
});
