export interface Buyer {
  id?: number;
  name: string;
  gst_id: string;
  contact: string;
  address: string;
  email: string;
}

export interface InvoiceItem {
  id?: number;
  description: string;
  quantity: number;
  unit: string;
  unit_price: number;
  amount: number;
}

export interface InvoiceSummary {
  invoice_id: string;
  date: string;
  buyer_name: string;
  buyer_gst?: string;
  buyer_email?: string;
  total_amount: number;
}

export interface Invoice extends Buyer {
  invoice_id: string;
  buyer_name: string;
  buyer_gst?: string;
  date: string;
  items: InvoiceItem[];
  subtotal: number;
  tax_rate: number;
  tax_amount: number;
  total_amount: number;
}

export interface CompanyInfo {
  name: string;
  gst: string;
  address: string;
  phone: string;
}

export interface ReceiverEmail {
  id?: number;
  name: string;
  email: string;
}
