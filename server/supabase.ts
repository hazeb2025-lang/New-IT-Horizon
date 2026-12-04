import type { NextFunction, Request as ExpressRequest, Response as ExpressResponse } from 'express';
import {
  createSupabaseContext,
  type AuthResult,
  type SupabaseContext,
} from '@supabase/server';
import {
  createAdminClient,
  createContextClient,
  resolveEnv,
  verifyAuth,
} from '@supabase/server/core';

export interface SupabaseAuthenticatedRequest extends ExpressRequest {
  supabaseAuth?: AuthResult;
  supabaseContext?: SupabaseContext;
}

export interface SupabaseHealthStatus {
  configured: boolean;
  hasUrl: boolean;
  hasPublishableKey: boolean;
  hasSecretKey: boolean;
  hasJwks: boolean;
}

/**
 * Converts an Express request into a Web API Request for @supabase/server primitives.
 */
export function toWebRequest(req: ExpressRequest): Request {
  const proto = req.protocol || 'http';
  const host = req.get('host') || 'localhost';
  const url = `${proto}://${host}${req.originalUrl || req.url || '/'}`;

  const headers = new Headers();
  for (const [key, value] of Object.entries(req.headers)) {
    if (typeof value === 'string') {
      headers.set(key, value);
    } else if (Array.isArray(value)) {
      for (const item of value) {
        headers.append(key, item);
      }
    }
  }

  return new Request(url, {
    method: req.method === 'HEAD' ? 'HEAD' : 'GET',
    headers,
  });
}

/**
 * Checks whether Supabase server environment variables are configured without exposing key values.
 */
export function getSupabaseHealth(): SupabaseHealthStatus {
  const { data: env, error } = resolveEnv();
  if (error || !env) {
    return {
      configured: false,
      hasUrl: Boolean(process.env.SUPABASE_URL?.trim()),
      hasPublishableKey: Boolean(
        process.env.SUPABASE_PUBLISHABLE_KEY?.trim() ||
          process.env.SUPABASE_PUBLISHABLE_KEYS?.trim()
      ),
      hasSecretKey: Boolean(
        process.env.SUPABASE_SECRET_KEY?.trim() ||
          process.env.SUPABASE_SECRET_KEYS?.trim()
      ),
      hasJwks: Boolean(
        process.env.SUPABASE_JWKS_URL?.trim() || process.env.SUPABASE_JWKS?.trim()
      ),
    };
  }

  const hasPublishableKey = Object.keys(env.publishableKeys).length > 0;
  const hasSecretKey = Object.keys(env.secretKeys).length > 0;
  const hasJwks = Boolean(env.jwks);

  return {
    configured: Boolean(env.url && (hasPublishableKey || hasSecretKey) && hasJwks),
    hasUrl: Boolean(env.url),
    hasPublishableKey,
    hasSecretKey,
    hasJwks,
  };
}

/**
 * Verifies an incoming Supabase JWT Bearer token against SUPABASE_JWKS_URL.
 */
export async function verifySupabaseRequest(req: ExpressRequest) {
  return verifyAuth(toWebRequest(req), { auth: 'user' });
}

/**
 * Builds a full @supabase/server context (user-scoped + admin clients + verified claims).
 */
export async function createSupabaseUserContext(req: ExpressRequest) {
  return createSupabaseContext(toWebRequest(req), { auth: 'user' });
}

/**
 * Creates an RLS-scoped Supabase client using the caller's optional verified token.
 */
export function getSupabaseContextClient(token?: string) {
  return createContextClient({
    auth: token ? { token } : undefined,
  });
}

/**
 * Creates a server-only admin Supabase client when SUPABASE_URL and SUPABASE_SECRET_KEY are set.
 */
export function getSupabaseAdmin() {
  const health = getSupabaseHealth();
  if (!health.hasUrl || !health.hasSecretKey) {
    return null;
  }
  return createAdminClient();
}

/**
 * Express middleware that requires a valid Supabase user JWT via @supabase/server.
 */
export async function requireSupabaseUser(
  req: SupabaseAuthenticatedRequest,
  res: ExpressResponse,
  next: NextFunction
): Promise<void> {
  const health = getSupabaseHealth();
  if (!health.hasUrl || !health.hasJwks) {
    res.status(503).json({
      error: 'إعدادات Supabase غير مكتملة على الخادم.',
    });
    return;
  }

  const { data: auth, error } = await verifySupabaseRequest(req);
  if (error || !auth) {
    res.status(error?.status || 401).json({
      error: 'رمز المصادقة من Supabase غير صالح أو مفقود.',
      code: error?.code,
    });
    return;
  }

  req.supabaseAuth = auth;
  next();
}
