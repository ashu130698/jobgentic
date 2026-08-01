/** Generic API envelope + pagination types shared by the REST layer. */

export interface ApiEnvelope<T> {
  data: T;
  meta?: Record<string, unknown>;
  requestId?: string;
}

export interface Paginated<T> {
  items: T[];
  page: number;
  pageSize: number;
  totalItems: number;
  totalPages: number;
}

export interface PageParams {
  page: number;
  pageSize: number;
}

export type Nullable<T> = T | null;
