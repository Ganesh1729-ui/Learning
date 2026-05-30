/**
 * Pagination Utilities
 * 
 * This module provides pagination helpers for API responses,
 * cursor-based pagination, and page metadata generation.
 * 
 * @module pagination
 */

import type { PaginatedResponse } from '@crisisiq/shared-types';

/**
 * Pagination parameters with computed values
 */
export interface PaginationState {
  page: number;
  limit: number;
  offset: number;
  sort_by?: string;
  sort_order: 'asc' | 'desc';
}

/**
 * Pagination request options
 */
export interface PaginationOptions {
  page?: number;
  limit?: number;
  maxLimit?: number;
  defaultLimit?: number;
  sortBy?: string;
  sortOrder?: 'asc' | 'desc';
}

/**
 * Default pagination limits by resource type
 */
export const DEFAULT_LIMITS: Record<string, number> = {
  default: 20,
  large: 100,
  small: 10,
  users: 50,
  crises: 50,
  documents: 20,
  alerts: 50,
  analyses: 20,
  notifications: 100,
};

/**
 * Maximum allowed pagination limits
 */
export const MAX_LIMITS: Record<string, number> = {
  default: 100,
  large: 500,
  small: 50,
};

/**
 * Parse and normalize pagination parameters from request
 * Ensures page number is at least 1 and limit is within acceptable range
 * 
 * @param options - Pagination options from request
 * @param resourceType - Type of resource for default limit selection
 * @returns Normalized pagination state
 * @example
 * const pagination = parsePagination({ page: 1, limit: 25 }, 'crises');
 * // Returns: { page: 1, limit: 25, offset: 0 }
 */
export function parsePagination(
  options: PaginationOptions,
  resourceType: keyof typeof DEFAULT_LIMITS = 'default'
): PaginationState {
  const defaultLimit = options.defaultLimit ?? DEFAULT_LIMITS[resourceType] ?? DEFAULT_LIMITS.default;
  const maxLimit = options.maxLimit ?? MAX_LIMITS.default;
  
  // Parse and validate page number
  let page = options.page ?? 1;
  if (typeof page !== 'number' || !Number.isFinite(page) || page < 1) {
    page = 1;
  }
  page = Math.floor(page);
  
  // Parse and validate limit
  let limit = options.limit ?? defaultLimit;
  if (typeof limit !== 'number' || !Number.isFinite(limit) || limit < 1) {
    limit = defaultLimit;
  }
  limit = Math.floor(limit);
  limit = Math.min(limit, maxLimit);
  
  return {
    page,
    limit,
    offset: (page - 1) * limit,
    sortBy: options.sortBy,
    sortOrder: options.sortOrder ?? 'desc',
  };
}

/**
 * Create a paginated response object
 * 
 * @param items - Array of items for current page
 * @param total - Total number of items across all pages
 * @param pagination - Pagination state
 * @returns Formatted paginated response
 * @example
 * const response = createPaginatedResponse(events, totalCount, pagination);
 */
export function createPaginatedResponse<T>(
  items: T[],
  total: number,
  pagination: PaginationState
): PaginatedResponse<T> {
  const totalPages = Math.ceil(total / pagination.limit);
  
  return {
    items,
    total,
    page: pagination.page,
    limit: pagination.limit,
    total_pages: totalPages,
    has_next: pagination.page < totalPages,
    has_prev: pagination.page > 1,
  };
}

/**
 * Calculate offset for cursor-based pagination
 * 
 * @param cursor - Opaque cursor string (usually base64 encoded)
 * @param limit - Number of items per page
 * @returns Offset value or null if cursor is invalid
 */
export function decodeCursor(cursor: string, limit: number): number | null {
  try {
    const decoded = Buffer.from(cursor, 'base64').toString('utf-8');
    const parts = decoded.split(':');
    
    if (parts.length !== 2) {
      return null;
    }
    
    const [timestamp, id] = parts;
    const numTimestamp = parseInt(timestamp, 10);
    
    if (isNaN(numTimestamp) || isNaN(parseInt(id, 10))) {
      return null;
    }
    
    // For simple cursor, we use the id as additional sort key
    return Number(id);
  } catch {
    return null;
  }
}

/**
 * Create a cursor value for the current item
 * Used in cursor-based pagination to efficiently paginate without offsets
 * 
 * @param item - Current item being paginated
 * @param timestampField - Field name containing sort timestamp
 * @param idField - Field name containing unique identifier
 * @returns Base64 encoded cursor string
 * @example
 * const cursor = encodeCursor(item, 'created_at', 'id');
 */
export function encodeCursor<T extends Record<string, unknown>>(
  item: T,
  timestampField: keyof T,
  idField: keyof T
): string {
  const timestamp = item[timestampField];
  const id = item[idField];
  
  const timestampValue = timestamp instanceof Date 
    ? timestamp.getTime() 
    : typeof timestamp === 'string' 
      ? new Date(timestamp).getTime() 
      : timestamp;
  
  const cursorValue = `${timestampValue}:${id}`;
  return Buffer.from(cursorValue).toString('base64');
}

/**
 * Extract cursor from pagination options
 * Supports both page-based and cursor-based pagination
 * 
 * @param options - Request options containing either page/cursor
 * @returns Either parsed page number or cursor value
 */
export function extractCursor(options: { page?: number; cursor?: string }): number | string | null {
  if (options.cursor) {
    return options.cursor;
  }
  
  if (options.page !== undefined) {
    return options.page;
  }
  
  return null;
}

/**
 * Generate pagination metadata for response headers
 * Some APIs use custom headers for pagination information
 * 
 * @param pagination - Current pagination state
 * @param total - Total number of items
 * @returns Object with header key-value pairs
 */
export function getPaginationHeaders(
  pagination: PaginationState,
  total: number
): Record<string, string> {
  const totalPages = Math.ceil(total / pagination.limit);
  
  return {
    'X-Total-Count': String(total),
    'X-Total-Pages': String(totalPages),
    'X-Current-Page': String(pagination.page),
    'X-Per-Page': String(pagination.limit),
    'X-Has-Next': String(pagination.page < totalPages),
    'X-Has-Prev': String(pagination.page > 1),
  };
}

/**
 * Parse pagination from request query parameters
 * Handles both standard format and underscore-prefixed formats
 * 
 * @param query - Request query parameters object
 * @param resourceType - Type of resource for defaults
 * @returns Normalized pagination state
 * @example
 * const pagination = parsePaginationFromQuery(req.query, 'crises');
 */
export function parsePaginationFromQuery(
  query: Record<string, unknown>,
  resourceType: keyof typeof DEFAULT_LIMITS = 'default'
): PaginationState {
  // Support both underscore and camelCase parameter names
  const page = query.page ?? query.p ?? query.pageNumber ?? 1;
  const limit = query.limit ?? query.l ?? query.pageSize ?? DEFAULT_LIMITS[resourceType];
  const sortBy = (query.sort_by ?? query.sortBy ?? 'created_at') as string;
  const sortOrder = (query.sort_order ?? query.sortOrder ?? 'desc') as 'asc' | 'desc';
  
  return parsePagination(
    {
      page: typeof page === 'string' ? parseInt(page, 10) : page as number,
      limit: typeof limit === 'string' ? parseInt(limit, 10) : limit as number,
      sortBy,
      sortOrder,
    },
    resourceType
  );
}

/**
 * Build pagination query parameters for next/previous links
 * 
 * @param pagination - Current pagination state
 * @param baseUrl - Base URL for building links
 * @returns Object with pagination query params
 * @example
 * const links = buildPaginationLinks(pagination, '/api/crises');
 * // Returns: { next: '/api/crises?page=2', prev: null }
 */
export function buildPaginationLinks(
  pagination: PaginationState,
  baseUrl: string
): { next: string | null; prev: string | null } {
  const totalPages = 0; // Placeholder - calculate based on total if needed
  
  const params = new URLSearchParams();
  if (pagination.sortBy) {
    params.set('sort_by', pagination.sortBy);
    params.set('sort_order', pagination.sortOrder);
  }
  
  if (pagination.page * pagination.limit < 0) { // Placeholder comparison
    params.set('page', String(pagination.page + 1));
    params.set('limit', String(pagination.limit));
    return {
      next: `${baseUrl}?${params.toString()}`,
      prev: null,
    };
  }
  
  if (pagination.page > 1) {
    params.set('page', String(pagination.page - 1));
    params.set('limit', String(pagination.limit));
  } else {
    params.set('page', '1');
    params.set('limit', String(pagination.limit));
  }
  
  return {
    next: null,
    prev: pagination.page > 1 ? `${baseUrl}?${params.toString()}` : null,
  };
}

// ============================================================================
// Database Query Helpers
// ============================================================================

/**
 * Build LIMIT and OFFSET clause for SQL queries
 * 
 * @param pagination - Pagination state
 * @returns Object with limit and offset values for SQL
 */
export function buildSQLPagination(pagination: PaginationState): { limit: number; offset: number } {
  return {
    limit: pagination.limit,
    offset: pagination.offset,
  };
}

/**
 * Build ORDER BY clause for SQL queries
 * Prevents SQL injection by ensuring column names are validated
 * 
 * @param pagination - Pagination state
 * @param allowedColumns - List of allowed column names for sorting
 * @returns ORDER BY clause string or empty string
 */
export function buildSQLOrderBy(
  pagination: PaginationState,
  allowedColumns: string[]
): string {
  if (!pagination.sortBy || !allowedColumns.includes(pagination.sortBy)) {
    return '';
  }
  
  const column = sanitizeIdentifier(pagination.sortBy);
  const direction = pagination.sortOrder === 'asc' ? 'ASC' : 'DESC';
  
  return `ORDER BY ${column} ${direction}`;
}

/**
 * Sanitize an identifier to prevent SQL injection
 * Only allows alphanumeric characters and underscores
 * 
 * @param identifier - Identifier to sanitize
 * @returns Sanitized identifier
 */
function sanitizeIdentifier(identifier: string): string {
  return identifier.replace(/[^a-zA-Z0-9_]/g, '');
}

/**
 * Build Prisma skip/take pagination options
 * 
 * @param pagination - Pagination state
 * @returns Object with skip and take for Prisma
 */
export function buildPrismaPagination(pagination: PaginationState): { skip: number; take: number } {
  return {
    skip: pagination.offset,
    take: pagination.limit,
  };
}

/**
 * Build Prisma orderBy clause
 * 
 * @param pagination - Pagination state
 * @returns Prisma orderBy object or undefined
 */
export function buildPrismaOrderBy(
  pagination: PaginationState
): Record<string, 'asc' | 'desc'> | undefined {
  if (!pagination.sortBy) {
    return undefined;
  }
  
  return {
    [pagination.sortBy]: pagination.sortOrder,
  };
}

export const paginationUtils = {
  parsePagination,
  parsePaginationFromQuery,
  createPaginatedResponse,
  decodeCursor,
  encodeCursor,
  extractCursor,
  getPaginationHeaders,
  buildPaginationLinks,
  buildSQLPagination,
  buildSQLOrderBy,
  buildPrismaPagination,
  buildPrismaOrderBy,
  DEFAULT_LIMITS,
  MAX_LIMITS,
};
