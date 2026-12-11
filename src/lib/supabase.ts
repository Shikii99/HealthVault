import { createClient } from '@supabase/supabase-js'

// Retrieve Supabase credentials strictly from environment variables
// Supports VITE_SUPABASE_URL and VITE_SUPABASE_PUBLISHABLE_KEY, with NEXT_PUBLIC_ fallbacks
const supabaseUrl =
  import.meta.env.VITE_SUPABASE_URL ||
  import.meta.env.NEXT_PUBLIC_SUPABASE_URL ||
  ''

const supabasePublishableKey =
  import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY ||
  import.meta.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ||
  import.meta.env.VITE_SUPABASE_ANON_KEY ||
  ''

// Security enforcement: Never allow service-role or secret keys in frontend code
if (
  supabasePublishableKey.includes('service_role') ||
  supabasePublishableKey.includes('secret')
) {
  console.error(
    'CRITICAL SECURITY WARNING: A service-role or secret key was detected in frontend environment variables. Only the public/publishable anon key must be used in the client browser.'
  )
}

/**
 * Checks whether valid Supabase environment variables have been supplied
 */
export const isSupabaseConfigured = Boolean(
  supabaseUrl &&
  supabasePublishableKey &&
  supabaseUrl.startsWith('http') &&
  !supabaseUrl.includes('placeholder.supabase.co')
)

/**
 * Initialized Supabase client.
 * Uses fallback during build/preview to prevent bundle crashes when keys are not yet provided.
 */
export const supabase = createClient(
  supabaseUrl || 'https://placeholder.supabase.co',
  supabasePublishableKey || 'placeholder-publishable-key'
)

export interface ConnectionTestResult {
  initialized: boolean
  connected: boolean
  message: string
  url?: string
}

/**
 * Simple connection test to verify that the Supabase client is initialized correctly.
 * Performs a benign, non-destructive auth check that touches no tables and creates no fake data.
 */
export async function testSupabaseConnection(): Promise<ConnectionTestResult> {
  if (!isSupabaseConfigured) {
    return {
      initialized: false,
      connected: false,
      message: 'Supabase credentials are not configured in .env.local yet.',
      url: supabaseUrl || undefined,
    }
  }

  try {
    // Non-destructive auth session check verifies client connection to Supabase
    const { error } = await supabase.auth.getSession()

    if (error) {
      return {
        initialized: true,
        connected: false,
        message: `Client initialized, but connection check returned: ${error.message}`,
        url: supabaseUrl,
      }
    }

    return {
      initialized: true,
      connected: true,
      message: 'Supabase client initialized and connected successfully.',
      url: supabaseUrl,
    }
  } catch (err: unknown) {
    return {
      initialized: true,
      connected: false,
      message: err instanceof Error ? err.message : 'Unknown connection error',
      url: supabaseUrl,
    }
  }
}
