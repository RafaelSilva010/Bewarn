document.addEventListener('DOMContentLoaded', () => {
  const form = document.getElementById('warnForm');
  if (!form) return;

  const PORTUGAL_CENTER = [39.6, -8.0];
  const PORTUGAL_ZOOM = 7;
  const PORTUGAL_BOUNDS = [
    [32.2, -31.6],
    [42.3, -6.0]
  ];
  const latitudeEl = document.getElementById('latitude');
  const longitudeEl = document.getElementById('longitude');
  const selectedLocationText = document.getElementById('selectedLocationText');
  let warningMap = null;
  let warningMarker = null;

  function setSelectedLocation(lat, lng) {
    latitudeEl.value = lat.toFixed(6);
    longitudeEl.value = lng.toFixed(6);
    selectedLocationText.textContent = `Local selecionado: ${latitudeEl.value}, ${longitudeEl.value}`;

    if (warningMarker) {
      warningMarker.setLatLng([lat, lng]);
    } else {
      warningMarker = L.marker([lat, lng]).addTo(warningMap);
    }
  }

  if (window.L && document.getElementById('warningLocationMap')) {
    warningMap = L.map('warningLocationMap', {
      minZoom: 6,
      maxBounds: PORTUGAL_BOUNDS,
      maxBoundsViscosity: 0.75
    }).setView(PORTUGAL_CENTER, PORTUGAL_ZOOM);
    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 19,
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
    }).addTo(warningMap);

    warningMap.on('click', (event) => {
      setSelectedLocation(event.latlng.lat, event.latlng.lng);
    });

    if (navigator.geolocation) {
      navigator.geolocation.getCurrentPosition((position) => {
        warningMap.setView([position.coords.latitude, position.coords.longitude], 13);
      });
    }
  }

  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    if (!form.checkValidity()) {
      form.reportValidity();
      return;
    }

    const name = (document.getElementById('warning')?.value || '').trim();
    const description = (document.getElementById('reason')?.value || '').trim();
    const level = (document.getElementById('level')?.value || '').trim();
    const latitude = latitudeEl?.value;
    const longitude = longitudeEl?.value;
    const created_at = new Date().toISOString();
    const confirmInfo = document.getElementById('confirm')?.checked;

    if (!confirmInfo) {
      alert('Por favor confirme que a informacao e precisa.');
      return;
    }

    if (!latitude || !longitude) {
      alert('Por favor selecione a localizacao do aviso no mapa.');
      return;
    }

    if (!window.bd || typeof window.bd.insertWarning !== 'function') {
      console.error('[warn] BD client not available');
      alert('Ligacao a base de dados indisponivel.');
      return;
    }

    try {
      console.debug('[warn] payload', { name, description, level, latitude, longitude, created_at });
      await window.bd.insertWarning({ name, description, level, latitude, longitude, created_at });
      alert('Aviso enviado com sucesso.');
      form.reset();
      latitudeEl.value = '';
      longitudeEl.value = '';
      selectedLocationText.textContent = 'Clica no mapa para escolher o local do aviso.';

      if (warningMarker) {
        warningMap.removeLayer(warningMarker);
        warningMarker = null;
      }
    } catch (err) {
      console.error('[warn] insert error', err);
      let errMsg = 'ver consola';
      try {
        if (err && typeof err === 'object') {
          if (err.status || err.message) errMsg = `${err.status || ''} ${err.message || ''}`.trim();
          if (err.body) errMsg += ` - ${JSON.stringify(err.body)}`;
        }
      } catch (innerErr) {
        console.warn('[warn] error parse failed', innerErr);
      }
      alert('Erro ao enviar aviso: ' + errMsg);
    }
  });
});
