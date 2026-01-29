/**
 * CHECK_BALANCE Action
 * Query agent wallet balance
 */

import {
  Action,
  ActionResult,
  IAgentRuntime,
  Memory,
  HandlerCallback,
  State,
  logger,
} from '@elizaos/core';
import type { WalletBalance } from '../types';

export const checkBalanceAction: Action = {
  name: 'CHECK_BALANCE',
  
  similes: [
    'GET_BALANCE',
    'WALLET_BALANCE',
    'MY_BALANCE',
    'HOW_MUCH',
    'BALANCE',
    'FUNDS',
    'CHECK_WALLET',
    'USDC_BALANCE',
  ],
  
  description: 
    'Check the current USDC balance of the agent wallet. ' +
    'Shows available balance, pending transactions, and EUR equivalent.',

  validate: async (runtime: IAgentRuntime, message: Memory): Promise<boolean> => {
    const apiKey = runtime.getSetting('ASTERPAY_API_KEY');
    
    if (!apiKey) {
      logger.error('[AsterPay] ASTERPAY_API_KEY not configured');
      return false;
    }
    
    const text = message.content.text.toLowerCase();
    const hasBalanceIntent = 
      text.includes('balance') ||
      text.includes('how much') ||
      text.includes('wallet') ||
      text.includes('funds') ||
      text.includes('usdc');
    
    return hasBalanceIntent;
  },

  handler: async (
    runtime: IAgentRuntime,
    message: Memory,
    state: State | undefined,
    options: Record<string, unknown>,
    callback?: HandlerCallback
  ): Promise<ActionResult> => {
    const apiKey = runtime.getSetting('ASTERPAY_API_KEY');
    const environment = runtime.getSetting('ASTERPAY_ENVIRONMENT') || 'production';
    
    try {
      logger.info('[AsterPay] Checking wallet balance');

      const baseUrl = environment === 'sandbox' 
        ? 'https://sandbox.asterpay.io/api/v1'
        : 'https://api.asterpay.io/v1';

      const response = await fetch(`${baseUrl}/wallet/balance`, {
        method: 'GET',
        headers: {
          'Authorization': `Bearer ${apiKey}`,
          'X-Agent-Platform': 'elizaos',
          'X-Plugin-Version': '1.0.0',
        },
      });

      if (!response.ok) {
        const error = await response.json();
        throw new Error(error.message || 'Failed to fetch balance');
      }

      const balance: WalletBalance = await response.json();

      const pendingText = balance.pendingUsdc > 0 
        ? `\n**Pending:** ${balance.pendingUsdc.toFixed(2)} USDC`
        : '';

      if (callback) {
        await callback({
          text: `💰 **Wallet Balance**\n\n` +
                `**Available:** ${balance.usdc.toFixed(2)} USDC${pendingText}\n` +
                `**EUR Equivalent:** €${balance.eurEquivalent.toFixed(2)}\n\n` +
                `_Last updated: ${formatTime(balance.lastUpdated)}_`,
          actions: ['CHECK_BALANCE'],
          source: message.content.source,
        });
      }

      logger.info(`[AsterPay] Balance: ${balance.usdc} USDC`);

      return {
        success: true,
        text: `Balance: ${balance.usdc} USDC (€${balance.eurEquivalent})`,
        data: balance,
      };

    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      logger.error(`[AsterPay] Balance check failed: ${errorMessage}`);

      if (callback) {
        await callback({
          text: `❌ Could not check balance: ${errorMessage}`,
          actions: ['CHECK_BALANCE'],
        });
      }

      return {
        success: false,
        text: `Balance check failed: ${errorMessage}`,
      };
    }
  },

  examples: [
    [
      {
        name: '{{user}}',
        content: { text: 'What is my current balance?' },
      },
      {
        name: '{{agent}}',
        content: {
          text: '💰 **Wallet Balance**\n\n**Available:** 1,250.00 USDC\n**EUR Equivalent:** €1,156.25',
          actions: ['CHECK_BALANCE'],
        },
      },
    ],
    [
      {
        name: '{{user}}',
        content: { text: 'How much USDC do I have?' },
      },
      {
        name: '{{agent}}',
        content: {
          text: '💰 **Wallet Balance**\n\n**Available:** 500.00 USDC\n**Pending:** 50.00 USDC\n**EUR Equivalent:** €462.50',
          actions: ['CHECK_BALANCE'],
        },
      },
    ],
  ],
};

function formatTime(date: Date): string {
  return new Date(date).toLocaleString('en-US', {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });
}

export default checkBalanceAction;
