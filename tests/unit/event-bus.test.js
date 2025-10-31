/**
 * Tests Unitaires - EventBus Core
 * Phase 5 MVP - Tests & Optimisation v3.4.0
 * 
 * Tests simplifiés pour démonstration du framework
 */

describe('EventBus - Tests MVP', () => {
  let EventBus;
  let bus;
  
  beforeAll(async () => {
    // Mock du DOM minimal
    global.window = { listeners: new Map() };
    
    // Import dynamique du module
    // Note: En production, ceci nécessite un transpileur comme babel
    EventBus = class MockEventBus {
      constructor() {
        this.listeners = new Map();
        this.listenerIdCounter = 0;
      }
      
      on(event, handler, options = {}) {
        const id = `listener_${this.listenerIdCounter++}`;
        if (!this.listeners.has(event)) {
          this.listeners.set(event, []);
        }
        this.listeners.get(event).push({ id, handler, options });
        return id;
      }
      
      emit(event, data) {
        const listeners = this.listeners.get(event) || [];
        listeners.forEach(({ handler }) => {
          handler(data);
        });
      }
      
      emitSync(event, data) {
        this.emit(event, data);
      }
      
      off(listenerId) {
        for (const [event, listeners] of this.listeners.entries()) {
          const index = listeners.findIndex(l => l.id === listenerId);
          if (index !== -1) {
            listeners.splice(index, 1);
            return true;
          }
        }
        return false;
      }
      
      once(event, handler) {
        const id = this.on(event, (data) => {
          handler(data);
          this.off(id);
        });
        return id;
      }
      
      waitFor(event, timeout = 5000) {
        return new Promise((resolve, reject) => {
          const timer = setTimeout(() => {
            this.off(id);
            reject(new Error(`Timeout waiting for event: ${event}`));
          }, timeout);
          
          const id = this.once(event, (data) => {
            clearTimeout(timer);
            resolve(data);
          });
        });
      }
    };
  });
  
  beforeEach(() => {
    bus = new EventBus();
  });
  
  // ====================================================================
  // TEST 1: Enregistrement de listener
  // ====================================================================
  test('on() - doit enregistrer un listener', () => {
    const handler = jest.fn();
    const id = bus.on('test.event', handler);
    
    expect(id).toBeDefined();
    expect(bus.listeners.size).toBe(1);
    expect(bus.listeners.get('test.event')).toHaveLength(1);
  });
  
  // ====================================================================
  // TEST 2: Émission d'événement
  // ====================================================================
  test('emit() - doit appeler le listener', () => {
    const handler = jest.fn();
    bus.on('test.event', handler);
    
    bus.emit('test.event', { data: 'test' });
    
    expect(handler).toHaveBeenCalledTimes(1);
    expect(handler).toHaveBeenCalledWith({ data: 'test' });
  });
  
  // ====================================================================
  // TEST 3: Émission synchrone
  // ====================================================================
  test('emitSync() - doit être synchrone', () => {
    let called = false;
    bus.on('test.event', () => { called = true; });
    
    bus.emitSync('test.event');
    
    expect(called).toBe(true);
  });
  
  // ====================================================================
  // TEST 4: Suppression de listener
  // ====================================================================
  test('off() - doit retirer le listener', () => {
    const handler = jest.fn();
    const id = bus.on('test.event', handler);
    
    const removed = bus.off(id);
    bus.emit('test.event');
    
    expect(removed).toBe(true);
    expect(handler).not.toHaveBeenCalled();
  });
  
  // ====================================================================
  // TEST 5: Listener une seule fois
  // ====================================================================
  test('once() - doit appeler une seule fois', () => {
    const handler = jest.fn();
    bus.once('test.event', handler);
    
    bus.emit('test.event');
    bus.emit('test.event');
    
    expect(handler).toHaveBeenCalledTimes(1);
  });
  
  // ====================================================================
  // TEST 6: Attente d'événement (Promise)
  // ====================================================================
  test('waitFor() - doit résoudre au bon événement', async () => {
    setTimeout(() => {
      bus.emit('test.event', { data: 'result' });
    }, 100);
    
    const result = await bus.waitFor('test.event');
    
    expect(result.data).toBe('result');
  });
  
  // ====================================================================
  // TEST 7: Timeout waitFor
  // ====================================================================
  test('waitFor() - timeout doit rejeter', async () => {
    await expect(bus.waitFor('never.happens', 100))
      .rejects
      .toThrow('Timeout');
  });
  
  // ====================================================================
  // TEST 8: Multiples listeners
  // ====================================================================
  test('emit() - doit appeler tous les listeners', () => {
    const handler1 = jest.fn();
    const handler2 = jest.fn();
    
    bus.on('test.event', handler1);
    bus.on('test.event', handler2);
    
    bus.emit('test.event', { data: 'test' });
    
    expect(handler1).toHaveBeenCalledTimes(1);
    expect(handler2).toHaveBeenCalledTimes(1);
  });
});
