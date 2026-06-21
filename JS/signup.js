document.addEventListener('DOMContentLoaded', () => {
  const form = document.getElementById('signupForm');
  if (!form) return;

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (!form.checkValidity()) { form.reportValidity(); return; }

    const first_name = (document.getElementById('firstName')?.value || '').trim();
    const last_name  = (document.getElementById('lastName')?.value || '').trim();
    const email      = (document.getElementById('email')?.value || '').trim();
    const org        = (document.getElementById('org')?.value || '').trim();
    const password   = (document.getElementById('password')?.value || '').trim();

    if (!password) {
      alert('Por favor introduza uma password.');
      return;
    }

    if (!window.bd || typeof window.bd.insertUser !== 'function') {
      console.error('BD client not available');
      alert('Ligação à base de dados indisponível.');
      return;
    }

    try {
      console.debug('[signup] inserting user', { first_name, last_name, email, org });
      await window.bd.insertUser({ first_name, last_name, email, org, password });
      alert('Utilizador registado com sucesso. Pode fazer login.');
      form.reset();
      window.location.href = 'signin.html';
    } catch (err) {
      console.error('[signup] Erro ao inserir user', err);
      const errMsg = err?.message || err?.body?.message || JSON.stringify(err);
      alert(`Erro ao registar: ${errMsg}`);
    }
  });
});