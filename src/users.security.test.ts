import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const h = vi.hoisted(() => {
  const state = {
    sets: [] as Array<{ path: string; data: unknown }>,
    claimsSet: [] as Array<{ uid: string; claims: Record<string, unknown> }>,
    existingClaims: {} as Record<string, unknown>
  };
  const authAdmin = {
    createUser: vi.fn(async () => ({ uid: 'new-uid' })),
    getUser: vi.fn(async () => ({ uid: 'u1', customClaims: state.existingClaims })),
    getUserByEmail: vi.fn(async () => ({ uid: 'qa-uid' })),
    updateUser: vi.fn(async () => ({})),
    setCustomUserClaims: vi.fn(async (uid: string, claims: Record<string, unknown>) => {
      state.claimsSet.push({ uid, claims });
    })
  };
  return { state, authAdmin };
});
const { authAdmin } = h;
const sets = h.state.sets;
const claimsSet = h.state.claimsSet;

vi.mock('../functions/src/admin', () => ({
  authAdmin: h.authAdmin,
  FieldValue: { serverTimestamp: () => 'ts' },
  db: {
    collection: (c: string) => ({
      doc: (id: string) => ({
        get: async () => ({ exists: true }),
        set: async (data: unknown) => {
          sets.push({ path: `${c}/${id}`, data });
        },
        collection: (c2: string) => ({
          doc: (id2: string) => ({
            set: async (data: unknown) => {
              sets.push({ path: `${c}/${id}/${c2}/${id2}`, data });
            }
          })
        })
      })
    })
  }
}));

import { createUser, getQaLogin, updateUser } from '../functions/src/users';

const call = (fn: unknown, data: unknown, auth?: unknown) =>
  (fn as { run: (r: unknown) => Promise<unknown> }).run({ data, auth });
const adminAuth = { uid: 'admin-1', token: { role: 'admin', activeAccountId: 'account-a' } };

beforeEach(() => {
  sets.length = 0;
  claimsSet.length = 0;
  h.state.existingClaims = {};
  vi.unstubAllEnvs();
});
afterEach(() => vi.unstubAllEnvs());

describe('hallazgo 3: getQaLogin', () => {
  it('rechaza fuera del emulador aunque ENABLE_LOCAL_QA_AUTH=true', async () => {
    vi.stubEnv('FUNCTIONS_EMULATOR', '');
    vi.stubEnv('ENABLE_LOCAL_QA_AUTH', 'true');
    vi.stubEnv('SEED_DEMO_PASSWORD', 'x-from-env');
    await expect(call(getQaLogin, { role: 'admin' })).rejects.toMatchObject({ code: 'failed-precondition' });
  });

  it('en emulador sin SEED_DEMO_PASSWORD falla en vez de usar una clave por defecto', async () => {
    vi.stubEnv('FUNCTIONS_EMULATOR', 'true');
    vi.stubEnv('SEED_DEMO_PASSWORD', '');
    await expect(call(getQaLogin, { role: 'admin' })).rejects.toMatchObject({ code: 'failed-precondition' });
    expect(authAdmin.updateUser).not.toHaveBeenCalled();
  });

  it('en emulador con clave explicita devuelve credenciales', async () => {
    vi.stubEnv('FUNCTIONS_EMULATOR', 'true');
    vi.stubEnv('SEED_DEMO_PASSWORD', 'local-only-pass');
    await expect(call(getQaLogin, { role: 'admin' })).resolves.toMatchObject({ password: 'local-only-pass' });
  });
});

describe('hallazgo 4: claim activeAccountId', () => {
  it('createUser asigna activeAccountId del admin que crea y la membresia', async () => {
    await call(createUser, { email: 'a@b.co', role: 'operator' }, adminAuth);
    expect(claimsSet[0].claims).toMatchObject({ role: 'operator', activeAccountId: 'account-a' });
    expect(sets.find((s) => s.path === 'accounts/account-a/members/new-uid')?.data).toMatchObject({
      role: 'operator',
      accountId: 'account-a'
    });
  });

  it('updateUser conserva claims existentes (activeAccountId) al cambiar el rol', async () => {
    h.state.existingClaims = { role: 'view', activeAccountId: 'account-a', extra: 1 };
    await call(updateUser, { uid: 'u1', role: 'editor' }, adminAuth);
    expect(claimsSet[0].claims).toMatchObject({ role: 'editor', activeAccountId: 'account-a', extra: 1 });
  });
});
