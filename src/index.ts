/**
 * @asterpay/plugin-payments
 * 
 * AsterPay payment infrastructure plugin for ElizaOS
 * 
 * Features:
 * - x402 payments (send & receive)
 * - EUR off-ramp via SEPA Instant
 * - ERC-8004 agent identity
 * - MiCA-compliant European infrastructure
 * 
 * @author AsterPay <dev@asterpay.io>
 * @license MIT
 * @see https://asterpay.io/elizaos
 */

import { Plugin } from '@elizaos/core';

// Actions
import { makePaymentAction } from './actions/makePayment';
import { receivePaymentAction } from './actions/receivePayment';
import { checkBalanceAction } from './actions/checkBalance';
import { convertToEurAction } from './actions/convertToEur';

// Providers
import { walletProvider } from './providers/walletProvider';

// Types
export * from './types';

/**
 * AsterPay Plugin for ElizaOS
 * 
 * Enables AI agents to:
 * - Send x402 payments to other agents/services
 * - Receive payments via x402 invoices
 * - Check wallet balance
 * - Convert USDC to EUR (SEPA Instant)
 * 
 * Configuration (via runtime.getSetting):
 * - ASTERPAY_API_KEY (required)
 * - ASTERPAY_WALLET_ADDRESS (optional)
 * - ASTERPAY_EUR_IBAN (optional, for off-ramp)
 * - ASTERPAY_AUTO_CONVERT (optional, boolean)
 * - ASTERPAY_CONVERT_THRESHOLD (optional, number)
 * 
 * @example
 * ```json
 * {
 *   "name": "MyAgent",
 *   "plugins": ["@asterpay/plugin-payments"],
 *   "settings": {
 *     "secrets": {
 *       "ASTERPAY_API_KEY": "your-api-key"
 *     }
 *   }
 * }
 * ```
 */
export const asterPayPlugin: Plugin = {
  name: '@asterpay/plugin-payments',
  
  description: 
    'AsterPay x402 payment infrastructure for ElizaOS agents. ' +
    'Send/receive payments, EUR off-ramp via SEPA Instant, MiCA-compliant.',
  
  actions: [
    makePaymentAction,
    receivePaymentAction,
    checkBalanceAction,
    convertToEurAction,
  ],
  
  providers: [
    walletProvider,
  ],
  
  services: [],
  
  evaluators: [],
};

// Default export for ElizaOS plugin loader
export default asterPayPlugin;

// Named exports for direct imports
export {
  makePaymentAction,
  receivePaymentAction,
  checkBalanceAction,
  convertToEurAction,
  walletProvider,
};
