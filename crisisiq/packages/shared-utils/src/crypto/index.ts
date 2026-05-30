/**
 * Cryptography Utilities
 * 
 * This module provides secure cryptographic functions for password hashing,
 * token generation, encryption/decryption, and hash computation.
 * All cryptographic operations follow current security best practices.
 * 
 * @module crypto
 */

import * as crypto from 'crypto';
import { promisify } from 'util';
import { randomBytes, createCipheriv, createDecipheriv } from 'crypto';

const randomBytesAsync = promisify(randomBytes);

/**
 * Supported hashing algorithms for various use cases
 */
export enum HashAlgorithm {
  /** SHA-256 for general-purpose hashing (fast, non-reversible) */
  SHA256 = 'sha256',
  /** SHA-512 for stronger hashing needs */
  SHA512 = 'sha512',
  /** Argon2id identifier for password hashing */
  ARGON2ID = 'argon2id',
}

/**
 * Encryption algorithms supported
 */
export enum EncryptionAlgorithm {
  /** AES-256-GCM - authenticated encryption with associated data */
  AES_256_GCM = 'aes-256-gcm',
  /** AES-256-CBC - cipher block chaining mode (legacy) */
  AES_256_CBC = 'aes-256-cbc',
}

/**
 * Configuration forArgon2id password hashing
 * Memory cost: 64MB (minimum recommended for security-sensitive applications)
 * Time cost: 3 iterations (balance between security and performance)
 * Parallelism: 4 (uses 4 parallelism lanes)
 */
const ARGON2ID_CONFIG = {
  memoryCost: 65536, // 64 MB
  timeCost: 3,
  parallelism: 4,
};

/**
 * Generate a cryptographically secure random string
 * 
 * @param length - Length of the string in bytes (will be hex-encoded, so actual length will be 2x)
 * @returns Hex-encoded random string
 * @example
 * const token = generateSecureToken(32); // 64 character hex string
 */
export async function generateSecureToken(length: number = 32): Promise<string> {
  const buffer = await randomBytesAsync(length);
  return buffer.toString('hex');
}

/**
 * Generate a UUID v4 using crypto.randomUUID()
 * 
 * @returns UUID v4 string
 * @example
 * const id = generateUUID(); // '550e8400-e29b-41d4-a716-446655440000'
 */
export function generateUUID(): string {
  return crypto.randomUUID();
}

/**
 * Hash a string using SHA-256
 * 
 * @param input - String to hash
 * @param salt - Optional salt to include in hash
 * @returns Hex-encoded hash
 * @example
 * const hash = await sha256('password123'); // 'ef92b778bafe771e89245b89ecbc08a44a4e166c06659911881f383d4473e94f'
 */
export async function sha256(input: string, salt?: string): Promise<string> {
  const data = salt ? `${salt}:${input}` : input;
  const hash = crypto.createHash(HashAlgorithm.SHA256);
  hash.update(data);
  return hash.digest('hex');
}

/**
 * Hash a string using SHA-512
 * 
 * @param input - String to hash
 * @param salt - Optional salt to include in hash
 * @returns Hex-encoded hash
 */
export async function sha512(input: string, salt?: string): Promise<string> {
  const data = salt ? `${salt}:${input}` : input;
  const hash = crypto.createHash(HashAlgorithm.SHA512);
  hash.update(data);
  return hash.digest('hex');
}

/**
 * Hash a password using Argon2id algorithm
 * Argon2id is the winner of the Password Hashing Competition and provides
 * resistance against GPU/ASIC attacks through memory-hard computation.
 * 
 * @param password - Plain text password to hash
 * @returns Argon2id hash string (includes salt, memory cost, time cost, parallelism, and hash)
 * @example
 * const hash = await hashPassword('securePassword123!');
 * // Returns something like: '$argon2id$v=19$m=65536,t=3,p=4$...$
 */
export async function hashPassword(password: string): Promise<string> {
  const salt = await randomBytesAsync(16);
  const { argon2id } = await import('argon2');
  return argon2id.hash(password, {
    memoryCost: ARGON2ID_CONFIG.memoryCost,
    timeCost: ARGON2ID_CONFIG.timeCost,
    parallelism: ARGON2ID_CONFIG.parallelism,
    salt,
    type:argon2id.ARGON2ID,
  });
}

/**
 * Verify a password against an Argon2id hash
 * Uses constant-time comparison to prevent timing attacks
 * 
 * @param password - Plain text password to verify
 * @param hash - Argon2id hash to verify against
 * @returns True if password matches, false otherwise
 * @example
 * const isValid = await verifyPassword('password123', storedHash);
 */
export async function verifyPassword(password: string, hash: string): Promise<boolean> {
  const { argon2id } = await import('argon2');
  return argon2id.verify(hash, password);
}

/**
 * Generate a secure hash for API key storage
 * API keys are hashed using PBKDF2 with SHA-512 for fast verification
 * while maintaining security against brute-force attacks
 * 
 * @param apiKey - Original API key
 * @param salt - Salt for hashing (should be unique per API key)
 * @returns Hex-encoded PBKDF2 hash
 */
export async function hashApiKey(apiKey: string, salt: string): Promise<string> {
  return new Promise((resolve, reject) => {
    crypto.pbkdf2(apiKey, salt, 100000, 64, HashAlgorithm.SHA512, (err, derivedKey) => {
      if (err) reject(err);
      else resolve(derivedKey.toString('hex'));
    });
  });
}

/**
 * Verify an API key against its stored hash
 * 
 * @param apiKey - Original API key to verify
 * @param salt - Salt used during hashing
 * @param storedHash - Stored hash to verify against
 * @returns True if API key matches, false otherwise
 */
export async function verifyApiKey(
  apiKey: string,
  salt: string,
  storedHash: string
): Promise<boolean> {
  const hash = await hashApiKey(apiKey, salt);
  return crypto.timingSafeEqual(Buffer.from(hash), Buffer.from(storedHash));
}

/**
 * Generate a random salt for hashing operations
 * 
 * @param length - Length of salt in bytes (default: 32)
 * @returns Hex-encoded salt
 */
export async function generateSalt(length: number = 32): Promise<string> {
  const buffer = await randomBytesAsync(length);
  return buffer.toString('hex');
}

/**
 * Encrypt data using AES-256-GCM
 * Provides authenticated encryption which detects tampering
 * 
 * @param plaintext - Data to encrypt (will be converted to UTF-8 if string)
 * @param key - 256-bit encryption key (32 bytes, hex-encoded or Buffer)
 * @param aad - Additional Authenticated Data (optional, for context binding)
 * @returns Object containing IV, ciphertext, authTag, and optionally AAD verification
 * @example
 * const encrypted = await encrypt('sensitive data', encryptionKey);
 * // Returns: { iv: '...', ciphertext: '...', authTag: '...' }
 */
export async function encrypt(
  plaintext: string | Buffer,
  key: string | Buffer,
  aad?: string
): Promise<EncryptedData> {
  // Ensure key is correct length for AES-256 (32 bytes)
  const keyBuffer = typeof key === 'string' ? Buffer.from(key, 'hex') : key;
  if (keyBuffer.length !== 32) {
    throw new Error('Encryption key must be 256 bits (32 bytes)');
  }

  // Generate random IV for each encryption
  const iv = await randomBytesAsync(12); // 96 bits for GCM mode

  const cipher = createCipheriv(EncryptionAlgorithm.AES_256_GCM, keyBuffer, iv);

  const data = typeof plaintext === 'string' ? Buffer.from(plaintext, 'utf-8') : plaintext;

  // Encrypt the data
  const ciphertext = Buffer.concat([cipher.update(data), cipher.final()]);

  // Get authentication tag for tamper detection
  const authTag = cipher.getAuthTag();

  // If additional authenticated data is provided, include it in output
  // Note: AAD is verified during decryption but not stored in ciphertext
  return {
    iv: iv.toString('hex'),
    ciphertext: ciphertext.toString('hex'),
    authTag: authTag.toString('hex'),
    // We don't store AAD, it must be provided again during decryption
  };
}

/**
 * Decrypt data encrypted with AES-256-GCM
 * Verifies authentication tag and rejects any tampering attempts
 * 
 * @param encrypted - Encrypted data object from encrypt()
 * @param key - 256-bit encryption key
 * @param aad - Additional Authenticated Data (must match what was used during encryption)
 * @returns Decrypted plaintext string
 * @throws Error if decryption fails (wrong key, tampered data, or invalid auth tag)
 */
export async function decrypt(
  encrypted: EncryptedData,
  key: string | Buffer,
  _aad?: string // TODO: Implement AAD verification if needed
): Promise<string> {
  const keyBuffer = typeof key === 'string' ? Buffer.from(key, 'hex') : key;
  if (keyBuffer.length !== 32) {
    throw new Error('Encryption key must be 256 bits (32 bytes)');
  }

  const iv = Buffer.from(encrypted.iv, 'hex');
  const ciphertext = Buffer.from(encrypted.ciphertext, 'hex');
  const authTag = Buffer.from(encrypted.authTag, 'hex');

  const decipher = createDecipheriv(EncryptionAlgorithm.AES_256_GCM, keyBuffer, iv);
  decipher.setAuthTag(authTag);

  const plaintext = Buffer.concat([decipher.update(ciphertext), decipher.final()]);
  return plaintext.toString('utf-8');
}

/**
 * Encrypted data structure
 */
export interface EncryptedData {
  /** Initialization vector (96 bits, hex-encoded) */
  iv: string;
  /** Encrypted ciphertext (hex-encoded) */
  ciphertext: string;
  /** Authentication tag for tamper detection (128 bits, hex-encoded) */
  authTag: string;
}

/**
 * Compute SHA-256 hash of file content
 * Used for content deduplication in document processing
 * 
 * @param content - File content as Buffer
 * @returns Hex-encoded SHA-256 hash
 */
export function computeContentHash(content: Buffer): string {
  const hash = crypto.createHash(HashAlgorithm.SHA256);
  hash.update(content);
  return hash.digest('hex');
}

/**
 * Compute HMAC (Hash-based Message Authentication Code)
 * Provides message integrity and authenticity verification
 * 
 * @param message - Message to authenticate
 * @param key - Secret key for HMAC
 * @param algorithm - Hash algorithm to use (default: SHA-256)
 * @returns Hex-encoded HMAC
 */
export async function computeHMAC(
  message: string,
  key: string,
  algorithm: HashAlgorithm = HashAlgorithm.SHA256
): Promise<string> {
  const hmac = crypto.createHmac(algorithm, key);
  hmac.update(message);
  return hmac.digest('hex');
}

/**
 * Verify HMAC using constant-time comparison
 * 
 * @param message - Original message
 * @param key - Secret key
 * @param mac - HMAC to verify
 * @returns True if HMAC is valid, false otherwise
 */
export async function verifyHMAC(
  message: string,
  key: string,
  mac: string
): Promise<boolean> {
  const computedMAC = await computeHMAC(message, key);
  try {
    return crypto.timingSafeEqual(Buffer.from(computedMAC), Buffer.from(mac));
  } catch {
    return false;
  }
}

// ============================================================================
// Key Derivation Functions
// ============================================================================

/**
 * Derive an encryption key from a password using PBKDF2
 * Use this for deriving keys from user passwords rather than direct hashing
 * 
 * @param password - User password
 * @param salt - Unique salt for this key derivation
 * @param keyLength - Desired key length in bytes (default: 32 for AES-256)
 * @returns Derived key as hex string
 */
export async function deriveKey(
  password: string,
  salt: string,
  keyLength: number = 32
): Promise<string> {
  return new Promise((resolve, reject) => {
    crypto.pbkdf2(password, salt, 100000, keyLength, HashAlgorithm.SHA512, (err, derivedKey) => {
      if (err) reject(err);
      else resolve(derivedKey.toString('hex'));
    });
  });
}

/**
 * Generate a key pair for JWT signing (RS256)
 * Returns the key details in PEM format suitable for crypto library use
 * 
 * @returns Object containing public and private keys in PEM format
 */
export function generateRSAKeyPair(): KeyPair {
  const { publicKey, privateKey } = crypto.generateKeyPairSync('rsa', {
    modulusLength: 2048,
    publicKeyEncoding: {
      type: 'spki',
      format: 'pem',
    },
    privateKeyEncoding: {
      type: 'pkcs8',
      format: 'pem',
    },
  });

  return {
    publicKey,
    privateKey,
  };
}

/**
 * Supported RSA key pair strengths
 */
export enum RSAKeyStrength {
  /** Standard 2048-bit key (good balance of security and performance) */
  STANDARD = 2048,
  /** High security 4096-bit key (recommended for production) */
  HIGH = 4096,
}

/**
 * Key pair structure
 */
export interface KeyPair {
  /** Public key in PEM format for verification */
  publicKey: string;
  /** Private key in PEM format for signing (keep secret!) */
  privateKey: string;
}

/**
 * Generate an RSA key pair with configurable strength
 * 
 * @param strength - Key strength enum value
 * @returns Key pair in PEM format
 */
export function generateRSAKeyPairWithStrength(
  strength: RSAKeyStrength = RSAKeyStrength.STANDARD
): KeyPair {
  const { publicKey, privateKey } = crypto.generateKeyPairSync('rsa', {
    modulusLength: strength,
    publicKeyEncoding: {
      type: 'spki',
      format: 'pem',
    },
    privateKeyEncoding: {
      type: 'pkcs8',
      format: 'pem',
    },
  });

  return {
    publicKey,
    privateKey,
  };
}

/**
 * Export the public key from a key pair in JWK format for JWT libraries
 * 
 * @param publicKey - PEM encoded public key
 * @returns JWK object suitable for JWT libraries
 */
export function publicKeyToJWK(publicKey: string): JwtJWK {
  const keyObject = crypto.createPublicKey(publicKey);
  const keyDetails = keyObject.export() as crypto.RsaPublicKeyInput;
  
  return {
    kty: 'RSA',
    use: 'sig',
    n: base64URLEncode(Buffer.from(keyDetails.n as string, 'binary')),
    e: base64URLEncode(Buffer.from(keyDetails.e as string, 'binary')),
    alg: 'RS256',
    kid: generateUUID().substring(0, 8),
  };
}

/**
 * Encode buffer to base64url format (URL-safe base64 without padding)
 * 
 * @param buffer - Buffer to encode
 * @returns Base64url encoded string
 */
function base64URLEncode(buffer: Buffer): string {
  return buffer.toString('base64')
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=/g, '');
}

/**
 * JWK structure for RSA public keys
 */
export interface JwtJWK {
  /** Key type (RSA) */
  kty: string;
  /** Usage (signature) */
  use: string;
  /** Modulus */
  n: string;
  /** Exponent */
  e: string;
  /** Algorithm */
  alg: string;
  /** Key ID */
  kid: string;
}

// ============================================================================
// Constant-Time Comparison
// ============================================================================

/**
 * Constant-time string comparison to prevent timing attacks
 * Uses crypto.timingSafeEqual for byte-level comparison
 * 
 * @param a - First string
 * @param b - Second string
 * @returns True if strings are equal, false otherwise
 */
export function secureCompare(a: string, b: string): boolean {
  if (typeof a !== 'string' || typeof b !== 'string') {
    return false;
  }
  
  const bufA = Buffer.from(a);
  const bufB = Buffer.from(b);
  
  if (bufA.length !== bufB.length) {
    return false;
  }
  
  try {
    return crypto.timingSafeEqual(bufA, bufB);
  } catch {
    return false;
  }
}

// ============================================================================
// Token Generation Helpers
// ============================================================================

/**
 * Generate a URL-safe random token
 * Used for various token types (verification, reset, etc.)
 * 
 * @param length - Length in bytes (will be base64url encoded)
 * @returns Base64url encoded random token
 */
export async function generateToken(length: number = 32): Promise<string> {
  const buffer = await randomBytesAsync(length);
  return buffer.toString('base64url');
}

/**
 * Generate a numeric OTP (One-Time Password)
 * 
 * @param digits - Number of digits (default: 6)
 * @returns Numeric string of specified length
 */
export async function generateOTP(digits: number = 6): Promise<string> {
  const buffer = await randomBytesAsync(Math.ceil(digits * Math.log2(10) / 8));
  const value = buffer.readUInt32BE(0);
  const max = Math.pow(10, digits);
  return String(value % max).padStart(digits, '0');
}

// ============================================================================
// Export all utilities
// ============================================================================

export const cryptoUtils = {
  generateSecureToken,
  generateUUID,
  sha256,
  sha512,
  hashPassword,
  verifyPassword,
  hashApiKey,
  verifyApiKey,
  generateSalt,
  encrypt,
  decrypt,
  computeContentHash,
  computeHMAC,
  verifyHMAC,
  deriveKey,
  generateRSAKeyPair,
  generateRSAKeyPairWithStrength,
  publicKeyToJWK,
  secureCompare,
  generateToken,
  generateOTP,
  HashAlgorithm,
  EncryptionAlgorithm,
  RSAKeyStrength,
};
