/**
 * MAKE_PAYMENT Action
 * Enables ElizaOS agents to send x402 payments via AsterPay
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
import type { PaymentRequest, PaymentResult } from '../types';

export const makePaymentAction: Action = {
  name: 'MAKE_PAYMENT',
  
  similes: [
    'PAY',
    'SEND_PAYMENT',
    'SEND_USDC',
    'TRANSFER',
    'PAY_INVOICE',
    'SEND_MONEY',
    'MAKE_TRANSFER',
    'X402_PAY',
    'PAY_X402',
  ],
  
  description: 
    'Send x402 payments to other agents or services using USDC via AsterPay. ' +
    'Supports instant settlement and automatic EUR conversion.',

  validate: async (runtime: IAgentRuntime, message: Memory): Promise<boolean> => {
    const apiKey = runtime.getSetting('ASTERPAY_API_KEY');
    
    if (!apiKey) {
      logger.error('[AsterPay] ASTERPAY_API_KEY not configured');
      return false;
    }
    
    // Check if message contains payment intent
    const text = message.content.text.toLowerCase();
    const hasPaymentIntent = 
      text.includes('pay') ||
      text.includes('send') ||
      text.includes('transfer') ||
      text.includes('usdc') ||
      text.includes('x402');
    
    return hasPaymentIntent;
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
      // Parse payment details from message
      const paymentDetails = parsePaymentFromMessage(message.content.text);
      
      if (!paymentDetails) {
        if (callback) {
          await callback({
            text: "I need more details to make a payment. Please specify the amount and recipient. Example: 'Pay 10 USDC to 0x123...'",
            actions: ['MAKE_PAYMENT'],
          });
        }
        return {
          success: false,
          text: 'Missing payment details',
        };
      }

      logger.info(`[AsterPay] Initiating payment: ${paymentDetails.amount} ${paymentDetails.currency} to ${paymentDetails.recipient}`);

      // Call AsterPay API
      const baseUrl = environment === 'sandbox' 
        ? 'https://sandbox.asterpay.io/api/v1'
        : 'https://api.asterpay.io/v1';

      const response = await fetch(`${baseUrl}/payments/send`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${apiKey}`,
          'X-Agent-Platform': 'elizaos',
          'X-Plugin-Version': '1.0.0',
        },
        body: JSON.stringify({
          recipient: paymentDetails.recipient,
          amount: paymentDetails.amount,
          currency: paymentDetails.currency,
          memo: paymentDetails.memo || `ElizaOS Agent Payment`,
          x402Invoice: paymentDetails.x402Invoice,
        }),
      });

      if (!response.ok) {
        const error = await response.json();
        throw new Error(error.message || 'Payment failed');
      }

      const result: PaymentResult = await response.json();

      if (callback) {
        await callback({
          text: `✅ Payment sent successfully!\n\n` +
                `**Amount:** ${result.amount} ${result.currency}\n` +
                `**Recipient:** ${truncateAddress(result.recipient)}\n` +
                `**Fee:** ${result.fee} USDC\n` +
                `**Transaction:** ${result.transactionHash}`,
          actions: ['MAKE_PAYMENT'],
          source: message.content.source,
        });
      }

      logger.info(`[AsterPay] Payment successful: ${result.transactionHash}`);

      return {
        success: true,
        text: `Payment of ${result.amount} ${result.currency} sent successfully`,
        data: result,
      };

    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      logger.error(`[AsterPay] Payment failed: ${errorMessage}`);

      if (callback) {
        await callback({
          text: `❌ Payment failed: ${errorMessage}`,
          actions: ['MAKE_PAYMENT'],
        });
      }

      return {
        success: false,
        text: `Payment failed: ${errorMessage}`,
      };
    }
  },

  examples: [
    [
      {
        name: '{{user}}',
        content: { text: 'Pay 50 USDC to 0x742d35Cc6634C0532925a3b844Bc9e7595f5e842' },
      },
      {
        name: '{{agent}}',
        content: {
          text: '✅ Payment sent successfully!\n\n**Amount:** 50 USDC\n**Recipient:** 0x742d...e842\n**Fee:** 0.25 USDC',
          actions: ['MAKE_PAYMENT'],
        },
      },
    ],
    [
      {
        name: '{{user}}',
        content: { text: 'Send 100 USDC to agent alice.eth for the API access' },
      },
      {
        name: '{{agent}}',
        content: {
          text: '✅ Payment sent successfully!\n\n**Amount:** 100 USDC\n**Recipient:** alice.eth\n**Fee:** 0.50 USDC',
          actions: ['MAKE_PAYMENT'],
        },
      },
    ],
    [
      {
        name: '{{user}}',
        content: { text: 'Pay this x402 invoice: x402://pay/abc123...' },
      },
      {
        name: '{{agent}}',
        content: {
          text: '✅ x402 invoice paid!\n\n**Amount:** 25 USDC\n**Service:** API Gateway\n**Fee:** 0.125 USDC',
          actions: ['MAKE_PAYMENT'],
        },
      },
    ],
  ],
};

// Helper functions
function parsePaymentFromMessage(text: string): PaymentRequest | null {
  // Pattern: "pay/send X USDC to ADDRESS"
  const amountMatch = text.match(/(\d+(?:\.\d+)?)\s*(usdc|usd|\$)/i);
  const addressMatch = text.match(/(0x[a-fA-F0-9]{40}|[a-zA-Z0-9-]+\.eth)/i);
  const x402Match = text.match(/x402:\/\/[^\s]+/i);

  if (x402Match) {
    return {
      recipient: '',
      amount: 0,
      currency: 'USDC',
      x402Invoice: x402Match[0],
    };
  }

  if (amountMatch && addressMatch) {
    return {
      recipient: addressMatch[1],
      amount: parseFloat(amountMatch[1]),
      currency: 'USDC',
    };
  }

  return null;
}

function truncateAddress(address: string): string {
  if (address.length <= 12) return address;
  return `${address.slice(0, 6)}...${address.slice(-4)}`;
}

export default makePaymentAction;
