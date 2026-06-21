let allWarnings = [];
let allUsers = [];
let allHelperApplications = [];
let currentEditId = null;
let currentEditUserId = null;
let userTypeFilter = '';
let userStatusFilterValue = '';

const levelNames = {
  1: 'Crítico',
  2: 'Alto',
  3: 'Médio',
  4: 'Baixo'
};

const levelColors = {
  1: '#dc2626',
  2: '#f97316',
  3: '#eab308',
  4: '#22c55e'
};

document.addEventListener('DOMContentLoaded', async () => {
  // Check if user is admin
  if (!window.isUserLoggedIn || !window.isUserLoggedIn()) {
    window.location.href = 'signin.html';
    return;
  }

  const user = window.getUserFromStorage();
  if (user.role !== 'admin') {
    window.location.href = 'index.html';
    return;
  }

  // Update navbar to show admin is logged in
  const makeAccountBtn = document.getElementById('makeAccountBtn');
  if (makeAccountBtn && user) {
    const displayName = user.email || 'Admin';
    makeAccountBtn.textContent = `${displayName} (Sair)`;
    makeAccountBtn.href = '#';
    makeAccountBtn.onclick = (e) => {
      e.preventDefault();
      if (window.logoutWithConfirmation) {
        window.logoutWithConfirmation('index.html');
        return;
      }
    };
  }

  const backofficeWarnings = document.getElementById('backofficeWarnings');
  const usersList = document.getElementById('usersList');
  const helperApplicationsList = document.getElementById('helperApplicationsList');
  const boLevelFilter = document.getElementById('boLevelFilter');
  const userTypeFilterSelect = document.getElementById('userTypeFilter');
  const editModal = document.getElementById('editModal');
  const editUserModal = document.getElementById('editUserModal');
  const editForm = document.getElementById('editForm');
  const editUserForm = document.getElementById('editUserForm');
  const tabBtns = document.querySelectorAll('.tab-btn');
  const tabContents = document.querySelectorAll('.tab-content');

  if (!backofficeWarnings || !usersList || !helperApplicationsList) {
    console.error('[backoffice] elementos principais não encontrados', {
      backofficeWarnings,
      usersList,
      helperApplicationsList
    });
    return;
  }

  // Tab switching
  tabBtns.forEach(btn => {
    btn.addEventListener('click', () => {
      const tab = btn.dataset.tab;
      tabBtns.forEach(b => b.classList.remove('active'));
      tabContents.forEach(c => c.classList.remove('active'));
      btn.classList.add('active');
      document.getElementById(tab + 'Tab').classList.add('active');
    });
  });

  // Modal handlers
  document.getElementById('closeEditModal')?.addEventListener('click', () => {
    editModal.style.display = 'none';
  });
  document.getElementById('cancelEdit')?.addEventListener('click', () => {
    editModal.style.display = 'none';
  });
  document.getElementById('closeEditUserModal')?.addEventListener('click', () => {
    editUserModal.style.display = 'none';
  });
  document.getElementById('cancelEditUser')?.addEventListener('click', () => {
    editUserModal.style.display = 'none';
  });

  async function loadWarnings() {
    try {
      const client = window.bd.initSupabase();
      if (!client) {
        backofficeWarnings.innerHTML = '<p class="error">Erro ao carregar avisos.</p>';
        return;
      }

      const { data, error } = await client
        .from('warnings')
        .select('*')
        .order('id', { ascending: false });

      if (error) {
        console.error('[backoffice] fetch error', error);
        backofficeWarnings.innerHTML = '<p class="error">Erro ao carregar avisos.</p>';
        return;
      }

      allWarnings = data || [];
      renderWarnings(allWarnings);
    } catch (err) {
      console.error('[backoffice] error', err);
      backofficeWarnings.innerHTML = '<p class="error">Erro inesperado.</p>';
    }
  }

  async function loadUsers() {
    try {
      const client = window.bd.initSupabase();
      if (!client) {
        usersList.innerHTML = '<p class="error">Erro ao carregar utilizadores.</p>';
        return;
      }

      const { data, error } = await client
        .from('user')
        .select('*')
        .order('id', { ascending: false });

      if (error) {
        console.error('[backoffice] fetch users error', error);
        usersList.innerHTML = '<p class="error">Erro ao carregar utilizadores.</p>';
        return;
      }

      allUsers = data || [];
      renderUsers(allUsers);
    } catch (err) {
      console.error('[backoffice] users error', err);
      usersList.innerHTML = '<p class="error">Erro inesperado.</p>';
    }
  }

  async function loadHelperApplications() {
    try {
      if (!window.bd || typeof window.bd.fetchHelperApplications !== 'function') {
        helperApplicationsList.innerHTML = '<p class="error">Erro ao carregar candidaturas.</p>';
        return;
      }

      allHelperApplications = await window.bd.fetchHelperApplications();
      renderHelperApplications(allHelperApplications);
    } catch (err) {
      console.error('[backoffice] helper applications error', err);
      helperApplicationsList.innerHTML = '<p class="error">Erro inesperado.</p>';
    }
  }

  function renderWarnings(warnings) {
    if (!warnings || warnings.length === 0) {
      backofficeWarnings.innerHTML = '<p class="no-warnings">Nenhum aviso no momento.</p>';
      return;
    }

    backofficeWarnings.innerHTML = warnings
      .map(w => {
        const levelId = w.id_level || 4;
        const levelName = levelNames[levelId] || 'Desconhecido';
        const levelColor = levelColors[levelId] || '#666';
        return `
          <div class="warning-item" style="border-left: 4px solid ${levelColor}">
            <div class="warning-info">
              <h3>${(w.name || 'Sem título').substring(0, 50)}</h3>
              <span class="warning-level" style="background-color: ${levelColor}">${levelName}</span>
              <p class="warning-description">${(w.description || '').substring(0, 100)}</p>
              <small>#${w.id}</small>
            </div>
            <div class="warning-actions">
              <button class="btn-edit" data-id="${w.id}" data-name="${w.name}" data-description="${w.description}" data-level="${w.id_level}">Editar</button>
              <button class="btn-delete" data-id="${w.id}">Apagar</button>
            </div>
          </div>
        `;
      })
      .join('');

    document.querySelectorAll('#backofficeWarnings .btn-edit').forEach(btn => {
      btn.addEventListener('click', openEditModal);
    });

    document.querySelectorAll('#backofficeWarnings .btn-delete').forEach(btn => {
      btn.addEventListener('click', deleteWarning);
    });
  }

  function renderUsers(users) {
    if (!users || users.length === 0) {
      usersList.innerHTML = '<p class="no-warnings">Nenhum utilizador no momento.</p>';
      return;
    }

    usersList.innerHTML = users
      .map(u => {
        const statusDisplay = u.id_status === 2 ? 'Helper' : 'Membro';
        const statusColor = u.id_status === 2 ? '#22c55e' : '#3b82f6';
        const statusValue = u.id_status === 2 ? 'helper' : 'member';
        return `
          <div class="user-item">
            <div class="user-info">
              <h3>${u.first_name} ${u.last_name}</h3>
              <p><strong>Email:</strong> ${u.email}</p>
              <p><strong>Organização:</strong> ${u.org || 'N/A'}</p>
              <span class="user-status" style="background-color: ${statusColor}">${statusDisplay}</span>
            </div>
            <div class="user-actions">
              <button class="btn-edit" data-id="${u.id}" data-first="${u.first_name}" data-last="${u.last_name}" data-email="${u.email}" data-org="${u.org}" data-id-status="${u.id_status}">Editar</button>
              <button class="btn-delete" data-id="${u.id}" data-email="${u.email}">Apagar</button>
            </div>
          </div>
        `;
      })
      .join('');

    document.querySelectorAll('#usersList .btn-edit').forEach(btn => {
      btn.addEventListener('click', openEditUserModal);
    });

    document.querySelectorAll('#usersList .btn-delete').forEach(btn => {
      btn.addEventListener('click', deleteUser);
    });
  }

  function renderHelperApplications(applications) {
    if (!applications || applications.length === 0) {
      helperApplicationsList.innerHTML = '<p class="no-warnings">Nenhuma candidatura no momento.</p>';
      return;
    }

    helperApplicationsList.innerHTML = applications
      .map(app => `
        <div class="helper-application-item">
          <div class="user-info">
            <h3>${app.name || 'Sem nome'}</h3>
            <p><strong>Email:</strong> ${app.email || 'N/A'}</p>
            <p><strong>Região:</strong> ${app.region || 'N/A'}</p>
            <p><strong>Motivação:</strong> ${app.motivation_text || 'N/A'}</p>
          </div>
          <div class="user-actions">
            <button class="btn-approve" data-id="${app.id}">Aceitar</button>
            <button class="btn-delete" data-id="${app.id}">Recusar</button>
          </div>
        </div>
      `)
      .join('');

    document.querySelectorAll('#helperApplicationsList .btn-approve').forEach(btn => {
      btn.addEventListener('click', approveHelperApplication);
    });

    document.querySelectorAll('#helperApplicationsList .btn-delete').forEach(btn => {
      btn.addEventListener('click', rejectHelperApplication);
    });
  }

  function openEditModal(e) {
    const btn = e.target;
    currentEditId = parseInt(btn.dataset.id);
    document.getElementById('editName').value = btn.dataset.name;
    document.getElementById('editDescription').value = btn.dataset.description;
    document.getElementById('editLevel').value = btn.dataset.level;
    editModal.style.display = 'flex';
  }

  function openEditUserModal(e) {
    const btn = e.target;
    currentEditUserId = parseInt(btn.dataset.id);
    document.getElementById('editUserName').value = `${btn.dataset.first} ${btn.dataset.last}`;
    document.getElementById('editUserEmail').value = btn.dataset.email;
    document.getElementById('editUserOrg').value = btn.dataset.org;
    document.getElementById('editUserStatus').value = btn.dataset.idStatus;
    editUserModal.style.display = 'flex';
  }

  async function deleteWarning(e) {
    const warningId = parseInt(e.target.dataset.id);
    if (!confirm('Tem a certeza que quer apagar este aviso?')) return;

    try {
      const client = window.bd.initSupabase();
      const { error } = await client.from('warnings').delete().eq('id', warningId);

      if (error) throw error;
      alert('Aviso apagado com sucesso.');
      await loadWarnings();
    } catch (err) {
      console.error('[backoffice] delete error', err);
      alert('Erro ao apagar aviso.');
    }
  }

  async function deleteUser(e) {
    const userId = parseInt(e.target.dataset.id);
    const userEmail = e.target.dataset.email || 'este utilizador';

    if (!confirm(`Tem a certeza que quer apagar ${userEmail}?`)) return;

    try {
      if (!window.bd || typeof window.bd.deleteUser !== 'function') {
        alert('Ligação à base de dados indisponível.');
        return;
      }

      await window.bd.deleteUser(userId);
      alert('Utilizador apagado com sucesso.');
      await loadUsers();
    } catch (err) {
      console.error('[backoffice] delete user error', err);
      alert('Erro ao apagar utilizador.');
    }
  }

  async function approveHelperApplication(e) {
    const applicationId = parseInt(e.target.dataset.id);
    const application = allHelperApplications.find(app => app.id === applicationId);

    if (!application) return;
    if (!confirm(`Aceitar candidatura de ${application.email} e tornar este utilizador helper?`)) return;

    try {
      await window.bd.approveHelperApplication(application);
      alert('Candidatura aceite. O utilizador agora é helper.');
      await loadHelperApplications();
      await loadUsers();
    } catch (err) {
      console.error('[backoffice] approve helper application error', err);
      alert('Erro ao aceitar candidatura. Confirme se existe um utilizador com esse email.');
    }
  }

  async function rejectHelperApplication(e) {
    const applicationId = parseInt(e.target.dataset.id);
    const application = allHelperApplications.find(app => app.id === applicationId);
    const email = application?.email || 'esta candidatura';

    if (!confirm(`Recusar candidatura de ${email}?`)) return;

    try {
      await window.bd.deleteHelperApplication(applicationId);
      alert('Candidatura recusada.');
      await loadHelperApplications();
    } catch (err) {
      console.error('[backoffice] reject helper application error', err);
      alert('Erro ao recusar candidatura.');
    }
  }

  editForm.addEventListener('submit', async (e) => {
    e.preventDefault();

    const name = document.getElementById('editName').value.trim();
    const description = document.getElementById('editDescription').value.trim();
    const id_level = parseInt(document.getElementById('editLevel').value);

    try {
      const client = window.bd.initSupabase();
      const { error } = await client
        .from('warnings')
        .update({ name, description, id_level })
        .eq('id', currentEditId);

      if (error) throw error;
      alert('Aviso atualizado com sucesso.');
      editModal.style.display = 'none';
      await loadWarnings();
    } catch (err) {
      console.error('[backoffice] update error', err);
      alert('Erro ao atualizar aviso.');
    }
  });

  editUserForm.addEventListener('submit', async (e) => {
    e.preventDefault();

    const id_status = parseInt(document.getElementById('editUserStatus').value);

    try {
      const client = window.bd.initSupabase();
      if (!client) {
        alert('Cliente Supabase não disponível.');
        return;
      }

      console.debug('[backoffice] updating user', currentEditUserId, { id_status });

      const { data, error } = await client
        .from('user')
        .update({ id_status })
        .eq('id', currentEditUserId)
        .select();

      if (error) {
        console.error('[backoffice] user update error', error);
        alert(`Erro ao atualizar utilizador: ${error.message}`);
        return;
      }

      console.debug('[backoffice] user updated successfully', data);
      alert('Utilizador atualizado com sucesso.');
      editUserModal.style.display = 'none';
      await loadUsers();
    } catch (err) {
      console.error('[backoffice] user update unexpected error', err);
      alert(`Erro inesperado: ${err.message}`);
    }
  });

  boLevelFilter.addEventListener('change', (e) => {
    const selectedLevel = e.target.value;
    if (!selectedLevel) {
      renderWarnings(allWarnings);
    } else {
      const filtered = allWarnings.filter(w => w.id_level == selectedLevel);
      renderWarnings(filtered);
    }
  });

  userTypeFilterSelect.addEventListener('change', (e) => {
    const selectedType = e.target.value;
    if (!selectedType) {
      renderUsers(allUsers);
    } else {
      const filtered = allUsers.filter(u => {
        const userType = u.id_status === 2 ? 'helper' : 'member';
        return userType === selectedType;
      });
      renderUsers(filtered);
    }
  });

  await loadWarnings();
  await loadUsers();
  await loadHelperApplications();
});
