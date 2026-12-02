export interface Package {
  package: string;
  videos: number;
  minCreators: number;
  maxCreators: number;
  price: number;
}

export interface Creator {
  name: string;
  active: boolean;
}

/** What the client sends when creating / editing a deal. Money is recomputed server-side. */
export interface DealInput {
  dealDate: string; // YYYY-MM-DD
  brandName: string;
  package: string;
  itemsReceived: number;
  commissionPct: number; // 18 means 18%
  /** Optional price for this deal. When omitted, the package's list price is used. */
  packagePrice?: number;
  /** Optional video count for this deal. When omitted, the package's video count is used. */
  videos?: number;
  notes?: string;
  creators: CreatorInput[];
}

export interface CreatorInput {
  name: string;
  price: number;
  delivery: number;
}

export interface DealCreator {
  dealId: string;
  dealDate: string;
  brandName: string;
  creatorName: string;
  creatorPrice: number;
  deliveryCost: number;
}

export interface Deal {
  dealId: string;
  createdAt: string;
  dealDate: string;
  brandName: string;
  package: string;
  videos: number;
  packagePrice: number;
  itemsReceived: number;
  creatorsCount: number;
  creatorsCost: number;
  deliveryCost: number;
  profit: number;
  commissionPct: number;
  commissionAmount: number;
  netProfit: number;
  flexShare: number;
  dalyShare: number;
  notes: string;
  creators: DealCreator[];
}

export interface Totals {
  revenue: number;
  creatorsCost: number;
  deliveryCost: number;
  profit: number;
  commissionAmount: number;
  netProfit: number;
  flexShare: number;
  dalyShare: number;
}
