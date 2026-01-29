/**
 * AsterPay Plugin Types
 * Type definitions for the AsterPay ElizaOS plugin
 */

export interface AsterPayConfig {
  apiKey: string;
  walletAddress?: string;
  eurIban?: string;
  autoConvert?: boolean;
  convertThreshold?: number;
  environment?: 'production' | 'sandbox';
}

export interface PaymentRequest {
  recipient: string;
  amount: number;
  currency: 'USDC' | 'EUR';
  memo?: string;
  x402Invoice?: string;
}

export interface PaymentResult {
  success: boolean;
  transactionHash?: string;
  amount: number;
  currency: string;
  recipient: string;
  fee: number;
  timestamp: Date;
  error?: string;
}

export interface WalletBalance {
  usdc: number;
  pendingUsdc: number;
  eurEquivalent: number;
  lastUpdated: Date;
}

export interface X402Invoice {
  id: string;
  amount: number;
  currency: string;
  recipient: string;
  expiry: Date;
  payload: string;
}

export interface ConversionResult {
  success: boolean;
  usdcAmount: number;
  eurAmount: number;
  rate: number;
  fee: number;
  iban: string;
  estimatedArrival: Date;
  transactionId: string;
  error?: string;
}

export interface AgentIdentity {
  erc8004TokenId?: string;
  name: string;
  reputation?: number;
  verifiedAt?: Date;
}

export type PaymentStatus = 
  | 'pending'
  | 'processing'
  | 'completed'
  | 'failed'
  | 'refunded';

export interface TransactionHistory {
  id: string;
  type: 'send' | 'receive' | 'convert';
  amount: number;
  currency: string;
  status: PaymentStatus;
  counterparty: string;
  timestamp: Date;
  txHash?: string;
}
