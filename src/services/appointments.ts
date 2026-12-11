import { supabase } from '../lib/supabase'

export interface CreateAppointmentInput {
  doctor_name: string
  appointment_date: string
  reason?: string | null
  status?: string
}

/**
 * Checks whether a profiles row exists for the given user ID.
 * If not, creates a minimal profile row with user.id and full_name.
 */
export async function ensureProfileExists(user: {
  id: string
  email?: string
  user_metadata?: { full_name?: string } | Record<string, unknown>
}): Promise<{ success: boolean; error?: string }> {
  try {
    // 3. Before inserting an appointment, check whether a profiles row exists with id = user.id
    const { data: profile, error: profileCheckError } = await supabase
      .from('profiles')
      .select('id')
      .eq('id', user.id)
      .maybeSingle()

    if (profileCheckError) {
      return { success: false, error: profileCheckError.message }
    }

    // 4. If the profile does not exist, create a minimal profile row:
    //    - id: user.id
    //    - full_name: user.user_metadata?.full_name if available, otherwise user.email
    if (!profile) {
      const fullName = user.user_metadata?.full_name || user.email || null
      const { error: profileInsertError } = await supabase
        .from('profiles')
        .insert([
          {
            id: user.id,
            full_name: fullName,
          },
        ])

      if (profileInsertError) {
        const isConflict =
          profileInsertError.code === '23505' ||
          profileInsertError.message?.toLowerCase().includes('duplicate')
        if (!isConflict) {
          return { success: false, error: profileInsertError.message }
        }
      }
    }

    return { success: true }
  } catch (err: unknown) {
    return {
      success: false,
      error: err instanceof Error ? err.message : 'Unexpected error ensuring profile exists',
    }
  }
}

/**
 * Creates an appointment for the authenticated user:
 * 1. Retrieves authenticated user with supabase.auth.getUser()
 * 2. Uses user.id as patient_id (never user-entered)
 * 3. Checks & creates minimal profile if missing
 * 4. Inserts appointment record
 */
export async function createAppointment(input: CreateAppointmentInput) {
  // 1. Get current authenticated user
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser()

  if (authError || !user) {
    throw new Error(authError?.message || 'Authentication required. Please log in.')
  }

  // 3 & 4. Ensure profile exists before inserting appointment
  const profileResult = await ensureProfileExists(user)
  if (!profileResult.success) {
    throw new Error(profileResult.error || 'Failed to initialize patient profile.')
  }

  // 2 & 5. Insert appointment with patient_id = user.id
  const payload = {
    patient_id: user.id,
    doctor_name: input.doctor_name.trim(),
    appointment_date: input.appointment_date,
    reason: input.reason?.trim() || null,
    status: input.status || 'scheduled',
  }

  const { data, error } = await supabase.from('appointments').insert([payload]).select()

  if (error) {
    throw new Error(error.message)
  }

  return data
}
