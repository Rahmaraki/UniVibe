/**
 * Student Login page (FR-STU-LOG-01..08). On success the student is taken to
 * the events page, or back to the page that asked them to log in.
 */
import { api } from './api.js';
import {
  initPage, renderSiteHeader, formValues, clearFieldErrors, setFieldErrors, setLoading, showAlert, clearAlert,
  enablePasswordReveal, getParam, safeNext, flashNext,
} from './ui.js';
import { validateLoginForm } from './validation.js';

const form = document.getElementById('login-form');
const alertBox = document.getElementById('form-alert');

initPage();
enablePasswordReveal(form);
renderSiteHeader('login').then((user) => {
  if (user && user.role === 'Student') window.location.replace(safeNext('/'));
});

// Coming from the registration page (FR-STU-REG-09, FR-STU-REG-10).
if (getParam('registered')) {
  showAlert(alertBox, 'Account created successfully. Please log in.', 'success');
  form.email.value = getParam('email') || '';
  form.password.focus();
} else if (getParam('next')) {
  showAlert(alertBox, 'Please log in to continue.', 'info');
}
const registerLink = document.getElementById('register-link');
if (getParam('next')) registerLink.href = `/register.html?next=${encodeURIComponent(getParam('next'))}`;

form.addEventListener('submit', async (event) => {
  event.preventDefault();
  clearFieldErrors(form);
  clearAlert(alertBox);

  const values = formValues(form);
  const errors = validateLoginForm(values);
  if (Object.keys(errors).length) {
    showAlert(alertBox, 'Please enter your email address and password.');
    setFieldErrors(form, errors);
    return;
  }

  const restore = setLoading(form.querySelector('button[type="submit"]'), 'Logging in…');
  try {
    const data = await api.post('/api/auth/login', { email: values.email, password: values.password }, { redirectOnAuth: false });
    flashNext(data.message);
    window.location.href = safeNext('/');
  } catch (error) {
    restore();
    showAlert(alertBox, error.message);
    if (error.status === 400) setFieldErrors(form, error.errors);
    form.password.value = '';
    if (error.status === 401) form.password.focus();
  }
});
