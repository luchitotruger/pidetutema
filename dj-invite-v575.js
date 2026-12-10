'use strict';

(async () => {

 const form = document.getElementById('passwordForm');
 const message = document.getElementById('message');
 const password = document.getElementById('password');
 const confirmPassword = document.getElementById('confirmPassword');
 const button = document.getElementById('saveButton');

 const cfg = window.APP_CONFIG;

 function showMessage(text, type = '') {
  message.textContent = text;
  message.className = type;
 }

 if (!cfg?.SUPABASE_URL || !cfg?.SUPABASE_PUBLISHABLE_KEY) {
  showMessage('Configuración no disponible.', 'error');
  return;
 }

 const db = supabase.createClient(
  cfg.SUPABASE_URL,
  cfg.SUPABASE_PUBLISHABLE_KEY,
  {
   auth: {
    persistSession: false,
    autoRefreshToken: false,
    detectSessionInUrl: true
   }
  }
 );

 const params = new URLSearchParams(location.search);
 const hash = new URLSearchParams(location.hash.slice(1));

 const inviteType =
  hash.get('type') || params.get('type');

 const hasInviteCallback =
  hash.has('access_token') &&
  hash.has('refresh_token');

 if (inviteType !== 'invite' || !hasInviteCallback) {
  showMessage(
   'Abre el enlace original de invitación recibido por correo.',
   'error'
  );
  return;
 }

 const {data, error} = await db.auth.getSession();

 if (error || !data.session) {
  showMessage(
   'La invitación no es válida o ha expirado.',
   'error'
  );
  return;
 }

 const {data: identity, error: identityError} =
  await db.auth.getUser();

 if (identityError || !identity.user ||
     identity.user.id !== data.session.user.id) {
  showMessage('No se pudo validar la identidad.', 'error');
  return;
 }

 const {data: access, error: accessError} = await db
  .from('dj_access')
  .select('role,is_active')
  .eq('user_id', identity.user.id)
  .maybeSingle();

 if (accessError ||
     access?.role !== 'dj' ||
     access?.is_active !== false) {
  showMessage(
   'Esta invitación no corresponde a una cuenta DJ pendiente.',
   'error'
  );
  return;
 }

 history.replaceState(
  null,
  '',
  location.pathname
 );

 form.hidden = false;

 showMessage('Invitación validada correctamente.', 'success');

 form.addEventListener('submit', async e => {

  e.preventDefault();

  if (password.value !== confirmPassword.value) {
   showMessage('Las contraseñas no coinciden.', 'error');
   return;
  }

  if (password.value.length < 12) {
   showMessage('Utiliza al menos 12 caracteres.', 'error');
   return;
  }

  button.disabled = true;
  showMessage('Guardando contraseña...');

  const {error} = await db.auth.updateUser({
   password: password.value
  });

  if (error) {
   showMessage('No se pudo configurar la contraseña.', 'error');
   button.disabled = false;
   return;
  }

  form.hidden = true;

  showMessage(
   '✅ Contraseña configurada correctamente. ' +
   'Tu cuenta está pendiente de autorización del administrador.',
   'success'
  );

  await db.auth.signOut();

 });

})().catch(error => {
 console.error('DJ_INVITE_ERROR', error);
 const message = document.getElementById('message');
 if (message) {
  message.textContent = 'No se pudo validar la invitación.';
  message.className = 'error';
 }
});
