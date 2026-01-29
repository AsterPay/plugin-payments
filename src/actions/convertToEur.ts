/**
 * CONVERT_TO_EUR Action
 * Convert USDC to EUR via SEPA Instant - AsterPay's killer feature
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
import type { ConversionResult } from '../types';

export const convertToEurAction: Action = {
  name: 'CONVERT_TO_EUR',
  
  similes: [
    'OFFRAMP',
    'OFF_RAMP',
    'USDC_TO_EUR',
    'CASH_OUT',
    'WITHDRAW_EUR',
    'SEPA_TRANSFER',
    'CONVERT_EUR',
    'EUR_WITHDRAWAL',
    'BANK_TRANSFER',
  ],
  
  description: 
    'Convert USDC to EUR and receive via SEPA Instant bank transfer. ' +
    'Settlement in under 30 minutes. MiCA-compliant European off-ramp.',

  validate: async (runtime: IAgentRuntime, message: Memory): Promise<boolean> => {
    const apiKey = runtime.getSetting('ASTERPAY_API_KEY');
    const eurIban = runtime.getSetting('ASTERPAY_EUR_IBAN');
    
    if (!apiKey) {
      logger.error('[AsterPay] ASTERPAY_API_KEY not configured');
      return false;
    }
    
    if (!eurIban) {
      logger.warn('[AsterPay] ASTERPAY_EUR_IBAN not configured - will prompt for IBAN');
    }
    
    const text = message.content.text.toLowerCase();
    const hasConvertIntent = 
      text.includes('convert') ||
      text.includes('eur') ||
      text.includes('euro') ||
      text.includes('offramp') ||
      text.includes('off-ramp') ||
      text.includes('cash out') ||
      text.includes('withdraw') ||
      text.includes('bank') ||
      text.includes('sepa');
    
    return hasConvertIntent;
  },

  handler: async (
    runtime: IAgentRuntime,
    message: Memory,
    state: State | undefined,
    options: Record<string, unknown>,
    callback?: HandlerCallback
  ): Promise<ActionResult> => {
    const apiKey = runtime.getSetting('ASTERPAY_API_KEY');
    const eurIban = runtime.getSetting('ASTERPAY_EUR_IBAN');
    const environment = runtime.getSetting('ASTERPAY_ENVIRONMENT') || 'production';
    
    try {
      // Parse conversion details
      const conversionDetails = parseConversionFromMessage(message.content.text);
      
      if (!conversionDetails.amount) {
        if (callback) {
          await callback({
            text: "How much USDC would you like to convert to EUR? Example: 'Convert 500 USDC to EUR'",
            actions: ['CONVERT_TO_EUR'],
          });
        }
        return {
          success: false,
          text: 'Missing conversion amount',
        };
      }

      // Check for IBAN
      const targetIban = conversionDetails.iban || eurIban;
      if (!targetIban) {
        if (callback) {
          await callback({
            text: "I need an IBAN to send the EUR to. Please provide your IBAN or configure ASTERPAY_EUR_IBAN.",
            actions: ['CONVERT_TO_EUR'],
          });
        }
        return {
          success: false,
          text: 'Missing IBAN for EUR transfer',
        };
      }

      logger.info(`[AsterPay] Converting ${conversionDetails.amount} USDC to EUR -> ${maskIban(targetIban)}`);

      const baseUrl = environment === 'sandbox' 
        ? 'https://sandbox.asterpay.io/api/v1'
        : 'https://api.asterpay.io/v1';

      // Get quote first
      const quoteResponse = await fetch(`${baseUrl}/convert/quote`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${apiKey}`,
          'X-Agent-Platform': 'elizaos',
        },
        body: JSON.stringify({
          amount: conversionDetails.amount,
          fromCurrency: 'USDC',
          toCurrency: 'EUR',
        }),
      });

      if (!quoteResponse.ok) {
        throw new Error('Failed to get conversion quote');
      }

      const quote = await quoteResponse.json();

      // Execute conversion
      const response = await fetch(`${baseUrl}/convert/execute`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${apiKey}`,
          'X-Agent-Platform': 'elizaos',
          'X-Plugin-Version': '1.0.0',
        },
        body: JSON.stringify({
          quoteId: quote.id,
          amount: conversionDetails.amount,
          targetIban: targetIban,
          reference: 'ElizaOS Agent Conversion',
        }),
      });

      if (!response.ok) {
        const error = await response.json();
        throw new Error(error.message || 'Conversion failed');
      }

      const result: ConversionResult = await response.json();

      if (callback) {
        await callback({
          text: `🇪🇺 **EUR Conversion Initiated**\n\n` +
                `**Converted:** ${result.usdcAmount.toFixed(2)} USDC\n` +
                `**You'll Receive:** €${result.eurAmount.toFixed(2)}\n` +
                `**Rate:** 1 USDC = €${result.rate.toFixed(4)}\n` +
                `**Fee:** ${result.fee.toFixed(2)} USDC (0.5%)\n` +
                `**Destination:** ${maskIban(result.iban)}\n\n` +
                `⚡ **SEPA Instant** - Arriving by ${formatArrival(result.estimatedArrival)}\n\n` +
                `_Transaction ID: ${result.transactionId}_`,
          actions: ['CONVERT_TO_EUR'],
          source: message.content.source,
        });
      }

      logger.info(`[AsterPay] Conversion successful: ${result.transactionId}`);

      return {
        success: true,
        text: `Converted ${result.usdcAmount} USDC to €${result.eurAmount}`,
        data: result,
      };

    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      logger.error(`[AsterPay] Conversion failed: ${errorMessage}`);

      if (callback) {
        await callback({
          text: `❌ Conversion failed: ${errorMessage}`,
          actions: ['CONVERT_TO_EUR'],
        });
      }

      return {
        success: false,
        text: `Conversion failed: ${errorMessage}`,
      };
    }
  },

  examples: [
    [
      {
        name: '{{user}}',
        content: { text: 'Convert 1000 USDC to EUR' },
      },
      {
        name: '{{agent}}',
        content: {
          text: '🇪🇺 **EUR Conversion Initiated**\n\n**Converted:** 1,000.00 USDC\n**You\'ll Receive:** €925.00\n**Rate:** 1 USDC = €0.9250\n**Fee:** 5.00 USDC\n\n⚡ **SEPA Instant** - Arriving in ~15 minutes',
          actions: ['CONVERT_TO_EUR'],
        },
      },
    ],
    [
      {
        name: '{{user}}',
        content: { text: 'Cash out 500 USDC to my bank account' },
      },
      {
        name: '{{agent}}',
        content: {
          text: '🇪🇺 **EUR Conversion Initiated**\n\n**Converted:** 500.00 USDC\n**You\'ll Receive:** €462.50\n\n⚡ SEPA Instant transfer initiated',
          actions: ['CONVERT_TO_EUR'],
        },
      },
    ],
    [
      {
        name: '{{user}}',
        content: { text: 'Off-ramp my earnings to EUR' },
      },
      {
        name: '{{agent}}',
        content: {
          text: 'How much USDC would you like to convert to EUR?',
          actions: ['CONVERT_TO_EUR'],
        },
      },
    ],
  ],
};

function parseConversionFromMessage(text: string): { amount: number | null; iban?: string } {
  const amountMatch = text.match(/(\d+(?:\.\d+)?)\s*(usdc)?/i);
  const ibanMatch = text.match(/([A-Z]{2}\d{2}[A-Z0-9]{4,30})/i);
  
  return {
    amount: amountMatch ? parseFloat(amountMatch[1]) : null,
    iban: ibanMatch ? ibanMatch[1].toUpperCase() : undefined,
  };
}

function maskIban(iban: string): string {
  if (iban.length <= 8) return iban;
  return `${iban.slice(0, 4)}****${iban.slice(-4)}`;
}

function formatArrival(arrival: Date): string {
  const date = new Date(arrival);
  return date.toLocaleString('en-EU', {
    hour: '2-digit',
    minute: '2-digit',
    timeZoneName: 'short',
  });
}

export default convertToEurAction;
