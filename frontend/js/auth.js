// ── Guardar token ───────────────────────────────────
function saveToken(token, user) {
  localStorage.setItem('token', token);
  localStorage.setItem('user', JSON.stringify(user));
}

// ── Obtener usuario actual ──────────────────────────
function getCurrentUser() {
  const user = localStorage.getItem('user');
  return user ? JSON.parse(user) : null;
}

// ── Verificar si está logueado ──────────────────────
function isLoggedIn() {
  return !!localStorage.getItem('token');
}

// ── Cerrar sesión ───────────────────────────────────
function logout() {
  localStorage.removeItem('token');
  localStorage.removeItem('user');
  window.location.href = 'index.html';
}

// ── Actualizar navbar según login ───────────────────
function updateNavbar() {
  const user     = getCurrentUser();
  const btnLogin = document.getElementById('btn-login');
  const btnUser  = document.getElementById('btn-user');
  const linkDash = document.getElementById('link-dashboard');

  if (user) {
    if (btnLogin) btnLogin.style.display = 'none';
    if (btnUser) {
      btnUser.style.display = 'block';
      btnUser.textContent   = `👤 ${user.fullName.split(' ')[0]}`;
    }
    // Solo admin ve el dashboard
    if (linkDash) {
      linkDash.style.display = user.role === 'admin' ? 'block' : 'none';
    }
  } else {
    if (btnLogin) btnLogin.style.display = 'block';
    if (btnUser)  btnUser.style.display  = 'none';
    if (linkDash) linkDash.style.display = 'none';
  }
}

// ── Proteger páginas que requieren login ────────────
function requireLogin() {
  if (!isLoggedIn()) {
    window.location.href = 'index.html';
  }
}

// ── Proteger páginas de admin ───────────────────────
function requireAdmin() {
  const user = getCurrentUser();
  if (!user || user.role !== 'admin') {
    window.location.href = 'index.html';
  }
}