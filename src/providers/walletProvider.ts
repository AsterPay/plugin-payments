/**
 * Wallet Provider
 * Provides wallet context to ElizaOS agents
 */

import {
  Provider,
  IAgentRuntime,
  Memory,
  State,
  logger,
} from '@elizaos/core';
import type { WalletBalance, TransactionHistory } from '../types';

export const walletProvider: Provider = {
  name: 'asterpay-wallet',
  
  description: 
    'Provides AsterPay wallet information including balance, transaction history, ' +
    'and payment capabilities to the agent context.',

  get: async (
    runtime: IAgentRuntime,
    message: Memory,
    state?: State
  ): Promise<string> => {
    const apiKey = runtime.getSetting('ASTERPAY_API_KEY');
    
    if (!apiKey) {
      return 'AsterPay wallet not configured. Set ASTERPAY_API_KEY to enable payments.';
    }

    try {
      const environment = runtime.getSetting('ASTERPAY_ENVIRONMENT') || 'production';
      const baseUrl = environment === 'sandbox' 
        ? 'https://sandbox.asterpay.io/api/v1'
        : 'https://api.asterpay.io/v1';

      // Fetch wallet data
      const [balanceRes, historyRes] = await Promise.all([
        fetch(`${baseUrl}/wallet/balance`, {
          headers: {
            'Authorization': `Bearer ${apiKey}`,
            'X-Agent-Platform': 'elizaos',
          },
        }),
        fetch(`${baseUrl}/wallet/history?limit=5`, {
          headers: {
            'Authorization': `Bearer ${apiKey}`,
            'X-Agent-Platform': 'elizaos',
          },
        }),
      ]);

      const balance: WalletBalance = balanceRes.ok 
        ? await balanceRes.json()
        : { usdc: 0, pendingUsdc: 0, eurEquivalent: 0, lastUpdated: new Date() };

      const history: TransactionHistory[] = historyRes.ok
        ? (await historyRes.json()).transactions || []
        : [];

      // Build context string
      let context = `
## AsterPay Wallet Status

**Balance:** ${balance.usdc.toFixed(2)} USDC (€${balance.eurEquivalent.toFixed(2)} EUR equivalent)
${balance.pendingUsdc > 0 ? `**Pending:** ${balance.pendingUsdc.toFixed(2)} USDC` : ''}

**Capabilities:**
- Send x402 payments (MAKE_PAYMENT)
- Create payment invoices (RECEIVE_PAYMENT)
- Check balance (CHECK_BALANCE)
- Convert USDC to EUR via SEPA Instant (CONVERT_TO_EUR)

**Payment Protocol:** x402 (Coinbase standard)
**Off-ramp:** SEPA Instant (<30 min settlement)
**Compliance:** MiCA-compliant, GDPR-compliant
**Region:** Europe (EUR)
`;

      if (history.length > 0) {
        context += `\n**Recent Transactions:**\n`;
        for (const tx of history.slice(0, 3)) {
          const icon = tx.type === 'receive' ? '📥' : tx.type === 'send' ? '📤' : '🔄';
          context += `- ${icon} ${tx.type}: ${tx.amount} ${tx.currency} (${tx.status})\n`;
        }
      }

      // Check auto-convert settings
      const autoConvert = runtime.getSetting('ASTERPAY_AUTO_CONVERT');
      const threshold = runtime.getSetting('ASTERPAY_CONVERT_THRESHOLD') || 100;
      
      if (autoConvert && balance.usdc >= threshold) {
        context += `\n⚠️ **Auto-convert threshold reached.** Balance (${balance.usdc} USDC) exceeds threshold (${threshold} USDC).`;
      }

      return context;

    } catch (error) {
      logger.error(`[AsterPay] Wallet provider error: ${error}`);
      return 'AsterPay wallet connected but unable to fetch current status.';
    }
  },
};

export default walletProvider;
