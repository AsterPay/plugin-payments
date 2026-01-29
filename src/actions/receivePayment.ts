/**
 * RECEIVE_PAYMENT Action
 * Generate x402 invoices for receiving payments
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
import type { X402Invoice } from '../types';

export const receivePaymentAction: Action = {
  name: 'RECEIVE_PAYMENT',
  
  similes: [
    'CREATE_INVOICE',
    'GENERATE_INVOICE',
    'REQUEST_PAYMENT',
    'GET_PAID',
    'INVOICE',
    'CHARGE',
    'BILL',
    'X402_INVOICE',
  ],
  
  description: 
    'Generate x402 payment invoices to receive USDC payments from other agents or users. ' +
    'Invoices are compatible with the x402 protocol standard.',

  validate: async (runtime: IAgentRuntime, message: Memory): Promise<boolean> => {
    const apiKey = runtime.getSetting('ASTERPAY_API_KEY');
    const walletAddress = runtime.getSetting('ASTERPAY_WALLET_ADDRESS');
    
    if (!apiKey) {
      logger.error('[AsterPay] ASTERPAY_API_KEY not configured');
      return false;
    }
    
    if (!walletAddress) {
      logger.warn('[AsterPay] ASTERPAY_WALLET_ADDRESS not configured - using default');
    }
    
    const text = message.content.text.toLowerCase();
    const hasReceiveIntent = 
      text.includes('invoice') ||
      text.includes('charge') ||
      text.includes('bill') ||
      text.includes('receive') ||
      text.includes('request payment');
    
    return hasReceiveIntent;
  },

  handler: async (
    runtime: IAgentRuntime,
    message: Memory,
    state: State | undefined,
    options: Record<string, unknown>,
    callback?: HandlerCallback
  ): Promise<ActionResult> => {
    const apiKey = runtime.getSetting('ASTERPAY_API_KEY');
    const walletAddress = runtime.getSetting('ASTERPAY_WALLET_ADDRESS');
    const environment = runtime.getSetting('ASTERPAY_ENVIRONMENT') || 'production';
    
    try {
      // Parse invoice details from message
      const invoiceDetails = parseInvoiceFromMessage(message.content.text);
      
      if (!invoiceDetails.amount) {
        if (callback) {
          await callback({
            text: "I need to know the amount for the invoice. Example: 'Create invoice for 25 USDC'",
            actions: ['RECEIVE_PAYMENT'],
          });
        }
        return {
          success: false,
          text: 'Missing invoice amount',
        };
      }

      logger.info(`[AsterPay] Creating invoice: ${invoiceDetails.amount} USDC`);

      const baseUrl = environment === 'sandbox' 
        ? 'https://sandbox.asterpay.io/api/v1'
        : 'https://api.asterpay.io/v1';

      const response = await fetch(`${baseUrl}/invoices/create`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${apiKey}`,
          'X-Agent-Platform': 'elizaos',
          'X-Plugin-Version': '1.0.0',
        },
        body: JSON.stringify({
          amount: invoiceDetails.amount,
          currency: 'USDC',
          recipient: walletAddress,
          memo: invoiceDetails.memo || 'ElizaOS Agent Invoice',
          expiryMinutes: 60, // 1 hour expiry
        }),
      });

      if (!response.ok) {
        const error = await response.json();
        throw new Error(error.message || 'Invoice creation failed');
      }

      const invoice: X402Invoice = await response.json();

      if (callback) {
        await callback({
          text: `📄 **x402 Invoice Created**\n\n` +
                `**Amount:** ${invoice.amount} USDC\n` +
                `**Invoice ID:** ${invoice.id}\n` +
                `**Expires:** ${formatExpiry(invoice.expiry)}\n\n` +
                `**Payment Link:**\n\`\`\`\n${invoice.payload}\n\`\`\`\n\n` +
                `Share this invoice with the payer. Payment will be instant upon completion.`,
          actions: ['RECEIVE_PAYMENT'],
          source: message.content.source,
        });
      }

      logger.info(`[AsterPay] Invoice created: ${invoice.id}`);

      return {
        success: true,
        text: `Invoice created for ${invoice.amount} USDC`,
        data: invoice,
      };

    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      logger.error(`[AsterPay] Invoice creation failed: ${errorMessage}`);

      if (callback) {
        await callback({
          text: `❌ Could not create invoice: ${errorMessage}`,
          actions: ['RECEIVE_PAYMENT'],
        });
      }

      return {
        success: false,
        text: `Invoice creation failed: ${errorMessage}`,
      };
    }
  },

  examples: [
    [
      {
        name: '{{user}}',
        content: { text: 'Create an invoice for 50 USDC for the data analysis' },
      },
      {
        name: '{{agent}}',
        content: {
          text: '📄 **x402 Invoice Created**\n\n**Amount:** 50 USDC\n**Invoice ID:** inv_abc123\n**Expires:** 1 hour',
          actions: ['RECEIVE_PAYMENT'],
        },
      },
    ],
    [
      {
        name: '{{user}}',
        content: { text: 'Bill 100 USDC for API access this month' },
      },
      {
        name: '{{agent}}',
        content: {
          text: '📄 **x402 Invoice Created**\n\n**Amount:** 100 USDC\n**Invoice ID:** inv_def456',
          actions: ['RECEIVE_PAYMENT'],
        },
      },
    ],
  ],
};

function parseInvoiceFromMessage(text: string): { amount: number | null; memo?: string } {
  const amountMatch = text.match(/(\d+(?:\.\d+)?)\s*(usdc|usd|\$)?/i);
  
  // Extract memo from "for X" pattern
  const memoMatch = text.match(/for\s+(?:the\s+)?(.+?)(?:\.|$)/i);
  
  return {
    amount: amountMatch ? parseFloat(amountMatch[1]) : null,
    memo: memoMatch ? memoMatch[1].trim() : undefined,
  };
}

function formatExpiry(expiry: Date): string {
  const date = new Date(expiry);
  const now = new Date();
  const diffMs = date.getTime() - now.getTime();
  const diffMins = Math.round(diffMs / 60000);
  
  if (diffMins < 60) {
    return `${diffMins} minutes`;
  }
  return `${Math.round(diffMins / 60)} hour(s)`;
}

export default receivePaymentAction;
