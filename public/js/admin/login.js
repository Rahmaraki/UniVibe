/**
 * Administrator Login page (FR-ADM-LOG-01..10). Only accounts with the
 * Administrator role can log in here; a student account gets the same
 * "Invalid email or password" message (FR-ADM-LOG-06).
 */
import { api } from '../api.js';
import {
  initPage, getSession, formValues, clearFieldErrors, setFieldErrors, setLoading, showAlert, clearAlert,
  enablePasswordReveal, getParam, safeNext, flashNext,
} from '../ui.js';
import { validateLoginForm } from '../validation.js';

const form = document.getElementById('admin-login-form');
const alertBox = document.getElementById('form-alert');

initPage();
enablePasswordReveal(form);
getSession().then((user) => {
  if (user && user.role === 'Administrator') window.location.replace(safeNext('/admin/events.html'));
});
if (getParam('next')) showAlert(alertBox, 'Please log in with an administrator account to continue.', 'info');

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
    const data = await api.post('/api/admin/login', values, { redirectOnAuth: false });
    flashNext(data.message);
    const next = safeNext(data.redirect);
    window.location.href = next.startsWith('/admin/') ? next : data.redirect;
  } catch (error) {
    restore();
    showAlert(alertBox, error.message);
    if (error.status === 400) setFieldErrors(form, error.errors);
    form.password.value = '';
  }
});
