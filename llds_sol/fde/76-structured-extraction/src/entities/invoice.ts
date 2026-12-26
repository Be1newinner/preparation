export interface InvoiceLine {
  description: string;
  amountPaise: number;
}

export interface Invoice {
  invoiceNumber: string;
  /** YYYY-MM-DD */
  issuedOn: string;
  lines: InvoiceLine[];
  totalPaise: number;
}
