/**
 * Client-side checks that mirror the server rules (src/utils/validation.js).
 * They give immediate feedback; the server still validates every request.
 */
export const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
export const PHONE_PATTERN = /^\+?\d{7,15}$/;

export function validateRegistrationForm(v) {
  const errors = {};
  if (!v.name.trim()) errors.name = 'Name is required.';
  if (!v.email.trim()) errors.email = 'Email is required.';
  else if (!EMAIL_PATTERN.test(v.email.trim())) errors.email = 'Please enter a valid email address.';
  if (!v.password) errors.password = 'Password is required.';
  else if (v.password.length < 8) errors.password = 'Password must be at least 8 characters.';
  if (!v.confirmPassword) errors.confirmPassword = 'Confirm Password is required.';
  else if (v.password && v.password !== v.confirmPassword) errors.confirmPassword = 'Passwords do not match.';
  return errors;
}

export function validateLoginForm(v) {
  const errors = {};
  if (!v.email.trim()) errors.email = 'Email is required.';
  if (!v.password) errors.password = 'Password is required.';
  return errors;
}

export function validateProfileForm(v) {
  const errors = {};
  if (!v.name.trim()) errors.name = 'Name is required.';
  const phone = v.phoneNumber.replace(/\s+/g, '');
  if (phone && !PHONE_PATTERN.test(phone)) errors.phoneNumber = 'Phone number may contain digits only, with an optional leading +.';
  return errors;
}

export function validatePasswordForm(v) {
  const errors = {};
  if (!v.currentPassword) errors.currentPassword = 'Current password is required.';
  if (!v.newPassword) errors.newPassword = 'New password is required.';
  else if (v.newPassword.length < 8) errors.newPassword = 'New password must be at least 8 characters.';
  if (!v.confirmNewPassword) errors.confirmNewPassword = 'Please confirm the new password.';
  else if (v.newPassword && v.newPassword !== v.confirmNewPassword) errors.confirmNewPassword = 'New passwords do not match.';
  return errors;
}

/** Add/Edit Event form checks. `checkDateTime` is false when editing without changing date/time. */
export function validateEventForm(v, categories, { checkDateTime = true } = {}) {
  const errors = {};
  if (!v.title.trim()) errors.title = 'Title is required.';
  if (!v.description.trim()) errors.description = 'Description is required.';
  if (!v.eventDate) errors.eventDate = 'Date is required.';
  if (!v.eventTime) errors.eventTime = 'Time is required.';
  if (!v.location.trim()) errors.location = 'Location is required.';
  if (!v.category) errors.category = 'Please select a category.';
  else if (!categories.includes(v.category)) errors.category = 'Please select a category from the list.';
  const capacity = String(v.capacity).trim();
  if (!capacity) errors.capacity = 'Capacity is required.';
  else if (!/^\d+$/.test(capacity) || Number(capacity) < 1) errors.capacity = 'Capacity must be a whole number greater than zero.';

  if (checkDateTime && v.eventDate && v.eventTime && !errors.eventDate) {
    const [y, m, d] = v.eventDate.split('-').map(Number);
    const [hh, mm] = v.eventTime.split(':').map(Number);
    const start = new Date(y, m - 1, d, hh, mm);
    const today = new Date(); today.setHours(0, 0, 0, 0);
    if (new Date(y, m - 1, d) < today) errors.eventDate = 'The event date is not valid: it cannot be earlier than today.';
    else if (start <= new Date()) errors.eventTime = 'The event time is not valid: it cannot be earlier than the current time.';
  }
  return errors;
}
