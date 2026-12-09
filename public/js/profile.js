/**
 * Student Profile page – Update Student Profile (FR-STU-PRF-01..12).
 * The email is shown read-only and is never sent to the server.
 */
import { api } from './api.js';
import {
  initPage, renderSiteHeader, clearFieldErrors, setFieldErrors, setLoading, showAlert, clearAlert, toast,
  enablePasswordReveal, initials, formValues,
} from './ui.js';
import { validateProfileForm, validatePasswordForm } from './validation.js';

const pageAlert = document.getElementById('page-alert');
const profileForm = document.getElementById('profile-form');
const profileAlert = document.getElementById('profile-alert');
const passwordForm = document.getElementById('password-form');
const passwordAlert = document.getElementById('password-alert');
let saved = null;

function fill(profile) {
  saved = profile;
  profileForm.name.value = profile.name;
  document.getElementById('email').value = profile.email;
  profileForm.phoneNumber.value = profile.phoneNumber;
  document.getElementById('summary-name').textContent = profile.name;
  document.getElementById('summary-email').textContent = profile.email;
  document.getElementById('summary-phone').textContent = profile.phoneNumber ? `Phone: ${profile.phoneNumber}` : 'No phone number added';
  document.getElementById('profile-avatar').textContent = initials(profile.name);
  const chip = document.querySelector('.user-chip .uname');
  if (chip) chip.textContent = profile.name;
}

async function load() {
  try {
    const { profile } = await api.get('/api/student/profile');
    fill(profile);
  } catch (error) {
    if (error.status !== 401) showAlert(pageAlert, error.message);
    profileForm.querySelectorAll('input, button').forEach((el) => { el.disabled = true; });
  }
}

profileForm.addEventListener('reset', (event) => {
  event.preventDefault();
  clearFieldErrors(profileForm);
  clearAlert(profileAlert);
  if (saved) fill(saved);
});

profileForm.addEventListener('submit', async (event) => {
  event.preventDefault();
  clearFieldErrors(profileForm);
  clearAlert(profileAlert);

  const values = { name: profileForm.name.value, phoneNumber: profileForm.phoneNumber.value };
  const errors = validateProfileForm(values);
  if (Object.keys(errors).length) {
    showAlert(profileAlert, 'Your profile was not saved. Please correct the highlighted fields.');
    setFieldErrors(profileForm, errors);
    return;
  }

  const restore = setLoading(profileForm.querySelector('button[type="submit"]'), 'Saving…');
  try {
    const data = await api.put('/api/student/profile', values);
    fill(data.profile); // show the updated information (FR-STU-PRF-06)
    showAlert(profileAlert, data.message, 'success');
    toast(data.message);
  } catch (error) {
    showAlert(profileAlert, error.message);
    setFieldErrors(profileForm, error.errors);
  } finally {
    restore();
  }
});

passwordForm.addEventListener('submit', async (event) => {
  event.preventDefault();
  clearFieldErrors(passwordForm);
  clearAlert(passwordAlert);

  const values = formValues(passwordForm);
  const errors = validatePasswordForm(values);
  if (Object.keys(errors).length) {
    showAlert(passwordAlert, 'Your password was not changed. Please correct the highlighted fields.');
    setFieldErrors(passwordForm, errors);
    return;
  }

  const restore = setLoading(passwordForm.querySelector('button[type="submit"]'), 'Updating…');
  try {
    const data = await api.put('/api/student/password', values);
    passwordForm.reset();
    showAlert(passwordAlert, data.message, 'success');
    toast(data.message);
  } catch (error) {
    showAlert(passwordAlert, error.message);
    setFieldErrors(passwordForm, error.errors);
  } finally {
    restore();
  }
});

initPage();
enablePasswordReveal(passwordForm);
renderSiteHeader('profile').then(load);
