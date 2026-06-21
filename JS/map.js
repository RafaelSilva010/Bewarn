let allWarnings = [];
let detailMap = null;
let detailMarker = null;
let overviewMap = null;
let overviewMarkers = [];
let islandsMap = null;
let islandsMarkers = [];
const PORTUGAL_CENTER = [39.6, -8.0];
const PORTUGAL_ZOOM = 7;
const PORTUGAL_BOUNDS = [
  [32.2, -31.6],
  [42.3, -6.0]
];
const ISLANDS_CENTER = [37.4, -20.4];
const ISLANDS_ZOOM = 4;
const AZORES_BOUNDS = {
  south: 36.8,
  north: 40.0,
  west: -31.6,
  east: -24.6
};
const MADEIRA_BOUNDS = {
  south: 32.2,
  north: 33.3,
  west: -17.5,
  east: -15.6
};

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
  const warningsList = document.getElementById('warningsList');
  const levelFilter = document.getElementById('levelFilter');
  const overviewMapEl = document.getElementById('warningsOverviewMap');
  const islandsMapEl = document.getElementById('warningsIslandsMap');
  const detailModal = document.getElementById('warningDetailModal');
  const detailTitle = document.getElementById('warningDetailTitle');
  const detailBody = document.getElementById('warningDetailBody');
  const closeDetailButton = document.getElementById('closeWarningDetail');
  const loggedUser = window.getUserFromStorage ? window.getUserFromStorage() : null;
  const isHelper = Number(loggedUser?.id_status) === 2;

  if (window.L && overviewMapEl) {
    overviewMap = L.map('warningsOverviewMap', {
      minZoom: 6,
      maxBounds: PORTUGAL_BOUNDS,
      maxBoundsViscosity: 0.75
    }).setView(PORTUGAL_CENTER, PORTUGAL_ZOOM);
    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 19,
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
    }).addTo(overviewMap);
  }

  if (window.L && islandsMapEl) {
    islandsMap = L.map('warningsIslandsMap', {
      minZoom: 4,
      maxBounds: PORTUGAL_BOUNDS,
      maxBoundsViscosity: 0.75
    }).setView(ISLANDS_CENTER, ISLANDS_ZOOM);
    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 19,
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
    }).addTo(islandsMap);
  }

  function escapeHtml(value) {
    return String(value ?? '')
      .replaceAll('&', '&amp;')
      .replaceAll('<', '&lt;')
      .replaceAll('>', '&gt;')
      .replaceAll('"', '&quot;')
      .replaceAll("'", '&#039;');
  }

  function hasLocation(warning) {
    return Number.isFinite(Number(warning.latitude)) && Number.isFinite(Number(warning.longitude));
  }

  function isInsideBounds(lat, lng, bounds) {
    return lat >= bounds.south && lat <= bounds.north && lng >= bounds.west && lng <= bounds.east;
  }

  function isIslandWarning(warning) {
    if (!hasLocation(warning)) return false;
    const lat = Number(warning.latitude);
    const lng = Number(warning.longitude);
    return isInsideBounds(lat, lng, AZORES_BOUNDS) || isInsideBounds(lat, lng, MADEIRA_BOUNDS);
  }

  function formatSubmittedAt(value) {
    if (!value) return 'Desconhecido';
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return 'Desconhecido';
    return date.toLocaleString('pt-PT', {
      dateStyle: 'short',
      timeStyle: 'short'
    });
  }

  async function loadWarningsFromBd() {
    try {
      if (!window.bd || !window.bd.initSupabase) {
        console.error('[map] BD client not available');
        warningsList.innerHTML = '<p class="error">Erro ao carregar avisos.</p>';
        return;
      }

      const client = window.bd.initSupabase();
      if (!client) {
        console.error('[map] Supabase client not initialized');
        warningsList.innerHTML = '<p class="error">Erro: Cliente Supabase nao inicializado.</p>';
        return;
      }

      const { data, error } = await client
        .from('warnings')
        .select('*')
        .order('id', { ascending: false });

      if (error) {
        console.error('[map] fetch error', error);
        warningsList.innerHTML = '<p class="error">Erro ao carregar avisos.</p>';
        return;
      }

      allWarnings = data || [];
      renderWarnings(allWarnings);
      renderOverviewMap(allWarnings);
      renderIslandsMap(allWarnings);
    } catch (err) {
      console.error('[map] unexpected error', err);
      warningsList.innerHTML = '<p class="error">Erro inesperado.</p>';
    }
  }

  function renderWarnings(warnings) {
    if (!warnings || warnings.length === 0) {
      warningsList.innerHTML = '<p class="no-warnings">Nenhum aviso no momento.</p>';
      renderOverviewMap([]);
      renderIslandsMap([]);
      return;
    }

    warningsList.innerHTML = warnings
      .map(w => {
        const levelId = w.id_level || 4;
        const levelName = levelNames[levelId] || 'Desconhecido';
        const levelColor = levelColors[levelId] || '#666';
        const locationText = hasLocation(w)
          ? `${Number(w.latitude).toFixed(4)}, ${Number(w.longitude).toFixed(4)}`
          : 'Sem localização';
        const submittedAt = formatSubmittedAt(w.created_at);
        const helperActions = isHelper
          ? `<button class="warning-delete-btn" data-id="${w.id}" type="button">Remover</button>`
          : '';

        return `
          <article class="warning-card" data-id="${w.id}" style="border-left: 4px solid ${levelColor}" tabindex="0">
            <div class="warning-header">
              <h3>${escapeHtml((w.name || 'Sem título').substring(0, 50))}</h3>
              <span class="warning-level" style="background-color: ${levelColor}">${levelName}</span>
            </div>
            <p class="warning-description">${escapeHtml((w.description || '').substring(0, 150))}</p>
            <div class="warning-meta">
              <small>#${w.id} - ${escapeHtml(locationText)} - ${escapeHtml(submittedAt)}</small>
              ${helperActions}
            </div>
          </article>
        `;
      })
      .join('');

    document.querySelectorAll('.warning-card').forEach((card) => {
      card.addEventListener('click', openWarningDetail);
      card.addEventListener('keydown', (event) => {
        if (event.key === 'Enter' || event.key === ' ') {
          event.preventDefault();
          openWarningDetail(event);
        }
      });
    });

    document.querySelectorAll('.warning-delete-btn').forEach((button) => {
      button.addEventListener('click', deleteWarningAsHelper);
    });
  }

  function renderOverviewMap(warnings) {
    if (!overviewMap) return;

    overviewMarkers.forEach(marker => marker.remove());
    overviewMarkers = [];

    const warningsWithLocation = warnings.filter(hasLocation);
    if (warningsWithLocation.length === 0) {
      overviewMap.setView(PORTUGAL_CENTER, PORTUGAL_ZOOM);
      return;
    }

    warningsWithLocation.forEach((warning) => {
      const lat = Number(warning.latitude);
      const lng = Number(warning.longitude);
      const levelId = warning.id_level || 4;
      const levelName = levelNames[levelId] || 'Desconhecido';
      const levelColor = levelColors[levelId] || '#666';
      const marker = L.circleMarker([lat, lng], {
        radius: 9,
        color: levelColor,
        fillColor: levelColor,
        fillOpacity: 0.85,
        weight: 2
      }).addTo(overviewMap);

      marker.bindPopup(`
        <strong>${escapeHtml(warning.name || 'Sem título')}</strong><br>
        ${escapeHtml(levelName)}<br>
        ${escapeHtml(formatSubmittedAt(warning.created_at))}
      `);

      marker.on('click', () => {
        openWarningDetailById(warning.id);
      });

      overviewMarkers.push(marker);
    });

    overviewMap.setView(PORTUGAL_CENTER, PORTUGAL_ZOOM);
    overviewMap.invalidateSize();
  }

  function renderIslandsMap(warnings) {
    if (!islandsMap) return;

    islandsMarkers.forEach(marker => marker.remove());
    islandsMarkers = [];

    const islandWarnings = warnings.filter(isIslandWarning);
    if (islandWarnings.length === 0) {
      islandsMap.setView(ISLANDS_CENTER, ISLANDS_ZOOM);
      return;
    }

    islandWarnings.forEach((warning) => {
      const lat = Number(warning.latitude);
      const lng = Number(warning.longitude);
      const levelId = warning.id_level || 4;
      const levelName = levelNames[levelId] || 'Desconhecido';
      const levelColor = levelColors[levelId] || '#666';
      const marker = L.circleMarker([lat, lng], {
        radius: 9,
        color: levelColor,
        fillColor: levelColor,
        fillOpacity: 0.85,
        weight: 2
      }).addTo(islandsMap);

      marker.bindPopup(`
        <strong>${escapeHtml(warning.name || 'Sem título')}</strong><br>
        ${escapeHtml(levelName)}<br>
        ${escapeHtml(formatSubmittedAt(warning.created_at))}
      `);

      marker.on('click', () => {
        openWarningDetailById(warning.id);
      });

      islandsMarkers.push(marker);
    });

    islandsMap.setView(ISLANDS_CENTER, ISLANDS_ZOOM);
    islandsMap.invalidateSize();
  }

  function openWarningDetail(event) {
    const card = event.currentTarget;
    const warningId = Number(card.dataset.id);
    openWarningDetailById(warningId);
  }

  function openWarningDetailById(warningId) {
    const warning = allWarnings.find(item => item.id === warningId);
    if (!warning) return;

    const levelId = warning.id_level || 4;
    const levelName = levelNames[levelId] || 'Desconhecido';
    const levelColor = levelColors[levelId] || '#666';
    const lat = Number(warning.latitude);
    const lng = Number(warning.longitude);

    detailTitle.textContent = warning.name || 'Aviso sem título';
    detailBody.innerHTML = `
      <p><strong>Level:</strong> <span class="warning-level" style="background-color:${levelColor}">${levelName}</span></p>
      <p><strong>Description:</strong> ${escapeHtml(warning.description || 'N/A')}</p>
      <p><strong>Submitted at:</strong> ${escapeHtml(formatSubmittedAt(warning.created_at))}</p>
      <p><strong>Localização:</strong> ${hasLocation(warning) ? `${lat.toFixed(6)}, ${lng.toFixed(6)}` : 'Sem localização guardada para este aviso.'}</p>
    `;

    detailModal.style.display = 'flex';

    if (hasLocation(warning) && window.L) {
      setTimeout(() => renderDetailMap(lat, lng, warning.name || 'Warning'), 0);
    } else {
      document.getElementById('warningDetailMap').innerHTML = '<p class="no-warnings">No map location available.</p>';
    }
  }

  function renderDetailMap(lat, lng, title) {
    const mapEl = document.getElementById('warningDetailMap');
    mapEl.innerHTML = '';

    if (detailMap) {
      detailMap.remove();
      detailMap = null;
      detailMarker = null;
    }

    detailMap = L.map('warningDetailMap').setView([lat, lng], 14);
    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 19,
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
    }).addTo(detailMap);

    detailMarker = L.marker([lat, lng]).addTo(detailMap);
    detailMarker.bindPopup(escapeHtml(title)).openPopup();
    detailMap.invalidateSize();
  }

  function closeWarningDetail() {
    detailModal.style.display = 'none';
    if (detailMap) {
      detailMap.remove();
      detailMap = null;
      detailMarker = null;
    }
  }

  async function deleteWarningAsHelper(event) {
    event.stopPropagation();
    const warningId = Number(event.target.dataset.id);
    if (!isHelper || !warningId) return;

    if (!confirm('Tem a certeza que quer remover este alerta?')) return;

    if (!window.bd || typeof window.bd.deleteWarning !== 'function') {
      alert('Ligacao a base de dados indisponivel.');
      return;
    }

    try {
      await window.bd.deleteWarning(warningId);
      allWarnings = allWarnings.filter((warning) => warning.id !== warningId);
      const filteredWarnings = getCurrentFilteredWarnings();
      renderWarnings(filteredWarnings);
      renderOverviewMap(filteredWarnings);
      renderIslandsMap(filteredWarnings);
      alert('Alerta removido com sucesso.');
    } catch (err) {
      console.error('[map] delete warning error', err);
      alert('Erro ao remover alerta.');
    }
  }

  function getCurrentFilteredWarnings() {
    const selectedLevel = levelFilter.value;
    if (!selectedLevel) return allWarnings;
    return allWarnings.filter(w => w.id_level == selectedLevel);
  }

  levelFilter.addEventListener('change', () => {
    const filteredWarnings = getCurrentFilteredWarnings();
    renderWarnings(filteredWarnings);
    renderOverviewMap(filteredWarnings);
    renderIslandsMap(filteredWarnings);
  });

  closeDetailButton.addEventListener('click', closeWarningDetail);
  detailModal.addEventListener('click', (event) => {
    if (event.target.classList.contains('warning-detail-overlay')) {
      closeWarningDetail();
    }
  });

  await loadWarningsFromBd();
});
