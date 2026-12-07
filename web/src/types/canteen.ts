export type MenuCategory = 'makanan' | 'minuman' | 'snack';

export type OrderStatus = 'pending' | 'processing' | 'completed' | 'cancelled';

export interface Stall {
  id: number;
  name: string;
  location: string;
  is_open: boolean;
  created_at: string;
  updated_at: string;
}

export interface Menu {
  id: number;
  stall_id: number;
  name: string;
  category: MenuCategory;
  price: number;
  stock: number;
  is_available: boolean;
  version: number;
  created_at: string;
  updated_at: string;
}

export interface PaginationMeta {
  total_items: number;
  item_count: number;
  items_per_page: number;
  total_pages: number;
  current_page: number;
}

export interface PaginatedMenus {
  data: Menu[];
  meta: PaginationMeta;
}

export interface OrderItem {
  id: number;
  order_id: number;
  menu_id: number;
  quantity: number;
  price: number;
  subtotal: number;
  notes: string | null;
  menu?: Menu;
}

export interface Order {
  id: number;
  customer_name: string;
  table_number: string;
  order_status: OrderStatus;
  total_price: number;
  created_at: string;
  items: OrderItem[];
}

export interface ProblemDetails {
  type: string;
  title: string;
  status: number;
  detail: string;
  instance: string;
}

export interface HttpTraceEntry {
  id: string;
  timestamp: string;
  method: string;
  url: string;
  status: number;
  durationMs: number;
  requestHeaders: Record<string, string>;
  requestBody?: unknown;
  responseHeaders: Record<string, string>;
  responseBody?: unknown;
}
