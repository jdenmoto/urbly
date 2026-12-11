import { describe, expect, it } from 'vitest';

// @ts-expect-error -- modulo .mjs de scripts sin tipos
import { assertDestructiveProjectAllowed } from '../scripts/lib/projectGuard.mjs';

describe('hallazgo 1: guarda de proyecto para scripts destructivos', () => {
  it('permite proyectos de staging/dev/demo', () => {
    for (const id of ['urbly-staging', 'urbly-dev', 'demo-urbly-rules']) {
      expect(() => assertDestructiveProjectAllowed(id, {})).not.toThrow();
    }
  });

  it('rechaza produccion y proyecto vacio', () => {
    expect(() => assertDestructiveProjectAllowed('urbly-2bae2', {})).toThrow(/rechaz/i);
    expect(() => assertDestructiveProjectAllowed('', {})).toThrow();
    expect(() => assertDestructiveProjectAllowed(undefined, {})).toThrow();
  });

  it('permite otro proyecto solo si ALLOW_DESTRUCTIVE_PROJECT_ID coincide exactamente', () => {
    expect(() => assertDestructiveProjectAllowed('otro-proj', { ALLOW_DESTRUCTIVE_PROJECT_ID: 'otro-proj' })).not.toThrow();
    expect(() => assertDestructiveProjectAllowed('urbly-2bae2', { ALLOW_DESTRUCTIVE_PROJECT_ID: 'otro-proj' })).toThrow();
  });
});
