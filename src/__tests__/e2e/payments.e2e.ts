/**
 * AsterPay Plugin E2E Tests
 * End-to-end tests for ElizaOS integration
 */

import type { IAgentRuntime } from '@elizaos/core';

export const AsterPayTestSuite = {
  name: 'asterpay-payments',
  
  description: 'End-to-end tests for AsterPay payment plugin',
  
  tests: [
    {
      name: 'should find all payment actions in runtime',
      fn: async (runtime: IAgentRuntime) => {
        const expectedActions = [
          'MAKE_PAYMENT',
          'RECEIVE_PAYMENT',
          'CHECK_BALANCE',
          'CONVERT_TO_EUR',
        ];

        for (const actionName of expectedActions) {
          const action = runtime.actions.find(a => a.name === actionName);
          if (!action) {
            throw new Error(`Action ${actionName} not found in runtime`);
          }
        }
      },
    },
    
    {
      name: 'should find wallet provider in runtime',
      fn: async (runtime: IAgentRuntime) => {
        const provider = runtime.providers.find(p => p.name === 'asterpay-wallet');
        if (!provider) {
          throw new Error('Wallet provider not found in runtime');
        }
      },
    },
    
    {
      name: 'should validate API key configuration',
      fn: async (runtime: IAgentRuntime) => {
        const apiKey = runtime.getSetting('ASTERPAY_API_KEY');
        if (!apiKey) {
          console.warn('ASTERPAY_API_KEY not configured - skipping API tests');
          return;
        }
        
        // Verify API key format (starts with 'ap_')
        if (!apiKey.startsWith('ap_')) {
          throw new Error('Invalid API key format - should start with "ap_"');
        }
      },
    },
    
    {
      name: 'should handle payment action without API key gracefully',
      fn: async (runtime: IAgentRuntime) => {
        // Temporarily remove API key
        const originalKey = runtime.getSetting('ASTERPAY_API_KEY');
        
        const action = runtime.actions.find(a => a.name === 'MAKE_PAYMENT');
        if (!action) throw new Error('MAKE_PAYMENT action not found');
        
        const mockMessage = {
          content: { text: 'pay 50 USDC' },
          userId: 'test',
          roomId: 'test',
        };
        
        // Should return false (invalid) without API key
        const mockRuntimeNoKey = {
          ...runtime,
          getSetting: (key: string) => key === 'ASTERPAY_API_KEY' ? null : runtime.getSetting(key),
        };
        
        const isValid = await action.validate!(mockRuntimeNoKey as any, mockMessage as any);
        if (isValid) {
          throw new Error('Action should not validate without API key');
        }
      },
    },
    
    {
      name: 'should provide wallet context',
      fn: async (runtime: IAgentRuntime) => {
        const provider = runtime.providers.find(p => p.name === 'asterpay-wallet');
        if (!provider) throw new Error('Wallet provider not found');
        
        const mockMessage = {
          content: { text: 'test' },
          userId: 'test',
          roomId: 'test',
        };
        
        const context = await provider.get(runtime, mockMessage as any);
        
        // Should return a string context
        if (typeof context !== 'string') {
          throw new Error('Wallet provider should return string context');
        }
        
        // Without API key, should indicate not configured
        if (!runtime.getSetting('ASTERPAY_API_KEY')) {
          if (!context.includes('not configured')) {
            throw new Error('Should indicate wallet not configured');
          }
        }
      },
    },
  ],
};

export default AsterPayTestSuite;
