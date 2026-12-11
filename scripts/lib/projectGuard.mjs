// Evita que scripts destructivos (clear/seed) corran contra un proyecto que no sea de pruebas.
const SAFE_PROJECT = /(-staging|-dev|-test)$|^demo-/;

export function assertDestructiveProjectAllowed(projectId, env = process.env) {
  if (projectId && (SAFE_PROJECT.test(projectId) || env.ALLOW_DESTRUCTIVE_PROJECT_ID === projectId)) return;
  throw new Error(
    `Proyecto "${projectId || ''}" rechazado: solo proyectos *-staging, *-dev, *-test o demo-*. ` +
      'Para otro proyecto de pruebas defina ALLOW_DESTRUCTIVE_PROJECT_ID con su id exacto.'
  );
}
