'use strict';
(() => {
  const cfg = window.APP_CONFIG || {};
  const db = window.__PTT_DB || supabase.createClient(
    cfg.SUPABASE_URL, cfg.SUPABASE_PUBLISHABLE_KEY,
    { auth: { persistSession: true, autoRefreshToken: true } }
  );
  const $ = id => document.getElementById(id);
  const esc = v => String(v ?? '').replace(/[&<>"']/g,
    c => ({ '&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;' }[c]));
  const MSG = {
    admin_not_authorized: 'Tu cuenta no tiene permisos de administrador.',
    invalid_dj_data: 'Revisa el nombre y el correo.',
    invite_failed: 'No se pudo enviar la invitación (¿correo ya registrado?).',
    invalid_profile_data: 'Datos de perfil no válidos.',
    protected_admin_account: 'Las cuentas administradoras están protegidas.',
    account_not_found: 'Cuenta no encontrada.',
    account_requires_review: 'Invitación enviada, pero el registro requiere revisión.'
  };
  let accounts = [], editing = null;

  function notice(text, error = false) {
    $('admNotice').textContent = text;
    $('admNotice').className = 'adm-notice' + (error ? ' error' : '');
  }

  async function call(body) {
    const { data, error } = await db.functions.invoke('manage-dj-accounts', { body });
    if (error) {
      let code = error.message;
      try { code = (await error.context.json()).error || code; } catch {}
      throw new Error(MSG[code] || code);
    }
    if (!data?.ok) throw new Error(MSG[data?.error] || data?.error || 'Error');
    return data;
  }

  function render() {
    const djs = accounts.filter(a => a.role === 'dj');
    $('admStats').innerHTML = `
      <article><b>${djs.length}</b>👥 DJ registrados</article>
      <article><b>${djs.filter(a => a.is_active).length}</b>✅ Activos</article>
      <article><b>${djs.filter(a => !a.is_active).length}</b>⛔ Inactivos</article>`;
    const q = $('admSearch').value.trim().toLowerCase(), f = $('admFilter').value;
    const list = accounts.filter(a =>
      (!q || [a.email, a.full_name, a.business_name].join(' ').toLowerCase().includes(q)) &&
      (f === 'all' || (f === 'on' ? a.is_active : !a.is_active)));
    $('admList').innerHTML = list.map(a => `
      <article class="adm-dj">
        <div>
          <h3>${esc(a.business_name || a.full_name || 'DJ sin nombre')}
            ${a.role === 'admin' ? '<span class="badge admin">👑 ADMIN</span>'
              : `<span class="badge ${a.is_active ? 'on' : 'off'}">${a.is_active ? 'Activo' : 'Inactivo'}</span>`}</h3>
          <small>📧 ${esc(a.email)}</small>
          <small>👤 ${esc(a.full_name || '-')} · 📱 ${esc(a.phone || '-')}</small>
        </div>
        <div class="adm-actions">${a.role === 'admin' ? '' : `
          <button data-act="edit" data-id="${esc(a.user_id)}">✏️ Editar</button>
          ${a.is_active
            ? `<button class="off" data-act="deactivate" data-id="${esc(a.user_id)}">⛔ Desactivar</button>`
            : `<button class="ok" data-act="activate" data-id="${esc(a.user_id)}">✅ Activar</button>`}`}
        </div>
      </article>`).join('') || '<p>No hay cuentas que coincidan.</p>';
  }

  async function load() {
    notice('Cargando cuentas…');
    accounts = (await call({ action: 'list' })).accounts || [];
    render();
    notice('');
  }

  function openForm(acc = null) {
    editing = acc;
    $('admFormTitle').textContent = acc ? '✏️ EDITAR DJ' : '🎧 NUEVO DJ';
    $('admFullName').value = acc?.full_name || '';
    $('admBusiness').value = acc?.business_name || '';
    $('admEmail').value = acc?.email || '';
    $('admEmail').readOnly = !!acc;
    $('admPhone').value = acc?.phone || '';
    $('admSave').textContent = acc ? '💾 GUARDAR' : '📩 CREAR E INVITAR';
    $('admDialog').showModal();
  }

  async function save(e) {
    e.preventDefault();
    const profile = {
      full_name: $('admFullName').value.trim(),
      business_name: $('admBusiness').value.trim(),
      phone: $('admPhone').value.trim()
    };
    $('admSave').disabled = true;
    try {
      let userId = editing?.user_id;
      if (!editing) {
        const created = await call({
          action: 'create',
          name: profile.full_name || profile.business_name,
          email: $('admEmail').value.trim()
        });
        userId = created.user_id;
      }
      await call({ action: 'update', user_id: userId, ...profile });
      $('admDialog').close();
      notice(editing ? '✅ Datos actualizados' : '📩 Invitación enviada. La cuenta queda inactiva hasta que la actives.');
      await load();
    } catch (err) {
      notice(err.message, true);
    } finally {
      $('admSave').disabled = false;
    }
  }

  async function onAction(e) {
    const b = e.target.closest('[data-act]');
    if (!b) return;
    const acc = accounts.find(a => a.user_id === b.dataset.id);
    if (!acc) return;
    if (b.dataset.act === 'edit') return openForm(acc);
    const activate = b.dataset.act === 'activate';
    const ask = activate
      ? `¿Autorizar a ${acc.email} para usar PIDE TU TEMA?`
      : `${acc.email} perderá el acceso DJ. Sus eventos NO se eliminan. ¿Continuar?`;
    if (!confirm(ask)) return;
    b.disabled = true;
    try {
      await call({ action: b.dataset.act, user_id: acc.user_id });
      notice(activate ? '✅ DJ activado' : '⛔ DJ desactivado');
      await load();
    } catch (err) {
      notice(err.message, true);
      b.disabled = false;
    }
  }

  async function enter() {
    $('admLogin').hidden = true;
    try {
      await load();
      $('admPanel').hidden = false;
      $('admLogout').hidden = false;
    } catch (err) {
      notice(err.message, true);
      $('admLogin').hidden = false;
    }
  }

  $('admLoginForm').onsubmit = async e => {
    e.preventDefault();
    notice('Validando acceso…');
    const { error } = await db.auth.signInWithPassword({
      email: $('admLoginEmail').value.trim(),
      password: $('admLoginPassword').value
    });
    if (error) return notice('Correo o contraseña incorrectos.', true);
    $('admLoginForm').reset();
    enter();
  };
  $('admLogout').onclick = async () => { await db.auth.signOut(); location.reload(); };
  $('admNew').onclick = () => openForm();
  $('admRefresh').onclick = () => load().catch(err => notice(err.message, true));
  $('admCancel').onclick = () => $('admDialog').close();
  $('admForm').onsubmit = save;
  $('admSearch').oninput = render;
  $('admFilter').onchange = render;
  $('admList').onclick = onAction;

  db.auth.getSession().then(({ data }) => data.session ? enter() : ($('admLogin').hidden = false));
})();
