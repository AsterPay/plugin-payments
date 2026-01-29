/**
 * AsterPay Plugin Tests
 * Component tests for the ElizaOS plugin
 */

import { describe, it, expect, beforeEach, mock } from 'bun:test';
import { 
  asterPayPlugin, 
  makePaymentAction, 
  receivePaymentAction,
  checkBalanceAction,
  convertToEurAction,
  walletProvider,
} from '../index';

// Mock runtime
const createMockRuntime = (settings: Record<string, string | boolean | number> = {}) => ({
  getSetting: (key: string) => settings[key] ?? null,
  getMemory: mock(() => Promise.resolve([])),
  setMemory: mock(() => Promise.resolve()),
});

// Mock message
const createMockMessage = (text: string) => ({
  content: { text, source: 'test' },
  userId: 'test-user',
  roomId: 'test-room',
});

describe('AsterPay Plugin', () => {
  describe('Plugin Structure', () => {
    it('should have correct name', () => {
      expect(asterPayPlugin.name).toBe('@asterpay/plugin-payments');
    });

    it('should have description', () => {
      expect(asterPayPlugin.description).toBeDefined();
      expect(asterPayPlugin.description.length).toBeGreaterThan(0);
    });

    it('should export 4 actions', () => {
      expect(asterPayPlugin.actions).toHaveLength(4);
    });

    it('should export wallet provider', () => {
      expect(asterPayPlugin.providers).toHaveLength(1);
      expect(asterPayPlugin.providers![0].name).toBe('asterpay-wallet');
    });
  });

  describe('MAKE_PAYMENT Action', () => {
    it('should have correct name and similes', () => {
      expect(makePaymentAction.name).toBe('MAKE_PAYMENT');
      expect(makePaymentAction.similes).toContain('PAY');
      expect(makePaymentAction.similes).toContain('SEND_USDC');
      expect(makePaymentAction.similes).toContain('X402_PAY');
    });

    it('should fail validation without API key', async () => {
      const runtime = createMockRuntime({});
      const message = createMockMessage('pay 50 USDC to 0x123');
      
      const isValid = await makePaymentAction.validate!(runtime as any, message as any);
      expect(isValid).toBe(false);
    });

    it('should pass validation with API key and payment intent', async () => {
      const runtime = createMockRuntime({ ASTERPAY_API_KEY: 'test-key' });
      const message = createMockMessage('pay 50 USDC to 0x742d35Cc6634C0532925a3b844Bc9e7595f5e842');
      
      const isValid = await makePaymentAction.validate!(runtime as any, message as any);
      expect(isValid).toBe(true);
    });

    it('should have examples', () => {
      expect(makePaymentAction.examples).toBeDefined();
      expect(makePaymentAction.examples!.length).toBeGreaterThan(0);
    });
  });

  describe('RECEIVE_PAYMENT Action', () => {
    it('should have correct name', () => {
      expect(receivePaymentAction.name).toBe('RECEIVE_PAYMENT');
    });

    it('should recognize invoice intent', async () => {
      const runtime = createMockRuntime({ ASTERPAY_API_KEY: 'test-key' });
      const message = createMockMessage('create an invoice for 100 USDC');
      
      const isValid = await receivePaymentAction.validate!(runtime as any, message as any);
      expect(isValid).toBe(true);
    });

    it('should recognize charge intent', async () => {
      const runtime = createMockRuntime({ ASTERPAY_API_KEY: 'test-key' });
      const message = createMockMessage('charge 50 USDC for API access');
      
      const isValid = await receivePaymentAction.validate!(runtime as any, message as any);
      expect(isValid).toBe(true);
    });
  });

  describe('CHECK_BALANCE Action', () => {
    it('should have correct name', () => {
      expect(checkBalanceAction.name).toBe('CHECK_BALANCE');
    });

    it('should recognize balance queries', async () => {
      const runtime = createMockRuntime({ ASTERPAY_API_KEY: 'test-key' });
      
      const queries = [
        'what is my balance',
        'how much USDC do I have',
        'check wallet',
        'show me my funds',
      ];

      for (const query of queries) {
        const message = createMockMessage(query);
        const isValid = await checkBalanceAction.validate!(runtime as any, message as any);
        expect(isValid).toBe(true);
      }
    });
  });

  describe('CONVERT_TO_EUR Action', () => {
    it('should have correct name', () => {
      expect(convertToEurAction.name).toBe('CONVERT_TO_EUR');
    });

    it('should recognize EUR conversion intent', async () => {
      const runtime = createMockRuntime({ ASTERPAY_API_KEY: 'test-key' });
      
      const queries = [
        'convert 500 USDC to EUR',
        'cash out to my bank',
        'off-ramp 1000 USDC',
        'withdraw to EUR',
        'sepa transfer',
      ];

      for (const query of queries) {
        const message = createMockMessage(query);
        const isValid = await convertToEurAction.validate!(runtime as any, message as any);
        expect(isValid).toBe(true);
      }
    });

    it('should have SEPA-related similes', () => {
      expect(convertToEurAction.similes).toContain('SEPA_TRANSFER');
      expect(convertToEurAction.similes).toContain('OFFRAMP');
    });
  });

  describe('Wallet Provider', () => {
    it('should have correct name', () => {
      expect(walletProvider.name).toBe('asterpay-wallet');
    });

    it('should return error message without API key', async () => {
      const runtime = createMockRuntime({});
      const message = createMockMessage('test');
      
      const context = await walletProvider.get(runtime as any, message as any);
      expect(context).toContain('not configured');
    });
  });
});

describe('Plugin Integration', () => {
  it('should be loadable by ElizaOS', () => {
    // Verify plugin structure matches ElizaOS expectations
    expect(asterPayPlugin).toHaveProperty('name');
    expect(asterPayPlugin).toHaveProperty('description');
    expect(asterPayPlugin).toHaveProperty('actions');
    expect(asterPayPlugin).toHaveProperty('providers');
    
    // All actions should have required properties
    for (const action of asterPayPlugin.actions!) {
      expect(action).toHaveProperty('name');
      expect(action).toHaveProperty('description');
      expect(action).toHaveProperty('handler');
      expect(action).toHaveProperty('validate');
      expect(action).toHaveProperty('examples');
    }
  });
});
