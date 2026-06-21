document.addEventListener('DOMContentLoaded', () => {
  setupLoginModal();
  setupFaqAccordion();
  registerServiceWorker();
});

function setupLoginModal() {
  const loginModal = document.getElementById('loginModal');
  const closeLoginModal = document.getElementById('closeLoginModal');
  const cancelLogin = document.getElementById('cancelLogin');
  const loginForm = document.getElementById('loginForm');
  const loginError = document.getElementById('loginError');

  if (closeLoginModal && loginModal) {
    closeLoginModal.addEventListener('click', () => {
      loginModal.style.display = 'none';
    });
  }

  if (cancelLogin && loginModal) {
    cancelLogin.addEventListener('click', () => {
      loginModal.style.display = 'none';
    });
  }

  if (loginModal) {
    loginModal.addEventListener('click', (event) => {
      if (event.target === loginModal.querySelector('.modal-overlay')) {
        loginModal.style.display = 'none';
      }
    });
  }

  if (!loginForm) return;

  loginForm.addEventListener('submit', (event) => {
    event.preventDefault();

    const email = document.getElementById('loginEmail')?.value.trim() || '';
    const password = document.getElementById('loginPassword')?.value.trim() || '';

    if (!window.loginUser) return;

    const result = window.loginUser(email, password);
    if (result.success) {
      if (loginModal) loginModal.style.display = 'none';
      window.location.href = 'backoffice.html';
      return;
    }

    if (loginError) {
      loginError.textContent = result.error || 'Credenciais invalidas.';
    }
  });
}

function setupFaqAccordion() {
  const questions = document.querySelectorAll('.faq-question');

  questions.forEach((question) => {
    question.addEventListener('click', () => {
      const item = question.closest('.faq-item');
      const answer = item?.querySelector('.faq-answer');
      const icon = question.querySelector('span');

      if (!item || !answer) return;

      item.classList.toggle('active');

      if (item.classList.contains('active')) {
        answer.style.maxHeight = `${answer.scrollHeight}px`;
        if (icon) icon.textContent = '-';
      } else {
        answer.style.maxHeight = null;
        if (icon) icon.textContent = '+';
      }
    });
  });
}

function registerServiceWorker() {
  if (!('serviceWorker' in navigator)) return;
  if (!window.location.protocol.startsWith('http')) return;

  navigator.serviceWorker.register('./sw.js').catch((error) => {
    console.warn('[service-worker] registration failed', error);
  });
}
