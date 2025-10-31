/**
 * 🧪 Tests Unitaires - API Client
 * 
 * Tests pour utils/api-client.js:
 * - ✅ Vérification response.ok
 * - ✅ Retry automatique avec backoff
 * - ✅ Timeout handling
 * - ✅ Error messages friendly
 * - ✅ GET/POST/PUT/DELETE methods
 * 
 * @version 3.5.0
 * @date 2025-10-31
 */

import { ApiClient, ApiError } from '../../public/static/utils/api-client.js';

// Mock logger pour éviter logs dans tests
const mockLogger = {
  debug: jest.fn(),
  info: jest.fn(),
  success: jest.fn(),
  warn: jest.fn(),
  error: jest.fn()
};

describe('ApiError - Tests MVP', () => {
  
  test('getUserMessage() - Erreur timeout', () => {
    const error = new ApiError('Timeout', { isTimeout: true });
    expect(error.getUserMessage()).toContain('temps');
    expect(error.isRetryable()).toBe(true);
  });
  
  test('getUserMessage() - Erreur réseau', () => {
    const error = new ApiError('Network', { isNetworkError: true });
    expect(error.getUserMessage()).toContain('réseau');
    expect(error.isRetryable()).toBe(true);
  });
  
  test('getUserMessage() - Erreur 404', () => {
    const error = new ApiError('Not Found', { status: 404 });
    expect(error.getUserMessage()).toContain('introuvable');
    expect(error.isRetryable()).toBe(false);
  });
  
  test('getUserMessage() - Erreur 500', () => {
    const error = new ApiError('Server Error', { status: 500 });
    expect(error.getUserMessage()).toContain('serveur');
    expect(error.isRetryable()).toBe(true);
  });
  
  test('getUserMessage() - Erreur 429 (Rate Limiting)', () => {
    const error = new ApiError('Too Many Requests', { status: 429 });
    expect(error.getUserMessage()).toContain('requêtes');
    expect(error.isRetryable()).toBe(true);
  });
  
  test('isRetryable() - Erreurs 4xx non-retryables (sauf 429)', () => {
    expect(new ApiError('Bad Request', { status: 400 }).isRetryable()).toBe(false);
    expect(new ApiError('Unauthorized', { status: 401 }).isRetryable()).toBe(false);
    expect(new ApiError('Forbidden', { status: 403 }).isRetryable()).toBe(false);
    expect(new ApiError('Not Found', { status: 404 }).isRetryable()).toBe(false);
  });
  
  test('isRetryable() - Erreurs 5xx retryables', () => {
    expect(new ApiError('Internal Server Error', { status: 500 }).isRetryable()).toBe(true);
    expect(new ApiError('Bad Gateway', { status: 502 }).isRetryable()).toBe(true);
    expect(new ApiError('Service Unavailable', { status: 503 }).isRetryable()).toBe(true);
    expect(new ApiError('Gateway Timeout', { status: 504 }).isRetryable()).toBe(true);
  });
});

describe('ApiClient - Backoff Strategy', () => {
  
  test('calculateRetryDelay() - Backoff exponentiel', () => {
    const client = new ApiClient({
      retryDelay: 1000,
      backoffStrategy: 'exponential',
      backoffMultiplier: 2,
      enableJitter: false,
      logger: mockLogger
    });
    
    // 1s → 2s → 4s → 8s
    expect(client.calculateRetryDelay(1)).toBe(1000);
    expect(client.calculateRetryDelay(2)).toBe(2000);
    expect(client.calculateRetryDelay(3)).toBe(4000);
    expect(client.calculateRetryDelay(4)).toBe(8000);
  });
  
  test('calculateRetryDelay() - Backoff linéaire', () => {
    const client = new ApiClient({
      retryDelay: 1000,
      backoffStrategy: 'linear',
      enableJitter: false,
      logger: mockLogger
    });
    
    // 1s → 2s → 3s → 4s
    expect(client.calculateRetryDelay(1)).toBe(1000);
    expect(client.calculateRetryDelay(2)).toBe(2000);
    expect(client.calculateRetryDelay(3)).toBe(3000);
    expect(client.calculateRetryDelay(4)).toBe(4000);
  });
  
  test('calculateRetryDelay() - Jitter aléatoire ajouté', () => {
    const client = new ApiClient({
      retryDelay: 1000,
      backoffStrategy: 'exponential',
      enableJitter: true,
      logger: mockLogger
    });
    
    const delay = client.calculateRetryDelay(1);
    // Jitter: 0-500ms ajouté à 1000ms
    expect(delay).toBeGreaterThanOrEqual(1000);
    expect(delay).toBeLessThan(1500);
  });
});

describe('ApiClient - Request Success', () => {
  
  test('get() - Succès immédiat avec JSON', async () => {
    const client = new ApiClient({
      maxRetries: 3,
      timeout: 5000,
      logger: mockLogger
    });
    
    // Mock fetch success
    global.fetch = jest.fn().mockResolvedValue({
      ok: true,
      status: 200,
      headers: {
        get: () => 'application/json'
      },
      json: async () => ({ success: true, data: 'test' })
    });
    
    const result = await client.get('/api/test');
    
    expect(result).toEqual({ success: true, data: 'test' });
    expect(global.fetch).toHaveBeenCalledTimes(1);
  });
  
  test('post() - Succès avec body JSON', async () => {
    const client = new ApiClient({ logger: mockLogger });
    
    global.fetch = jest.fn().mockResolvedValue({
      ok: true,
      status: 201,
      headers: {
        get: () => 'application/json'
      },
      json: async () => ({ success: true, id: 123 })
    });
    
    const result = await client.post('/api/create', { name: 'Test' });
    
    expect(result).toEqual({ success: true, id: 123 });
    expect(global.fetch).toHaveBeenCalledWith(
      '/api/create',
      expect.objectContaining({
        method: 'POST',
        headers: expect.objectContaining({
          'Content-Type': 'application/json'
        }),
        body: JSON.stringify({ name: 'Test' })
      })
    );
  });
  
  test('put() - Succès avec update', async () => {
    const client = new ApiClient({ logger: mockLogger });
    
    global.fetch = jest.fn().mockResolvedValue({
      ok: true,
      status: 200,
      headers: {
        get: () => 'application/json'
      },
      json: async () => ({ success: true, updated: true })
    });
    
    const result = await client.put('/api/update/123', { name: 'Updated' });
    
    expect(result).toEqual({ success: true, updated: true });
    expect(global.fetch).toHaveBeenCalledWith(
      '/api/update/123',
      expect.objectContaining({
        method: 'PUT'
      })
    );
  });
  
  test('delete() - Succès avec suppression', async () => {
    const client = new ApiClient({ logger: mockLogger });
    
    global.fetch = jest.fn().mockResolvedValue({
      ok: true,
      status: 204,
      headers: {
        get: () => null
      },
      text: async () => ''
    });
    
    const result = await client.delete('/api/delete/123');
    
    expect(result).toBe('');
    expect(global.fetch).toHaveBeenCalledWith(
      '/api/delete/123',
      expect.objectContaining({
        method: 'DELETE'
      })
    );
  });
});

describe('ApiClient - Retry Logic', () => {
  
  test('Retry sur erreur 500 puis succès', async () => {
    const client = new ApiClient({
      maxRetries: 3,
      retryDelay: 100,
      backoffStrategy: 'linear',
      enableJitter: false,
      logger: mockLogger
    });
    
    let callCount = 0;
    global.fetch = jest.fn().mockImplementation(async () => {
      callCount++;
      
      if (callCount <= 2) {
        // Premières 2 tentatives: erreur 500
        return {
          ok: false,
          status: 500,
          statusText: 'Internal Server Error',
          headers: { get: () => 'application/json' }
        };
      } else {
        // 3ème tentative: succès
        return {
          ok: true,
          status: 200,
          headers: { get: () => 'application/json' },
          json: async () => ({ success: true })
        };
      }
    });
    
    const result = await client.get('/api/flaky');
    
    expect(result).toEqual({ success: true });
    expect(callCount).toBe(3); // 2 échecs + 1 succès
  });
  
  test('Retry échoue après maxRetries', async () => {
    const client = new ApiClient({
      maxRetries: 3,
      retryDelay: 10,
      logger: mockLogger
    });
    
    global.fetch = jest.fn().mockResolvedValue({
      ok: false,
      status: 500,
      statusText: 'Internal Server Error',
      headers: { get: () => 'application/json' }
    });
    
    await expect(client.get('/api/always-fail')).rejects.toThrow(ApiError);
    expect(global.fetch).toHaveBeenCalledTimes(3); // maxRetries
  });
  
  test('Pas de retry sur erreur 404 (non-retryable)', async () => {
    const client = new ApiClient({
      maxRetries: 3,
      retryDelay: 10,
      logger: mockLogger
    });
    
    global.fetch = jest.fn().mockResolvedValue({
      ok: false,
      status: 404,
      statusText: 'Not Found',
      headers: { get: () => 'application/json' }
    });
    
    await expect(client.get('/api/not-found')).rejects.toThrow(ApiError);
    expect(global.fetch).toHaveBeenCalledTimes(1); // Pas de retry
  });
  
  test('Retry sur erreur réseau', async () => {
    const client = new ApiClient({
      maxRetries: 2,
      retryDelay: 10,
      logger: mockLogger
    });
    
    let callCount = 0;
    global.fetch = jest.fn().mockImplementation(async () => {
      callCount++;
      
      if (callCount === 1) {
        throw new Error('Network error');
      } else {
        return {
          ok: true,
          status: 200,
          headers: { get: () => 'application/json' },
          json: async () => ({ success: true })
        };
      }
    });
    
    const result = await client.get('/api/network-issue');
    
    expect(result).toEqual({ success: true });
    expect(callCount).toBe(2);
  });
});

describe('ApiClient - Timeout', () => {
  
  test('Timeout après délai configuré', async () => {
    const client = new ApiClient({
      timeout: 100, // 100ms
      maxRetries: 1,
      logger: mockLogger
    });
    
    // Mock fetch qui prend trop de temps
    global.fetch = jest.fn().mockImplementation(() => {
      return new Promise((resolve) => {
        setTimeout(() => {
          resolve({
            ok: true,
            status: 200,
            headers: { get: () => 'application/json' },
            json: async () => ({ success: true })
          });
        }, 200); // 200ms > 100ms timeout
      });
    });
    
    await expect(client.get('/api/slow')).rejects.toThrow(ApiError);
    await expect(client.get('/api/slow')).rejects.toThrow(/Timeout/);
  });
});

describe('ApiClient - Error Handling', () => {
  
  test('JSON parsing error', async () => {
    const client = new ApiClient({ logger: mockLogger });
    
    global.fetch = jest.fn().mockResolvedValue({
      ok: true,
      status: 200,
      headers: { get: () => 'application/json' },
      json: async () => {
        throw new Error('Invalid JSON');
      }
    });
    
    await expect(client.get('/api/invalid-json')).rejects.toThrow(ApiError);
    await expect(client.get('/api/invalid-json')).rejects.toThrow(/JSON invalide/);
  });
  
  test('Non-JSON response (texte brut)', async () => {
    const client = new ApiClient({ logger: mockLogger });
    
    global.fetch = jest.fn().mockResolvedValue({
      ok: true,
      status: 200,
      headers: { get: () => 'text/plain' },
      text: async () => 'Plain text response'
    });
    
    const result = await client.get('/api/text');
    
    expect(result).toBe('Plain text response');
  });
});

describe('ApiClient - Configuration Options', () => {
  
  test('Options par défaut', () => {
    const client = new ApiClient();
    
    expect(client.maxRetries).toBe(3);
    expect(client.retryDelay).toBe(1000);
    expect(client.timeout).toBe(30000);
    expect(client.backoffStrategy).toBe('exponential');
    expect(client.backoffMultiplier).toBe(2);
    expect(client.enableJitter).toBe(true);
  });
  
  test('Options personnalisées', () => {
    const customLogger = { debug: jest.fn() };
    const client = new ApiClient({
      maxRetries: 5,
      retryDelay: 2000,
      timeout: 60000,
      backoffStrategy: 'linear',
      backoffMultiplier: 3,
      enableJitter: false,
      logger: customLogger
    });
    
    expect(client.maxRetries).toBe(5);
    expect(client.retryDelay).toBe(2000);
    expect(client.timeout).toBe(60000);
    expect(client.backoffStrategy).toBe('linear');
    expect(client.backoffMultiplier).toBe(3);
    expect(client.enableJitter).toBe(false);
    expect(client.logger).toBe(customLogger);
  });
});
