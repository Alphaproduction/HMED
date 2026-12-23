/** @jest-environment node */
'use strict';

const { buildAppEnv } = require('../../scripts/bench-local-engine.cjs');

describe('benchmark engine — configuration du limiteur par environnement', () => {
  test('transmet RATE_LIMIT_MAX_REQUESTS et RATE_LIMIT_WINDOW_SECONDS au serveur de bench', () => {
    const env = buildAppEnv({ DB: { name: 'db' }, D2: { name: 'd2' } }, 'hash', {
      RATE_LIMIT_MAX_REQUESTS: '6000',
      RATE_LIMIT_WINDOW_SECONDS: '60',
    });
    expect(env.RATE_LIMIT_MAX_REQUESTS).toBe('6000');
    expect(env.RATE_LIMIT_WINDOW_SECONDS).toBe('60');
    expect(env.LOCAL_MODE).toBe('true');
    expect(env.DB).toEqual({ name: 'db' });
  });

  test('ne fixe aucune valeur par défaut de limiteur et ignore les valeurs vides', () => {
    const env = buildAppEnv({ DB: {}, D2: {} }, 'hash', {
      RATE_LIMIT_MAX_REQUESTS: '',
      RATE_LIMIT_WINDOW_SECONDS: '   ',
    });
    expect(env.RATE_LIMIT_MAX_REQUESTS).toBeUndefined();
    expect(env.RATE_LIMIT_WINDOW_SECONDS).toBeUndefined();
    expect(env.LOCAL_MODE).toBe('true');
  });
});
