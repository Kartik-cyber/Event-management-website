// ─────────────────────────────────────────────
//  EventX — Authentication Logic (login.js)
// ─────────────────────────────────────────────

/* ── If already logged in, skip straight to dashboard ── */
(function () {
  const session = JSON.parse(localStorage.getItem('eventx_session'));
  if (session && session.loggedIn) {
    window.location.replace('main.html');
  }
})();

/* ── Helper: show toast notification ── */
function showToast(message, type = 'success') {
  const existing = document.getElementById('auth-toast');
  if (existing) existing.remove();

  const toast = document.createElement('div');
  toast.id = 'auth-toast';
  toast.style.cssText = `
    position: fixed; bottom: 30px; left: 50%; transform: translateX(-50%);
    background: ${type === 'success' ? 'linear-gradient(135deg,#667eea,#764ba2)' : '#e74c3c'};
    color: #fff; padding: 14px 28px; border-radius: 12px;
    font-family: Poppins, sans-serif; font-size: 14px; font-weight: 600;
    box-shadow: 0 8px 30px rgba(0,0,0,0.3); z-index: 9999;
    animation: slideUp .35s ease;
  `;
  toast.textContent = message;

  const style = document.createElement('style');
  style.textContent = `@keyframes slideUp{from{opacity:0;transform:translate(-50%,20px)}to{opacity:1;transform:translate(-50%,0)}}`;
  document.head.appendChild(style);
  document.body.appendChild(toast);
  setTimeout(() => toast.remove(), 3000);
}

/* ── Helper: validate email format ── */
function isValidEmail(email) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

/* ── Helper: validate password strength ── */
function isStrongPassword(pw) {
  return pw.length >= 6;
}

/* ── SELECT FORMS ── */
const registerForm = document.querySelector('.register-form-box form');
const loginForm    = document.querySelector('.login-form-box form');

// ── SIGN UP ──────────────────────────────────
registerForm.addEventListener('submit', function (e) {
  e.preventDefault();

  const name     = registerForm.querySelector('input[type="text"]').value.trim();
  const email    = registerForm.querySelector('input[type="email"]').value.trim();
  const password = registerForm.querySelector('input[type="password"]').value;

  // Validation
  if (!name) {
    showToast('⚠️ Please enter your full name.', 'error'); return;
  }
  if (!isValidEmail(email)) {
    showToast('⚠️ Please enter a valid email address.', 'error'); return;
  }
  if (!isStrongPassword(password)) {
    showToast('⚠️ Password must be at least 6 characters.', 'error'); return;
  }

  // Check if email already registered
  const users = JSON.parse(localStorage.getItem('eventx_users') || '[]');
  if (users.find(u => u.email === email)) {
    showToast('⚠️ This email is already registered. Please sign in.', 'error'); return;
  }

  // Save user
  users.push({ name, email, password, createdAt: new Date().toISOString() });
  localStorage.setItem('eventx_users', JSON.stringify(users));

  showToast('🎉 Account created! You can now sign in.');
  registerForm.reset();

  // Auto-switch to login panel after signup
  setTimeout(() => {
    const authWrapper = document.getElementById('authWrapper');
    if (authWrapper) authWrapper.classList.remove('panel-active');
  }, 1500);
});

// ── SIGN IN ──────────────────────────────────
loginForm.addEventListener('submit', function (e) {
  e.preventDefault();

  const email    = loginForm.querySelector('input[type="email"]').value.trim();
  const password = loginForm.querySelector('input[type="password"]').value;

  if (!isValidEmail(email)) {
    showToast('⚠️ Please enter a valid email address.', 'error'); return;
  }
  if (!password) {
    showToast('⚠️ Please enter your password.', 'error'); return;
  }

  const users = JSON.parse(localStorage.getItem('eventx_users') || '[]');
  const user  = users.find(u => u.email === email && u.password === password);

  if (user) {
    // Save session
    localStorage.setItem('eventx_session', JSON.stringify({
      loggedIn : true,
      name     : user.name,
      email    : user.email,
      loginTime: new Date().toISOString()
    }));

    showToast(`👋 Welcome back, ${user.name}!`);
    setTimeout(() => window.location.replace('main.html'), 1200);
  } else {
    showToast('❌ Invalid email or password.', 'error');
  }
});
