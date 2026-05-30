/**
 * Date and Time Utilities
 * 
 * This module provides comprehensive date/time manipulation utilities
 * for formatting, parsing, timezone handling, and time-based operations.
 * All functions support proper timezone handling and internationalization.
 * 
 * @module date
 */

import {
  format,
  parseISO,
  formatISO,
  addDays,
  addHours,
  addMinutes,
  addSeconds,
  addWeeks,
  addMonths,
  addYears,
  subDays,
  subHours,
  subMinutes,
  subSeconds,
  subWeeks,
  subMonths,
  subYears,
  differenceInDays,
  differenceInHours,
  differenceInMinutes,
  differenceInSeconds,
  differenceInMilliseconds,
  startOfDay,
  endOfDay,
  startOfWeek,
  endOfWeek,
  startOfMonth,
  endOfMonth,
  startOfQuarter,
  endOfQuarter,
  startOfYear,
  endOfYear,
  isBefore,
  isAfter,
  isSameDay,
  isSameMonth,
  isSameYear,
  isValid,
  parse,
  eachDayOfInterval,
  eachHourOfInterval,
  eachMonthOfInterval,
  max,
  min,
  set,
  getTime,
} from 'date-fns';
import { toZonedTime, fromZonedTime, formatInTimeZone } from 'date-fns-tz';

// ============================================================================
// Format Constants
// ============================================================================

/**
 * Common date format patterns used across the application
 */
export const DateFormats = {
  /** ISO 8601 format: 2024-01-15T10:30:00.000Z */
  ISO: "yyyy-MM-dd'T'HH:mm:ss.SSSxxx",
  /** ISO date only: 2024-01-15 */
  ISO_DATE: 'yyyy-MM-dd',
  /** ISO time only: 10:30:00 */
  ISO_TIME: 'HH:mm:ss',
  /** Date and time: 2024-01-15 10:30:00 */
  DATE_TIME: 'yyyy-MM-dd HH:mm:ss',
  /** Human readable: January 15, 2024 */
  HUMAN_DATE: 'MMMM d, yyyy',
  /** Human readable with time: January 15, 2024 at 10:30 AM */
  HUMAN_DATE_TIME: "MMMM d, yyyy 'at' h:mm a",
  /** Short date: Jan 15, 2024 */
  SHORT_DATE: 'MMM d, yyyy',
  /** Short date and time: Jan 15, 2024 10:30 AM */
  SHORT_DATE_TIME: 'MMM d, yyyy h:mm a',
  /** Time only: 10:30 AM */
  TIME: 'h:mm a',
  /** Relative format base: 2024-01-15T10:30:00 */
  RELATIVE_BASE: "yyyy-MM-dd'T'HH:mm:ss",
  /** Unix timestamp (seconds): 1705315800 */
  UNIX: 'unix',
  /** Unix timestamp (milliseconds): 1705315800000 */
  UNIX_MS: 'unix_ms',
  /** HTTP date format: Mon, 15 Jan 2024 10:30:00 GMT */
  HTTP: 'EEE, dd MMM yyyy HH:mm:ss xx',
  /** Event timeline format: 15 Jan 10:30 AM */
  EVENT_TIMELINE: 'dd MMM h:mm a',
  /** Archive filename: 2024-01-15_103000 */
  ARCHIVE: 'yyyy-MM-dd_HHmmss',
} as const;

export type DateFormatKey = keyof typeof DateFormats;

// ============================================================================
// Timezone Utilities
// ============================================================================

/**
 * Get current time in specified timezone
 * 
 * @param timezone - IANA timezone identifier (e.g., 'America/New_York', 'Asia/Kolkata')
 * @returns Date object representing current time in the specified timezone
 * @example
 * const nowInIndia = getCurrentTimeInTimezone('Asia/Kolkata');
 */
export function getCurrentTimeInTimezone(timezone: string): Date {
  return toZonedTime(new Date(), timezone);
}

/**
 * Convert a date from a specific timezone to UTC
 * 
 * @param date - Date to convert
 * @param timezone - Source timezone
 * @returns UTC date
 * @example
 * const utcDate = fromTimezoneToUTC(localDate, 'Asia/Kolkata');
 */
export function fromTimezoneToUTC(date: Date, timezone: string): Date {
  return fromZonedTime(date, timezone);
}

/**
 * Convert a UTC date to a specific timezone
 * 
 * @param date - UTC date to convert
 * @param timezone - Target timezone
 * @returns Date in the target timezone
 * @example
 * const localDate = fromUTCToTimezone(utcDate, 'America/Los_Angeles');
 */
export function fromUTCToTimezone(date: Date, timezone: string): Date {
  return toZonedTime(date, timezone);
}

/**
 * Format a date in a specific timezone
 * 
 * @param date - Date to format
 * @param formatString - date-fns format string
 * @param timezone - Target timezone
 * @returns Formatted date string
 * @example
 * const formatted = formatInTimezone(new Date(), 'America/New_York', 'MMM d, yyyy');
 */
export function formatInTz(
  date: Date,
  formatString: string,
  timezone: string
): string {
  return formatInTimeZone(date, timezone, formatString);
}

/**
 * Get timezone offset string (e.g., '+05:30', '-08:00')
 * 
 * @param timezone - IANA timezone identifier
 * @returns Timezone offset string
 */
export function getTimezoneOffset(timezone: string): string {
  const date = new Date();
  return formatInTimeZone(date, timezone, 'xxx');
}

/**
 * Get user's timezone from browser or system
 * Falls back to UTC if cannot determine
 * 
 * @returns Detected timezone string
 */
export function detectUserTimezone(): string {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone;
  } catch {
    return 'UTC';
  }
}

/**
 * List of common timezone abbreviations and their full names
 */
export const COMMON_TIMEZONES = [
  { abbr: 'UTC', name: 'Coordinated Universal Time', offset: '+00:00' },
  { abbr: 'EST', name: 'Eastern Standard Time', offset: '-05:00' },
  { abbr: 'EDT', name: 'Eastern Daylight Time', offset: '-04:00' },
  { abbr: 'CST', name: 'Central Standard Time', offset: '-06:00' },
  { abbr: 'CDT', name: 'Central Daylight Time', offset: '-05:00' },
  { abbr: 'MST', name: 'Mountain Standard Time', offset: '-07:00' },
  { abbr: 'MDT', name: 'Mountain Daylight Time', offset: '-06:00' },
  { abbr: 'PST', name: 'Pacific Standard Time', offset: '-08:00' },
  { abbr: 'PDT', name: 'Pacific Daylight Time', offset: '-07:00' },
  { abbr: 'GMT', name: 'Greenwich Mean Time', offset: '+00:00' },
  { abbr: 'IST', name: 'India Standard Time', offset: '+05:30' },
  { abbr: 'JST', name: 'Japan Standard Time', offset: '+09:00' },
  { abbr: 'AEST', name: 'Australian Eastern Standard Time', offset: '+10:00' },
  { abbr: 'AEDT', name: 'Australian Eastern Daylight Time', offset: '+11:00' },
  { abbr: 'SGT', name: 'Singapore Time', offset: '+08:00' },
  { abbr: 'HKT', name: 'Hong Kong Time', offset: '+08:00' },
  { abbr: 'KST', name: 'Korea Standard Time', offset: '+09:00' },
  { abbr: 'CET', name: 'Central European Time', offset: '+01:00' },
  { abbr: 'CEST', name: 'Central European Summer Time', offset: '+02:00' },
  { abbr: 'BST', name: 'British Summer Time', offset: '+01:00' },
  { abbr: 'WET', name: 'Western European Time', offset: '+00:00' },
  { abbr: 'WEST', name: 'Western European Summer Time', offset: '+01:00' },
] as const;

// ============================================================================
// Format Functions
// ============================================================================

/**
 * Format a date using predefined format constants
 * 
 * @param date - Date to format
 * @param formatKey - Key from DateFormats enum
 * @param timezone - Optional timezone for formatting
 * @returns Formatted date string
 * @example
 * const iso = formatDate(new Date(), 'ISO');
 * const local = formatDate(new Date(), 'SHORT_DATE', 'Asia/Kolkata');
 */
export function formatDate(
  date: Date,
  formatKey: DateFormatKey,
  timezone?: string
): string {
  const formatString = DateFormats[formatKey];
  
  if (timezone) {
    return formatInTimeZone(date, timezone, formatString);
  }
  
  return format(date, formatString);
}

/**
 * Format date as ISO 8601 string
 * 
 * @param date - Date to format
 * @returns ISO 8601 formatted string
 */
export function toISOString(date: Date): string {
  return formatISO(date);
}

/**
 * Parse an ISO 8601 date string
 * 
 * @param dateString - ISO 8601 date string
 * @returns Parsed Date object
 * @throws Error if string is not valid ISO format
 */
export function parseISOString(dateString: string): Date {
  return parseISO(dateString);
}

/**
 * Format date for human display with automatic relative sizing
 * Shows relative time for recent dates, absolute for older ones
 * 
 * @param date - Date to format
 * @param timezone - Optional timezone
 * @param now - Reference date for relative calculation (default: current time)
 * @returns Human-friendly formatted string
 * @example
 * formatRelative(new Date(Date.now() - 60000), 'en-US', 'America/New_York');
 * // Returns: "1 minute ago"
 */
export function formatRelative(
  date: Date,
  timezone?: string,
  now: Date = new Date()
): string {
  const diffMs = differenceInMilliseconds(now, date);
  const diffSec = Math.floor(diffMs / 1000);
  const diffMin = Math.floor(diffSec / 60);
  const diffHour = Math.floor(diffMin / 60);
  const diffDay = Math.floor(diffHour / 24);
  
  if (diffMs < 0) {
    // Future date - show absolute
    return formatDate(date, DateFormats.SHORT_DATE_TIME, timezone);
  }
  
  if (diffSec < 60) {
    return 'just now';
  }
  
  if (diffMin < 60) {
    return `${diffMin} minute${diffMin === 1 ? '' : 's'} ago`;
  }
  
  if (diffHour < 24) {
    return `${diffHour} hour${diffHour === 1 ? '' : 's'} ago`;
  }
  
  if (diffDay < 7) {
    return `${diffDay} day${diffDay === 1 ? '' : 's'} ago`;
  }
  
  return formatDate(date, DateFormats.SHORT_DATE, timezone);
}

/**
 * Format duration between two dates
 * 
 * @param startDate - Start date
 * @param endDate - End date
 * @param locale - Locale for formatting (default: 'en-US')
 * @returns Formatted duration string
 * @example
 * formatDuration(new Date('2024-01-01T10:00:00'), new Date('2024-01-01T11:30:00'));
 * // Returns: "1 hour 30 minutes"
 */
export function formatDuration(
  startDate: Date,
  endDate: Date,
  locale: string = 'en-US'
): string {
  const diffMs = differenceInMilliseconds(endDate, startDate);
  
  if (diffMs < 0) {
    return '0 seconds';
  }
  
  const diffSec = Math.floor(diffMs / 1000);
  const diffMin = Math.floor(diffSec / 60);
  const diffHour = Math.floor(diffMin / 60);
  const diffDay = Math.floor(diffHour / 24);
  
  const parts: string[] = [];
  const rtf = new Intl.RelativeTimeFormat(locale, { numeric: 'auto' });
  
  if (diffDay > 0) {
    parts.push(`${diffDay} day${diffDay === 1 ? '' : 's'}`);
  }
  
  const remainingHours = diffHour % 24;
  if (remainingHours > 0) {
    parts.push(`${remainingHours} hour${remainingHours === 1 ? '' : 's'}`);
  }
  
  const remainingMinutes = diffMin % 60;
  if (remainingMinutes > 0) {
    parts.push(`${remainingMinutes} a minute${remainingMinutes === 1 ? '' : 's'}`);
  }
  
  if (parts.length === 0) {
    return `${diffSec} second${diffSec === 1 ? '' : 's'}`;
  }
  
  return parts.join(' ');
}

/**
 * Get time ago string for timestamps
 * Used for displaying how long ago something happened
 * 
 * @param timestamp - Unix timestamp in milliseconds
 * @param referenceTime - Reference time for comparison (default: now)
 * @returns Human-readable time ago string
 * @example
 * timeAgo(Date.now() - 3600000); // "1 hour ago"
 */
export function timeAgo(timestamp: number, referenceTime: number = Date.now()): string {
  const diff = referenceTime - timestamp;
  
  if (diff < 0) {
    return 'just now';
  }
  
  const seconds = Math.floor(diff / 1000);
  const minutes = Math.floor(seconds / 60);
  const hours = Math.floor(minutes / 60);
  const days = Math.floor(hours / 24);
  const weeks = Math.floor(days / 7);
  const months = Math.floor(days / 30);
  const years = Math.floor(days / 365);
  
  if (seconds < 60) {
    return 'just now';
  }
  if (minutes < 60) {
    return `${minutes} min${minutes === 1 ? '' : 's'} ago`;
  }
  if (hours < 24) {
    return `${hours} hour${hours === 1 ? '' : 's'} ago`;
  }
  if (days < 7) {
    return `${days} day${days === 1 ? '' : 's'} ago`;
  }
  if (weeks < 4) {
    return `${weeks} week${weeks === 1 ? '' : 's'} ago`;
  }
  if (months < 12) {
    return `${months} month${months === 1 ? '' : 's'} ago`;
  }
  return `${years} year${years === 1 ? '' : 's'} ago`;
}

/**
 * Ensure date is valid and return it, or return a default
 * 
 * @param date - Date to validate
 * @param fallback - Fallback date if input is invalid
 * @returns Valid date or fallback
 */
export function ensureValidDate(date: unknown, fallback: Date = new Date()): Date {
  if (date instanceof Date && isValid(date)) {
    return date;
  }
  if (typeof date === 'string' || typeof date === 'number') {
    try {
      const parsed = new Date(date);
      if (isValid(parsed)) {
        return parsed;
      }
    } catch {
      // Fall through to default
    }
  }
  return fallback;
}

// ============================================================================
// Date Ranges and Intervals
// ============================================================================

/**
 * Generate array of dates between start and end
 * 
 * @param startDate - Start date
 * @param endDate - End date
 * @returns Array of Date objects for each day
 * @example
 * const dates = getDatesBetween(new Date('2024-01-01'), new Date('2024-01-07'));
 * // Returns array with 7 Date objects
 */
export function getDatesBetween(startDate: Date, endDate: Date): Date[] {
  return eachDayOfInterval({ start: startDate, end: endDate });
}

/**
 * Generate array of hours between start and end
 * 
 * @param startDate - Start date
 * @param endDate - End date
 * @returns Array of Date objects for each hour
 */
export function getHoursBetween(startDate: Date, endDate: Date): Date[] {
  return eachHourOfInterval({ start: startDate, end: endDate });
}

/**
 * Generate array of months between start and end
 * 
 * @param startDate - Start date
 * @param endDate - End date
 * @returns Array of Date objects for each month
 */
export function getMonthsBetween(startDate: Date, endDate: Date): Date[] {
  return eachMonthOfInterval({ start: startDate, end: endDate });
}

/**
 * Get start and end of a time period
 * 
 * @param date - Reference date
 * @param period - Period type
 * @param timezone - Optional timezone
 * @returns Object with start and end dates
 * @example
 * const today = getPeriodBounds(new Date(), 'day', 'America/New_York');
 */
export function getPeriodBounds(
  date: Date,
  period: 'day' | 'week' | 'month' | 'quarter' | 'year',
  timezone?: string
): { start: Date; end: Date } {
  const zonedDate = timezone ? toZonedTime(date, timezone) : date;
  
  switch (period) {
    case 'day':
      return {
        start: startOfDay(zonedDate),
        end: endOfDay(zonedDate),
      };
    case 'week':
      return {
        start: startOfWeek(zonedDate, { weekStartsOn: 1 }),
        end: endOfWeek(zonedDate, { weekStartsOn: 1 }),
      };
    case 'month':
      return {
        start: startOfMonth(zonedDate),
        end: endOfMonth(zonedDate),
      };
    case 'quarter':
      return {
        start: startOfQuarter(zonedDate),
        end: endOfQuarter(zonedDate),
      };
    case 'year':
      return {
        start: startOfYear(zonedDate),
        end: endOfYear(zonedDate),
      };
    default:
      throw new Error(`Unknown period: ${period}`);
  }
}

/**
 * Check if date falls within working hours (9 AM - 6 PM)
 * 
 * @param date - Date to check
 * @param timezone - Timezone to use
 * @returns True if within working hours
 */
export function isWorkingHours(date: Date, timezone: string): boolean {
  const zonedDate = toZonedTime(date, timezone);
  const hours = zonedDate.getHours();
  return hours >= 9 && hours < 18;
}

/**
 * Check if date falls on a weekend
 * 
 * @param date - Date to check
 * @returns True if weekend
 */
export function isWeekend(date: Date): boolean {
  const day = date.getDay();
  return day === 0 || day === 6;
}

// ============================================================================
// Cron and Schedule Utilities
// ============================================================================

/**
 * Parse a cron expression and calculate next run time
 * Supports standard 5-field cron format
 * 
 * @param cronExpression - Cron expression (e.g., '0 9 * * 1-5')
 * @param baseTime - Base time to calculate from (default: now)
 * @returns Next scheduled execution time
 * @example
 * const nextRun = parseCronExpression('0 9 * * 1-5');
 * // Returns next occurrence of 9:00 AM on weekdays
 */
export function parseCronExpression(
  cronExpression: string,
  baseTime: Date = new Date()
): Date | null {
  const parts = cronExpression.trim().split(/\s+/);
  if (parts.length !== 5) {
    return null;
  }
  
  const [minute, hour, dayOfMonth, month, dayOfWeek] = parts;
  
  // Simple implementation - in production use 'cron-parser' library
  let next = new Date(baseTime);
  next.setSeconds(0);
  next.setMilliseconds(0);
  
  // Find next matching time (simplified - max 2 years look ahead)
  const maxIterations = 730 * 24 * 60; // 2 years * 24 hours * 60 minutes
  let iterations = 0;
  
  while (iterations < maxIterations) {
    next = addMinutes(next, 1);
    iterations++;
    
    if (matchesCronPart(next.getMinutes(), minute) &&
        matchesCronPart(next.getHours(), hour) &&
        matchesCronPart(next.getDate(), dayOfMonth) &&
        matchesCronPart(next.getMonth() + 1, month) &&
        matchesCronPart(next.getDay(), dayOfWeek)) {
      return next;
    }
  }
  
  return null;
}

/**
 * Check if a value matches a cron expression part
 * Supports: *, specific values, ranges, and step values
 * 
 * @param value - Value to check
 * @param pattern - Cron pattern part
 * @returns True if matches
 */
function matchesCronPart(value: number, pattern: string): boolean {
  if (pattern === '*') {
    return true;
  }
  
  // Handle step values (e.g., */5)
  if (pattern.startsWith('*/')) {
    const step = parseInt(pattern.substring(2), 10);
    return value % step === 0;
  }
  
  // Handle ranges (e.g., 1-5)
  if (pattern.includes('-')) {
    const [start, end] = pattern.split('-').map(Number);
    return value >= start && value <= end;
  }
  
  // Handle lists (e.g., 1,3,5)
  if (pattern.includes(',')) {
    const values = pattern.split(',').map(Number);
    return values.includes(value);
  }
  
  // Direct comparison
  return value === parseInt(pattern, 10);
}

// ============================================================================
// Re-export all functions
// ============================================================================

export const dateUtils = {
  // Formatting
  formatDate,
  formatRelative,
  formatDuration,
  timeAgo,
  formatInTz,
  toISOString,
  parseISOString,
  
  // Timezone
  getCurrentTimeInTimezone,
  fromTimezoneToUTC,
  fromUTCToTimezone,
  getTimezoneOffset,
  detectUserTimezone,
  COMMON_TIMEZONES,
  
  // Date math
  addDays,
  addHours,
  addMinutes,
  addSeconds,
  addWeeks,
  addMonths,
  addYears,
  subDays,
  subHours,
  subMinutes,
  subSeconds,
  subWeeks,
  subMonths,
  subYears,
  differenceInDays,
  differenceInHours,
  differenceInMinutes,
  differenceInSeconds,
  differenceInMilliseconds,
  
  // Period bounds
  startOfDay,
  endOfDay,
  startOfWeek,
  endOfWeek,
  startOfMonth,
  endOfMonth,
  startOfQuarter,
  endOfQuarter,
  startOfYear,
  endOfYear,
  
  // Comparisons
  isBefore,
  isAfter,
  isSameDay,
  isSameMonth,
  isSameYear,
  isValid,
  isWeekend,
  isWorkingHours,
  
  // Utilities
  parse,
  max,
  min,
  set,
  getTime,
  ensureValidDate,
  
  // Ranges
  getDatesBetween,
  getHoursBetween,
  getMonthsBetween,
  getPeriodBounds,
  
  // Cron
  parseCronExpression,
  
  // Constants
  DateFormats,
};
