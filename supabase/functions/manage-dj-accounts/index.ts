import { createClient } from 'npm:@supabase/supabase-js@2';

const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers':
    'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS'
};

function respond(data: unknown, status = 200) {
  return Response.json(data, {
    status,
    headers: cors
  });
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: cors });
  }

  if (req.method !== 'POST') {
    return respond({ ok: false, error: 'method_not_allowed' }, 405);
  }

  try {
    const token = (req.headers.get('Authorization') || '')
      .replace(/^Bearer\s+/i, '')
      .trim();

    if (!token) {
      return respond({ ok: false, error: 'authentication_required' }, 401);
    }

    const url = Deno.env.get('SUPABASE_URL');
    const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');

    if (!url || !serviceKey) {
      throw new Error('Configuración del servidor incompleta');
    }

    const admin = createClient(url, serviceKey, {
      auth: {
        autoRefreshToken: false,
        persistSession: false
      }
    });

    // Validar realmente la identidad del solicitante.
    const { data: authData, error: authError } =
      await admin.auth.getUser(token);

    if (authError || !authData.user) {
      return respond({ ok: false, error: 'invalid_session' }, 401);
    }

    const userId = authData.user.id;

    // Solo administradores activos.
    const { data: access, error: accessError } = await admin
      .from('dj_access')
      .select('role,is_active')
      .eq('user_id', userId)
      .maybeSingle();

    if (accessError) throw accessError;

    if (access?.role !== 'admin' || access?.is_active !== true) {
      return respond({ ok: false, error: 'admin_not_authorized' }, 403);
    }

    const body = await req.json().catch(() => ({}));

    if (body.action === 'create') {
      const email = String(body.email || '').trim().toLowerCase();
      const name = String(body.name || '').trim();

      if (
        !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ||
        name.length < 2 ||
        name.length > 100
      ) {
        return respond({
          ok: false,
          error: 'invalid_dj_data'
        }, 400);
      }

      const redirectTo = Deno.env.get('DJ_INVITE_REDIRECT_URL');

      if (!redirectTo) {
        return respond({
          ok: false,
          error: 'invite_redirect_not_configured'
        }, 500);
      }

      const { data: invited, error: inviteError } =
        await admin.auth.admin.inviteUserByEmail(email, {
          redirectTo,
          data: { display_name: name }
        });

      if (inviteError || !invited.user) {
        return respond({
          ok: false,
          error: 'invite_failed'
        }, 400);
      }

      const { error: insertError } = await admin
        .from('dj_access')
        .insert({
          user_id: invited.user.id,
          role: 'dj',
          is_active: false
        });

      if (insertError) {
        console.error('DJ_ACCESS_INSERT_FAILED', insertError.message);
        return respond({
          ok: false,
          error: 'account_requires_review'
        }, 500);
      }

      return respond({
        ok: true,
        user_id: invited.user.id,
        status: 'pending_activation'
      });
    }

    if (body.action === 'activate' ||
        body.action === 'deactivate') {

      const targetId = String(body.user_id || '').trim();

      if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(targetId)) {
        return respond({
          ok: false,
          error: 'invalid_user_id'
        }, 400);
      }

      const { data: target, error: targetError } = await admin
        .from('dj_access')
        .select('user_id,role,is_active')
        .eq('user_id', targetId)
        .maybeSingle();

      if (targetError) throw targetError;

      if (!target) {
        return respond({
          ok: false,
          error: 'account_not_found'
        }, 404);
      }

      // Los roles administrativos no se modifican desde estas acciones.
      if (target.role !== 'dj') {
        return respond({
          ok: false,
          error: 'protected_admin_account'
        }, 403);
      }

      const activate = body.action === 'activate';

      const { error: updateError } = await admin
        .from('dj_access')
        .update({ is_active: activate })
        .eq('user_id', targetId)
        .eq('role', 'dj');

      if (updateError) throw updateError;

      return respond({
        ok: true,
        user_id: targetId,
        is_active: activate,
        status: activate ? 'activated' : 'deactivated'
      });
    }

    if (body.action === 'update') {

      const targetId = String(body.user_id || '').trim();
      const fullName = String(body.full_name || '').trim();
      const businessName = String(body.business_name || '').trim();
      const phone = String(body.phone || '').trim();

      const uuidPattern =
        /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

      if (
        !uuidPattern.test(targetId) ||
        fullName.length > 100 ||
        businessName.length > 100 ||
        phone.length > 30
      ) {
        return respond({
          ok: false,
          error: 'invalid_profile_data'
        }, 400);
      }

      const { data: target, error: targetError } = await admin
        .from('dj_access')
        .select('user_id,role')
        .eq('user_id', targetId)
        .maybeSingle();

      if (targetError) throw targetError;

      if (!target) {
        return respond({
          ok: false,
          error: 'account_not_found'
        }, 404);
      }

      if (target.role !== 'dj') {
        return respond({
          ok: false,
          error: 'protected_admin_account'
        }, 403);
      }

      const { error: profileError } = await admin
        .from('dj_profiles')
        .upsert({
          user_id: targetId,
          full_name: fullName,
          business_name: businessName,
          phone: phone || null,
          updated_at: new Date().toISOString()
        }, {
          onConflict: 'user_id'
        });

      if (profileError) throw profileError;

      return respond({
        ok: true,
        user_id: targetId,
        status: 'updated'
      });
    }

    if (body.action !== 'list') {
      return respond({ ok: false, error: 'invalid_action' }, 400);
    }

    const { data: accounts, error: listError } = await admin
      .from('dj_access')
      .select('user_id,role,is_active,created_at')
      .order('created_at', { ascending: false })
      .limit(100);

    if (listError) throw listError;

    const result = [];

    const { data: profiles, error: profilesError } = await admin
      .from('dj_profiles')
      .select('user_id,full_name,business_name,phone');

    if (profilesError) throw profilesError;

    const profileMap = new Map(
      (profiles || []).map(profile => [profile.user_id, profile])
    );

    for (const account of accounts || []) {
      const { data: userData, error: userError } =
        await admin.auth.admin.getUserById(account.user_id);

      if (userError) throw userError;

      const profile = profileMap.get(account.user_id);

      result.push({
        user_id: account.user_id,
        email: userData.user?.email || '',
        role: account.role,
        is_active: account.is_active,
        created_at: account.created_at,
        full_name: profile?.full_name || '',
        business_name: profile?.business_name || '',
        phone: profile?.phone || ''
      });
    }

    return respond({
      ok: true,
      accounts: result
    });

  } catch (error) {
    console.error(
      'MANAGE_DJ_ACCOUNTS_ERROR',
      error instanceof Error ? error.message : String(error)
    );

    return respond({
      ok: false,
      error: 'internal_error'
    }, 500);
  }
});
