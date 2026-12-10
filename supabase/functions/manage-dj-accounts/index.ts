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

    for (const account of accounts || []) {
      const { data: userData, error: userError } =
        await admin.auth.admin.getUserById(account.user_id);

      if (userError) throw userError;

      result.push({
        user_id: account.user_id,
        email: userData.user?.email || '',
        role: account.role,
        is_active: account.is_active,
        created_at: account.created_at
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
