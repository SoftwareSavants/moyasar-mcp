import { toApiError } from "./errors.js";
import type {
  Invoice,
  InvoiceListResponse,
  Payment,
  PaymentListResponse,
} from "./types.js";

export interface CreatePaymentParams {
  amount: number;
  currency: string;
  description?: string;
  callback_url: string;
  source: {
    type: "creditcard";
    name: string;
    number: string;
    month: string;
    year: string;
    cvc: string;
    manual?: boolean;
  };
}

export interface CreateInvoiceParams {
  amount: number;
  currency: string;
  description: string;
  success_url?: string;
  expired_at?: string;
}

export interface ListPaymentFilters {
  page?: number;
  status?: string;
  "created[gt]"?: string;
  "created[lt]"?: string;
}

export class MoyasarClient {
  constructor(
    private readonly apiKey: string,
    private readonly fetchFn: typeof fetch = fetch,
    private readonly baseUrl: string = "https://api.moyasar.com/v1",
  ) {}

  private async request<T>(
    method: "GET" | "POST" | "PUT",
    path: string,
    options: { query?: Record<string, string | number | undefined>; body?: unknown } = {},
  ): Promise<T> {
    const url = new URL(`${this.baseUrl}${path}`);
    for (const [key, value] of Object.entries(options.query ?? {})) {
      if (value !== undefined) url.searchParams.set(key, String(value));
    }
    const response = await this.fetchFn(url.toString(), {
      method,
      headers: {
        Authorization: `Basic ${Buffer.from(`${this.apiKey}:`).toString("base64")}`,
        "Content-Type": "application/json",
      },
      body: options.body === undefined ? undefined : JSON.stringify(options.body),
    });
    const body: unknown = await response.json().catch(() => undefined);
    if (!response.ok) throw toApiError(response.status, body);
    return body as T;
  }

  createPayment(params: CreatePaymentParams): Promise<Payment> {
    return this.request("POST", "/payments", { body: params });
  }

  fetchPayment(id: string): Promise<Payment> {
    return this.request("GET", `/payments/${id}`);
  }

  listPayments(filters: ListPaymentFilters = {}): Promise<PaymentListResponse> {
    return this.request("GET", "/payments", { query: { ...filters } });
  }

  refundPayment(id: string, amount?: number): Promise<Payment> {
    return this.request("POST", `/payments/${id}/refund`, {
      body: amount === undefined ? {} : { amount },
    });
  }

  capturePayment(id: string, amount?: number): Promise<Payment> {
    return this.request("POST", `/payments/${id}/capture`, {
      body: amount === undefined ? {} : { amount },
    });
  }

  voidPayment(id: string): Promise<Payment> {
    return this.request("POST", `/payments/${id}/void`, { body: {} });
  }

  createInvoice(params: CreateInvoiceParams): Promise<Invoice> {
    return this.request("POST", "/invoices", { body: params });
  }

  fetchInvoice(id: string): Promise<Invoice> {
    return this.request("GET", `/invoices/${id}`);
  }

  listInvoices(page?: number): Promise<InvoiceListResponse> {
    return this.request("GET", "/invoices", { query: { page } });
  }

  cancelInvoice(id: string): Promise<Invoice> {
    return this.request("PUT", `/invoices/${id}/cancel`, { body: {} });
  }
}
