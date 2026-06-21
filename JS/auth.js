// Guard against multiple loads
if (typeof window.bewarnAuthLoaded !== 'undefined') {
  console.debug('[auth] already loaded, skipping');
} else {
  const ADMIN_EMAIL = 'Admin@bewarn.pt';
  const ADMIN_PASSWORD = '1234';

  function isUserLoggedIn() {
    return localStorage.getItem('bewarn_user') !== null;
  }

  function getUserFromStorage() {
    const user = localStorage.getItem('bewarn_user');
    return user ? JSON.parse(user) : null;
  }

  function loginUser(email, password) {
    // Admin login
    if (email === ADMIN_EMAIL && password === ADMIN_PASSWORD) {
      const user = { email, role: 'admin', loginTime: new Date().toISOString() };
      localStorage.setItem('bewarn_user', JSON.stringify(user));
      return { success: true, user };
    }
    return { success: false, error: 'Credenciais inválidas' };
  }

  async function loginUserFromDb(email, password) {
    try {
      if (!window.bd || !window.bd.initSupabase) {
        return { success: false, error: 'BD client não disponível' };
      }

      const client = window.bd.initSupabase();
      if (!client) {
        return { success: false, error: 'Supabase não inicializado' };
      }

      console.debug('[auth] fetching user from db', email);
      const { data, error } = await client
        .from('user')
        .select('*')
        .eq('email', email)
        .single();

      if (error || !data) {
        console.warn('[auth] user not found or error', error);
        return { success: false, error: 'Email ou password inválidos' };
      }

      // Simple password check
      if (data.password !== password) {
        console.warn('[auth] password mismatch');
        return { success: false, error: 'Email ou password inválidos' };
      }

      const user = {
        id: data.id,
        email: data.email,
        first_name: data.first_name,
        last_name: data.last_name,
        org: data.org,
        role: 'user',
        id_status: data.id_status,
        loginTime: new Date().toISOString()
      };
      console.debug('[auth] user logged in successfully', user);
      localStorage.setItem('bewarn_user', JSON.stringify(user));
      return { success: true, user };
    } catch (err) {
      console.error('[auth] loginUserFromDb error', err);
      return { success: false, error: 'Erro ao fazer login' };
    }
  }

  function logoutUser() {
    localStorage.removeItem('bewarn_user');
  }

  function confirmLogout() {
    return confirm('Tem a certeza que quer terminar sessão?');
  }

  function logoutWithConfirmation(redirectTo = 'index.html') {
    if (!confirmLogout()) return false;
    logoutUser();
    window.location.href = redirectTo;
    return true;
  }

  function isWarningsDefaultUser(user) {
    const status = Number(user?.id_status);
    return user && user.role !== 'admin' && (status === 1 || status === 2);
  }

  function redirectDefaultPageForLoggedUser() {
    const user = getUserFromStorage();
    if (!isWarningsDefaultUser(user)) return;

    const page = window.location.pathname.split('/').pop() || 'index.html';
    const shouldRedirect = page === 'index.html' || page === 'signin.html' || page === '';

    if (shouldRedirect) {
      window.location.href = 'map.html';
    }
  }

  function renderLoggedUserNavbar(status) {
    const navLists = document.querySelectorAll('nav .nav-links');
    const links = [
      { href: 'map.html', label: 'Avisos' },
      { href: 'warn.html', label: 'Reportar' },
      ...(status === 1 ? [{ href: 'helper.html', label: 'Tornar-se Helper' }] : []),
      { href: 'profile.html', label: 'Perfil' }
    ];

    navLists.forEach((navList) => {
      navList.innerHTML = links
        .map((link) => {
          const currentPage = window.location.pathname.split('/').pop() || 'index.html';
          const activeClass = currentPage === link.href ? ' class="active"' : '';
          return `<li><a href="${link.href}"${activeClass}>${link.label}</a></li>`;
        })
        .join('');
    });
  }

  function updateNavbarWithUser() {
    const user = getUserFromStorage();
    const userNav = document.getElementById('userNav');
    const adminNav = document.getElementById('adminNav');
    const adminLogoutBtn = document.getElementById('adminLogoutBtn');
    const makeAccountBtn = document.getElementById('makeAccountBtn');
    const helperLink = document.querySelector('a[href="helper.html"]');
    const helperNav = document.getElementById('helperNav');
    const homeNav = document.getElementById('homeNav');
    const featuresNav = document.getElementById('featuresNav');
    const aboutNav = document.getElementById('aboutNav');
    const profileNav = document.getElementById('profileNav');
    const reportNav = document.getElementById('reportNav');
    const warningsNav = document.getElementById('warningsNav');
    const faqsNav = document.getElementById('faqsNav');
    const ratingNav = document.getElementById('ratingNav');

    if (user) {
      // User is logged in
      const displayName = user.first_name && user.last_name 
        ? `${user.first_name} ${user.last_name}` 
        : user.email;

      if (user.role === 'admin') {
        // ADMIN: Hide all navbars completely
        if (userNav) {
          userNav.style.display = 'none';
        }
        if (adminNav) {
          adminNav.style.display = 'none';
        }
      } else {
        // REGULAR USER (member or helper): Show user navbar, hide admin navbar
        if (userNav) {
          userNav.style.display = '';
        }
        if (adminNav) {
          adminNav.style.display = 'none';
        }

        if (makeAccountBtn) {
          makeAccountBtn.textContent = `${displayName} (Sair)`;
          makeAccountBtn.href = '#';
          makeAccountBtn.onclick = (e) => {
            e.preventDefault();
            logoutWithConfirmation('index.html');
          };
        }

        const status = Number(user.id_status);
        renderLoggedUserNavbar(status);

        // Hide Home, Features, About, FAQs, Users Rating when logged in
        if (homeNav) {
          homeNav.style.display = 'none';
        }
        if (featuresNav) {
          featuresNav.style.display = 'none';
        }
        if (aboutNav) {
          aboutNav.style.display = 'none';
        }
        if (faqsNav) {
          faqsNav.style.display = 'none';
        }
        if (ratingNav) {
          ratingNav.style.display = 'none';
        }

        // Show Report, Warnings, Profile when logged in
        if (reportNav) {
          reportNav.style.display = '';
        }
        if (warningsNav) {
          warningsNav.style.display = '';
        }
        if (profileNav) {
          profileNav.style.display = '';
        }

        // Members can apply to become helpers. Helpers should not see that option.
        if (helperNav) {
          helperNav.style.display = status === 1 ? '' : 'none';
        }
        if (helperLink) {
          helperLink.parentElement.style.display = status === 1 ? '' : 'none';
        }
      }
    } else {
      // User is not logged in
      if (userNav) {
        userNav.style.display = '';
      }
      if (adminNav) {
        adminNav.style.display = 'none';
      }

      if (makeAccountBtn) {
        makeAccountBtn.textContent = 'Criar conta';
        makeAccountBtn.href = './signup.html';
        makeAccountBtn.onclick = null;
      }

      // Show Home, Features, About, FAQs, Users Rating when not logged in
      if (homeNav) {
        homeNav.style.display = '';
      }
      if (featuresNav) {
        featuresNav.style.display = '';
      }
      if (aboutNav) {
        aboutNav.style.display = '';
      }
      if (faqsNav) {
        faqsNav.style.display = '';
      }
      if (ratingNav) {
        ratingNav.style.display = '';
      }

      // Hide Report, Warnings, Profile when not logged in
      if (reportNav) {
        reportNav.style.display = 'none';
      }
      if (warningsNav) {
        warningsNav.style.display = 'none';
      }
      if (profileNav) {
        profileNav.style.display = 'none';
      }

      // Hide Helper when not logged in
      if (helperNav) {
        helperNav.style.display = 'none';
      }
      if (helperLink) {
        helperLink.parentElement.style.display = 'none';
      }
    }
  }

  // Atualiza navbar ao carregar qualquer página
  document.addEventListener('DOMContentLoaded', () => {
    redirectDefaultPageForLoggedUser();
    updateNavbarWithUser();
  });

  // Também atualiza quando volta à página (visibilitychange)
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) {
      updateNavbarWithUser();
    }
  });

  // Expose functions globally
  window.isUserLoggedIn = isUserLoggedIn;
  window.getUserFromStorage = getUserFromStorage;
  window.loginUser = loginUser;
  window.loginUserFromDb = loginUserFromDb;
  window.logoutUser = logoutUser;
  window.confirmLogout = confirmLogout;
  window.logoutWithConfirmation = logoutWithConfirmation;
  window.updateNavbarWithUser = updateNavbarWithUser;
  window.redirectDefaultPageForLoggedUser = redirectDefaultPageForLoggedUser;

  // Mark as loaded
  window.bewarnAuthLoaded = true;
}
