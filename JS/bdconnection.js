/*
  Supabase connection + robust REST fallback for inserts.
  Exports window.bd with: initSupabase(), insertHelper(payload), fetchRegions(), testConnection()
  Uses project URL/key already fornecidos in workspace.
*/

const SUPABASE_URL = 'https://egrzppdozslsbntbodjq.supabase.co';
const SUPABASE_ANON_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImVncnpwcGRvenNsc2JudGJvZGpxIiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODA5MDM5OTgsImV4cCI6MjA5NjQ3OTk5OH0.oY1IegVwwMRrELExW5j9UQ-Zzjim8uyYyvTIvB7U1mE';

let supa = null;

function initSupabase() {
  if (supa) return supa;
  if (typeof window.supabase === 'undefined') {
    console.error('[bd] window.supabase not available');
    return null;
  }
  supa = window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);
  console.debug('[bd] Supabase client initialized');
  return supa;
}

// helper to perform REST calls and parse JSON/text
async function restFetch(path, opts = {}) {
  const url = SUPABASE_URL + path;
  const headers = {
    'Authorization': `Bearer ${SUPABASE_ANON_KEY}`,
    'Content-Type': 'application/json'
  };

  // Merge custom headers (não duplicar Accept)
  if (opts.headers) {
    Object.assign(headers, opts.headers);
  }

  // Garante que Accept está presente
  if (!headers['Accept']) {
    headers['Accept'] = 'application/json';
  }

  console.debug('[restFetch]', opts.method || 'GET', path, { headers, body: opts.body });

  const r = await fetch(url, { ...opts, headers });
  const contentType = r.headers.get('content-type') || '';
  const isJson = contentType.includes('application/json');
  const body = isJson ? await r.json() : await r.text();

  return { ok: r.ok, status: r.status, body, raw: r };
}

// returns { ok, status, body } or throws on network error
async function testConnection() {
  try {
    const client = initSupabase();
    if (!client) {
      return { ok: false, status: 0, body: 'Supabase not initialized' };
    }
    const { data, error } = await client.from('user').select('count', { count: 'exact' });
    if (error) throw error;
    return { ok: true, status: 200, body: data };
  } catch (err) {
    console.error('[bd:testConnection] error', err);
    return { ok: false, status: 500, body: err.message };
  }
}

async function fetchRegions() {
  try {
    const client = initSupabase();
    if (!client) {
      console.error('[bd:fetchRegions] client not initialized');
      return [];
    }
    const { data, error } = await client.from('regions').select('*');
    if (error) throw error;
    return data || [];
  } catch (err) {
    console.error('[bd:fetchRegions] error', err);
    return [];
  }
}

// helper must be object { name, email, region, motivation_text, cv_path }
// returns inserted row (representation) or throws {status, body}
async function insertHelper(helper) {
  try {
    // build explicit payload (cv_path removed)
    const payload = {
      name: (helper.name || '').toString(),
      email: (helper.email || '').toString(),
      region: helper.region != null ? Number(helper.region) : null,
      motivation_text: (helper.motivation_text || '').toString()
    };

    const client = initSupabase();
    if (client) {
      // use .select() to return representation; .single() to get single row
      const { data, error } = await client.from('helper').insert([payload]).select().single();
      if (error) throw error;
      return data;
    }

    // REST fallback
    const r = await restFetch('/rest/v1/helper', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'Prefer': 'return=representation' },
      body: JSON.stringify(payload)
    });
    console.info('[bd:insertHelper] response', r);
    if (!r.ok) throw r;
    return Array.isArray(r.body) ? r.body[0] : r.body;
  } catch (err) {
    console.error('[bd:insertHelper] failed', err);
    throw err;
  }
}

async function insertUser(user) {
  try {
    const payload = {
      first_name: (user.first_name || '').toString(),
      last_name: (user.last_name || '').toString(),
      email: (user.email || '').toString(),
      org: (user.org || '').toString(),
      password: (user.password || '').toString()
    };

    const client = initSupabase();
    if (!client) {
      throw new Error('Supabase client not initialized');
    }

    console.debug('[bd:insertUser] inserting user', payload);
    const { data, error } = await client
      .from('user')
      .insert([payload])
      .select()
      .single();

    if (error) {
      console.error('[bd:insertUser] insert error', error);
      throw error;
    }

    console.debug('[bd:insertUser] success', data);
    return data;
  } catch (err) {
    console.error('[bd:insertUser] failed', err);
    throw err;
  }
}

async function updateUser(id, user) {
  try {
    const payload = {
      first_name: (user.first_name || '').toString(),
      last_name: (user.last_name || '').toString(),
      email: (user.email || '').toString(),
      org: (user.org || '').toString()
    };

    const client = initSupabase();
    if (!client) {
      throw new Error('Supabase client not initialized');
    }

    const { data, error } = await client
      .from('user')
      .update(payload)
      .eq('id', id)
      .select()
      .single();

    if (error) throw error;
    return data;
  } catch (err) {
    console.error('[bd:updateUser] failed', err);
    throw err;
  }
}

async function deleteUser(id) {
  try {
    const client = initSupabase();
    if (!client) {
      throw new Error('Supabase client not initialized');
    }

    const { error } = await client
      .from('user')
      .delete()
      .eq('id', id);

    if (error) throw error;
    return true;
  } catch (err) {
    console.error('[bd:deleteUser] failed', err);
    throw err;
  }
}

async function fetchHelperApplications() {
  try {
    const client = initSupabase();
    if (!client) {
      throw new Error('Supabase client not initialized');
    }

    const { data, error } = await client
      .from('helper')
      .select('*')
      .order('id', { ascending: false });

    if (error) throw error;
    return data || [];
  } catch (err) {
    console.error('[bd:fetchHelperApplications] failed', err);
    throw err;
  }
}

async function deleteHelperApplication(id) {
  try {
    const client = initSupabase();
    if (!client) {
      throw new Error('Supabase client not initialized');
    }

    const { error } = await client
      .from('helper')
      .delete()
      .eq('id', id);

    if (error) throw error;
    return true;
  } catch (err) {
    console.error('[bd:deleteHelperApplication] failed', err);
    throw err;
  }
}

async function approveHelperApplication(application) {
  try {
    const client = initSupabase();
    if (!client) {
      throw new Error('Supabase client not initialized');
    }

    const email = (application.email || '').toString().trim();
    if (!email) {
      throw new Error('Helper application email missing');
    }

    const { data, error } = await client
      .from('user')
      .update({ id_status: 2 })
      .eq('email', email)
      .select()
      .single();

    if (error) throw error;

    await deleteHelperApplication(application.id);
    return data;
  } catch (err) {
    console.error('[bd:approveHelperApplication] failed', err);
    throw err;
  }
}

function normaliseWarningLevel(level) {
  const levelMap = {
    critical: 1,
    high: 2,
    medium: 3,
    low: 4
  };

  if (typeof level === 'number') return level;

  const value = (level || '').toString().trim().toLowerCase();
  return levelMap[value] || Number(value) || null;
}

async function insertWarning(warning) {
  try {
    const payload = {
      name: (warning.name || '').toString(),
      description: (warning.description || '').toString(),
      id_level: normaliseWarningLevel(warning.level ?? warning.id_level),
      latitude: warning.latitude != null ? Number(warning.latitude) : null,
      longitude: warning.longitude != null ? Number(warning.longitude) : null,
      created_at: warning.created_at || new Date().toISOString()
    };

    if (!payload.id_level) {
      throw new Error('Nivel do aviso invalido');
    }

    if (!Number.isFinite(payload.latitude) || !Number.isFinite(payload.longitude)) {
      throw new Error('Localizacao do aviso invalida');
    }

    const client = initSupabase();
    if (!client) {
      throw new Error('Supabase client not initialized');
    }

    const { data, error } = await client
      .from('warnings')
      .insert([payload])
      .select()
      .single();

    if (error) throw error;
    return data;
  } catch (err) {
    console.error('[bd:insertWarning] failed', err);
    throw err;
  }
}

async function deleteWarning(id) {
  try {
    const client = initSupabase();
    if (!client) {
      throw new Error('Supabase client not initialized');
    }

    const { error } = await client
      .from('warnings')
      .delete()
      .eq('id', id);

    if (error) throw error;
    return true;
  } catch (err) {
    console.error('[bd:deleteWarning] failed', err);
    throw err;
  }
}

// Expose to global
window.bd = {
  initSupabase,
  testConnection,
  fetchRegions,
  insertHelper,
  insertUser,
  updateUser,
  deleteUser,
  fetchHelperApplications,
  deleteHelperApplication,
  approveHelperApplication,
  insertWarning,
  deleteWarning
};
