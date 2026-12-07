import type {
  HttpTraceEntry,
  Menu,
  MenuCategory,
  Order,
  OrderStatus,
  PaginatedMenus,
  ProblemDetails,
  Stall,
} from '../types/canteen';

const API_BASE = (import.meta.env.VITE_API_BASE_URL ?? '').replace(/\/$/, '');

export class ApiProblemError extends Error {
  readonly problem: ProblemDetails;
  readonly trace: HttpTraceEntry;

  constructor(problem: ProblemDetails, trace: HttpTraceEntry) {
    super(problem.detail);
    this.name = 'ApiProblemError';
    this.problem = problem;
    this.trace = trace;
  }
}

type TraceListener = (entry: HttpTraceEntry) => void;
const traceListeners = new Set<TraceListener>();
const traceHistory: HttpTraceEntry[] = [];

export function subscribeHttpTraces(listener: TraceListener): () => void {
  traceListeners.add(listener);
  return () => {
    traceListeners.delete(listener);
  };
}

export function getHttpTraceHistory(): HttpTraceEntry[] {
  return [...traceHistory];
}

export function clearHttpTraceHistory(): void {
  traceHistory.length = 0;
}

function recordTrace(entry: HttpTraceEntry): void {
  traceHistory.unshift(entry);
  if (traceHistory.length > 40) {
    traceHistory.pop();
  }
  traceListeners.forEach((listener) => listener(entry));
}

export interface ApiResult<T> {
  payload: T;
  status: number;
  etag: string | null;
  cacheControl: string | null;
  trace: HttpTraceEntry;
}

interface RequestOptions {
  method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
  body?: unknown;
  ifMatch?: string;
  ifNoneMatch?: string;
}

export async function apiRequest<T>(
  path: string,
  options: RequestOptions = {},
): Promise<ApiResult<T>> {
  const method = options.method ?? 'GET';
  const url = `${API_BASE}${path}`;
  const requestHeaders: Record<string, string> = {
    Accept: 'application/json',
  };

  if (options.body !== undefined) {
    requestHeaders['Content-Type'] = 'application/json';
  }
  if (options.ifMatch) {
    requestHeaders['If-Match'] = options.ifMatch;
  }
  if (options.ifNoneMatch) {
    requestHeaders['If-None-Match'] = options.ifNoneMatch;
  }

  const startedAt = performance.now();
  const response = await fetch(url, {
    method,
    headers: requestHeaders,
    body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
  });
  const durationMs = Math.round(performance.now() - startedAt);

  const responseHeaders: Record<string, string> = {};
  const etag = response.headers.get('etag');
  const cacheControl = response.headers.get('cache-control');
  const contentType = response.headers.get('content-type');
  const location = response.headers.get('location');
  if (contentType) responseHeaders['Content-Type'] = contentType;
  if (etag) responseHeaders['ETag'] = etag;
  if (cacheControl) responseHeaders['Cache-Control'] = cacheControl;
  if (location) responseHeaders['Location'] = location;

  let parsedBody: unknown = undefined;
  if (response.status !== 204 && response.status !== 304) {
    const rawText = await response.text();
    if (rawText) {
      try {
        parsedBody = JSON.parse(rawText);
      } catch {
        parsedBody = rawText;
      }
    }
  }

  const trace: HttpTraceEntry = {
    id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    timestamp: new Date().toLocaleTimeString('id-ID', { hour12: false }),
    method,
    url: path,
    status: response.status,
    durationMs,
    requestHeaders,
    requestBody: options.body,
    responseHeaders,
    responseBody: parsedBody,
  };
  recordTrace(trace);

  if (!response.ok && response.status !== 304) {
    const problem: ProblemDetails =
      parsedBody &&
      typeof parsedBody === 'object' &&
      'title' in parsedBody &&
      'detail' in parsedBody
        ? (parsedBody as ProblemDetails)
        : {
            type: 'https://smartcanteen.ac.id/errors/unknown',
            title: response.statusText || 'Request Failed',
            status: response.status,
            detail: 'Permintaan ke server tidak dapat diproses.',
            instance: path,
          };
    throw new ApiProblemError(problem, trace);
  }

  return {
    payload: parsedBody as T,
    status: response.status,
    etag,
    cacheControl,
    trace,
  };
}

export interface MenuQueryParams {
  search?: string;
  category?: MenuCategory | '';
  stall_id?: number | '';
  min_price?: number | '';
  max_price?: number | '';
  sort?: string;
  page?: number;
  limit?: number;
}

export const canteenApi = {
  listStalls(isOpen?: boolean): Promise<ApiResult<Stall[]>> {
    const suffix = isOpen === undefined ? '' : `?is_open=${String(isOpen)}`;
    return apiRequest<Stall[]>(`/api/v1/stalls${suffix}`);
  },

  createStall(body: {
    name: string;
    location: string;
    is_open: boolean;
  }): Promise<ApiResult<Stall>> {
    return apiRequest<Stall>('/api/v1/stalls', { method: 'POST', body });
  },

  updateStall(
    stallId: number,
    body: { name: string; location: string; is_open: boolean },
  ): Promise<ApiResult<Stall>> {
    return apiRequest<Stall>(`/api/v1/stalls/${stallId}`, {
      method: 'PUT',
      body,
    });
  },

  deleteStall(stallId: number): Promise<ApiResult<void>> {
    return apiRequest<void>(`/api/v1/stalls/${stallId}`, { method: 'DELETE' });
  },

  listMenus(params: MenuQueryParams): Promise<ApiResult<PaginatedMenus>> {
    const searchParams = new URLSearchParams();
    if (params.search && params.search.trim()) {
      searchParams.set('search', params.search.trim());
    }
    if (params.category) {
      searchParams.set('category', params.category);
    }
    if (params.stall_id !== undefined && params.stall_id !== '') {
      searchParams.set('stall_id', String(params.stall_id));
    }
    if (params.min_price !== undefined && params.min_price !== '') {
      searchParams.set('min_price', String(params.min_price));
    }
    if (params.max_price !== undefined && params.max_price !== '') {
      searchParams.set('max_price', String(params.max_price));
    }
    if (params.sort) {
      searchParams.set('sort', params.sort);
    }
    if (params.page) {
      searchParams.set('page', String(params.page));
    }
    if (params.limit) {
      searchParams.set('limit', String(params.limit));
    }
    const qs = searchParams.toString();
    return apiRequest<PaginatedMenus>(`/api/v1/menus${qs ? `?${qs}` : ''}`);
  },

  getMenu(menuId: number): Promise<ApiResult<Menu>> {
    return apiRequest<Menu>(`/api/v1/menus/${menuId}`);
  },

  createMenu(body: {
    stall_id: number;
    name: string;
    category: MenuCategory;
    price: number;
    stock: number;
    is_available: boolean;
  }): Promise<ApiResult<Menu>> {
    return apiRequest<Menu>('/api/v1/menus', { method: 'POST', body });
  },

  patchMenu(
    menuId: number,
    body: Partial<{
      stall_id: number;
      name: string;
      category: MenuCategory;
      price: number;
      stock: number;
      is_available: boolean;
    }>,
    ifMatch?: string,
  ): Promise<ApiResult<Menu>> {
    return apiRequest<Menu>(`/api/v1/menus/${menuId}`, {
      method: 'PATCH',
      body,
      ifMatch,
    });
  },

  deleteMenu(menuId: number): Promise<ApiResult<void>> {
    return apiRequest<void>(`/api/v1/menus/${menuId}`, { method: 'DELETE' });
  },

  listOrders(): Promise<ApiResult<Order[]>> {
    return apiRequest<Order[]>('/api/v1/orders');
  },

  createOrder(body: {
    customer_name: string;
    table_number: string;
    items: Array<{ menu_id: number; quantity: number; notes?: string }>;
  }): Promise<ApiResult<Order>> {
    return apiRequest<Order>('/api/v1/orders', { method: 'POST', body });
  },

  updateOrderStatus(
    orderId: number,
    order_status: OrderStatus,
  ): Promise<ApiResult<Order>> {
    return apiRequest<Order>(`/api/v1/orders/${orderId}/status`, {
      method: 'PATCH',
      body: { order_status },
    });
  },
};
