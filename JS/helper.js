/*
  Helper form handler.
  - Reads ids present in helper.html (fullname,email,region,otherRegion,motivation,attachment)
  - Builds payload { name,email,region,motivation_text,cv_path } and calls window.bd.insertHelper
  - Shows console logs and user alerts for success/failure
*/

document.addEventListener('DOMContentLoaded', () => {
  const form = document.getElementById('helperForm');
  if (!form) return;

  const fullnameEl = document.getElementById('fullname');
  const emailEl = document.getElementById('email');
  const regionEl = document.getElementById('region');
  const otherRegionEl = document.getElementById('otherRegion');
  const otherRegionField = document.getElementById('otherRegionField');
  const motivationEl = document.getElementById('motivation');
  const attachmentEl = document.getElementById('attachment');

  const regionMap = { north: 1, center: 2, south: 3, islands: 4, other: 5 };

  // populate select from DB (non-destructive)
  (async () => {
    try {
      if (window.bd && typeof window.bd.fetchRegions === 'function' && regionEl) {
        const regs = await window.bd.fetchRegions();
        if (Array.isArray(regs) && regs.length) {
          const cur = regionEl.value;
          regionEl.innerHTML = '<option value="">Select your region</option>';
          regs.forEach(r => {
            const opt = document.createElement('option');
            opt.value = String(r.id);
            opt.textContent = r.name || String(r.id);
            regionEl.appendChild(opt);
          });
          if (cur) {
            const found = [...regionEl.options].some(o => o.value === String(cur));
            if (found) regionEl.value = cur;
          }
        } else {
          regionEl.innerHTML = '<option value="">Nenhuma região</option>';
        }
      }
    } catch (e) {
      console.warn('[helper] populate regions failed', e);
    }
  })();

  // show/hide other region input
  if (regionEl) {
    regionEl.addEventListener('change', () => {
      const v = (regionEl.value || '').toString();
      if (v === '5' || v.toLowerCase() === 'other') {
        otherRegionField.style.display = 'block';
        otherRegionEl.required = true;
      } else {
        otherRegionField.style.display = 'none';
        otherRegionEl.required = false;
        otherRegionEl.value = '';
      }
    });
  }

  form.addEventListener('submit', async (ev) => {
    ev.preventDefault();
    console.debug('[helper] submit clicked');

    if (!form.checkValidity()) { form.reportValidity(); console.warn('[helper] form invalid'); return; }

    try {
      const name = (fullnameEl?.value || '').trim();
      const email = (emailEl?.value || '').trim();
      const regionRaw = (regionEl?.value || '').toString().trim();
      
      // FIX: parseInt pode retornar NaN se regionRaw for vazio ou inválido
      let region = parseInt(regionRaw, 10);
      if (isNaN(region)) {
        // fallback: tenta map por nome
        region = regionMap[regionRaw.toLowerCase()] || null;
      }
      
      // se ainda for null/undefined/NaN e otherRegion tiver valor, usa 5
      if (!region && (otherRegionEl?.value || '').trim()) {
        region = 5;
      }
      
      const motivation_text = (motivationEl?.value || '').trim();

      console.debug('[helper] regionRaw:', regionRaw, 'parsed region:', region);

      // Agora bloqueia se region for inválido
      if (!region || isNaN(region)) {
        alert('Por favor selecione uma região válida.');
        console.warn('[helper] region invalid after parsing:', region);
        return;
      }

      const payload = { name, email, region, motivation_text };
      console.debug('[helper] payload', payload);

      if (!window.bd || typeof window.bd.insertHelper !== 'function') {
        console.error('[helper] window.bd.insertHelper missing');
        alert('Erro: BD client não disponível. Ver Console.');
        return;
      }

      try {
        if (typeof window.bd.initSupabase === 'function') {
          await window.bd.initSupabase();
          console.debug('[helper] supabase init attempted');
        }
      } catch (initErr) {
        console.warn('[helper] initSupabase failed', initErr);
      }

      const inserted = await window.bd.insertHelper(payload);
      console.info('[helper] inserted', inserted);
      alert('Candidatura enviada com sucesso.');
      form.reset();
    } catch (err) {
      console.error('[helper] insert error', err);
      let errMsg = 'ver consola';
      try {
        if (err && typeof err === 'object') {
          if (err.status || err.message) errMsg = `${err.status || ''} ${err.message || ''}`.trim();
          if (err.body) errMsg += ` — ${JSON.stringify(err.body)}`;
        }
      } catch (ee) { /* ignore */ }
      alert('Erro ao enviar candidatura: ' + errMsg);
    }
  });
});