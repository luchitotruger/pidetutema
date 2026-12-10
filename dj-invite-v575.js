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
  params.get('type') || hash.get('type');

 const tokenHash = params.get('token_hash');

 if (inviteType !== 'invite' || !tokenHash) {
  showMessage(
   'Abre el enlace original de invitación recibido por correo.',
   'error'
  );
  return;
 }

 const { data, error } = await db.auth.verifyOtp({
  token_hash: tokenHash,
  type: 'invite'
 });

 if (error || !data.session) {
  showMessage(
   'La invitación no es válida o ha expirado.',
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
