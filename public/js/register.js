/**
 * Student Registration page (FR-STU-REG-01..12). On success the student is
 * directed to the login page with a confirmation message.
 */
import { api } from './api.js';
import {
  initPage, renderSiteHeader, formValues, clearFieldErrors, setFieldErrors, setLoading, showAlert, clearAlert,
  enablePasswordReveal, getParam,
} from './ui.js';
import { validateRegistrationForm } from './validation.js';

const form = document.getElementById('register-form');
const alertBox = document.getElementById('form-alert');

initPage();
enablePasswordReveal(form);
renderSiteHeader('register');

form.addEventListener('submit', async (event) => {
  event.preventDefault();
  clearFieldErrors(form);
  clearAlert(alertBox);

  const values = formValues(form);
  const errors = validateRegistrationForm(values);
  if (Object.keys(errors).length) {
    showAlert(alertBox, 'Please correct the highlighted fields.');
    setFieldErrors(form, errors);
    return;
  }

  const restore = setLoading(form.querySelector('button[type="submit"]'), 'Creating account…');
  try {
    const data = await api.post('/api/auth/register', values);
    const next = getParam('next');
    window.location.href = next ? `${data.redirect}&next=${encodeURIComponent(next)}` : data.redirect;
  } catch (error) {
    restore();
    showAlert(alertBox, error.message);
    setFieldErrors(form, error.errors);
    form.password.value = '';
    form.confirmPassword.value = '';
    if (error.status === 409) {
      alertBox.querySelector('p').insertAdjacentHTML('beforeend', ' <a href="/login.html">Log in instead</a>.');
    }
  }
});
