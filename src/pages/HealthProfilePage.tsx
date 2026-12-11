import React, { useState, useEffect, useCallback } from 'react'
import { Card } from '../components/common/Card'
import {
  ShieldHeartIcon,
  EditIcon,
  SaveIcon,
  CheckIcon,
} from '../components/common/Icons'
import { useAuth } from '../context/AuthContext'
import { supabase } from '../lib/supabase'
import type { UserProfileRow } from '../types/health'

export const HealthProfilePage: React.FC = () => {
  const { user } = useAuth()

  // Form states
  const [fullName, setFullName] = useState('')
  const [dateOfBirth, setDateOfBirth] = useState('')
  const [bloodGroup, setBloodGroup] = useState('')
  const [allergies, setAllergies] = useState('')
  const [emergencyContact, setEmergencyContact] = useState('')

  // UI / Action states
  const [hasProfile, setHasProfile] = useState(false)
  const [isEditing, setIsEditing] = useState(false)
  const [isLoading, setIsLoading] = useState(true)
  const [isSaving, setIsSaving] = useState(false)
  const [errorMessage, setErrorMessage] = useState<string | null>(null)
  const [successMessage, setSuccessMessage] = useState<string | null>(null)
  const [lastUpdated, setLastUpdated] = useState<string | null>(null)

  // Fetch the authenticated user's profile using auth.uid()
  const fetchProfile = useCallback(async () => {
    if (!user) return

    setIsLoading(true)
    setErrorMessage(null)

    try {
      const { data, error } = await supabase
        .from('profiles')
        .select('*')
        .eq('id', user.id)
        .maybeSingle()

      if (error) {
        setErrorMessage(error.message)
      } else if (data) {
        const row = data as UserProfileRow
        setFullName(row.full_name || user.user_metadata?.full_name || '')
        setDateOfBirth(row.date_of_birth || '')
        setBloodGroup(row.blood_group || '')
        setAllergies(
          typeof row.allergies === 'string'
            ? row.allergies
            : Array.isArray(row.allergies)
            ? (row.allergies as string[]).join(', ')
            : ''
        )
        setEmergencyContact(row.emergency_contact || '')
        setLastUpdated(row.updated_at || null)
        setHasProfile(true)
        setIsEditing(false)
      } else {
        // No row in profiles table yet: allow creating one
        setFullName(user.user_metadata?.full_name || '')
        setHasProfile(false)
        setIsEditing(true)
      }
    } catch (err: unknown) {
      setErrorMessage(
        err instanceof Error ? err.message : 'Failed to retrieve profile information.'
      )
    } finally {
      setIsLoading(false)
    }
  }, [user])

  useEffect(() => {
    fetchProfile()
  }, [fetchProfile])

  // Save or update profile via Supabase upsert
  const handleSaveProfile = async (e?: React.FormEvent) => {
    if (e) e.preventDefault()
    if (!user) return

    if (!fullName.trim()) {
      setErrorMessage('Full name is required.')
      return
    }

    setIsSaving(true)
    setErrorMessage(null)
    setSuccessMessage(null)

    const updates: Record<string, unknown> = {
      id: user.id,
      full_name: fullName.trim(),
      date_of_birth: dateOfBirth || null,
      blood_group: bloodGroup || null,
      allergies: allergies.trim() || null,
      emergency_contact: emergencyContact.trim() || null,
      updated_at: new Date().toISOString(),
    }

    try {
      let { error } = await supabase.from('profiles').upsert(updates)

      // Fallback if updated_at is not present in relation
      if (error && error.message.toLowerCase().includes('updated_at')) {
        delete updates.updated_at
        const retry = await supabase.from('profiles').upsert(updates)
        error = retry.error
      }

      if (error) {
        setErrorMessage(error.message)
        return
      }

      setHasProfile(true)
      setIsEditing(false)
      setLastUpdated(new Date().toISOString())
      setSuccessMessage('Health profile saved successfully!')

      // Auto dismiss success toast after 5s
      setTimeout(() => {
        setSuccessMessage(null)
      }, 5000)
    } catch (err: unknown) {
      setErrorMessage(
        err instanceof Error ? err.message : 'An error occurred while saving profile.'
      )
    } finally {
      setIsSaving(false)
    }
  }

  const handleCancelEdit = () => {
    setIsEditing(false)
    setErrorMessage(null)
    fetchProfile()
  }

  const bloodGroupOptions = ['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-']

  if (isLoading) {
    return (
      <div className="flex flex-col items-center justify-center p-16 text-slate-500">
        <svg className="animate-spin h-8 w-8 text-teal-600 mb-3" fill="none" viewBox="0 0 24 24">
          <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
          <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v4a4 4 0 00-4 4H4z" />
        </svg>
        <p className="text-sm font-semibold text-slate-700">Loading Health Profile...</p>
        <p className="text-xs text-slate-400 mt-0.5">Fetching records from Supabase</p>
      </div>
    )
  }

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">Health Profile</h1>
          <p className="text-xs sm:text-sm text-slate-500 mt-0.5">
            Manage your personal baseline health parameters, blood group, allergies, and emergency contact.
          </p>
        </div>

        {/* Action Controls */}
        <div className="flex items-center gap-2">
          {!isEditing ? (
            <button
              type="button"
              onClick={() => setIsEditing(true)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-teal-600 rounded-lg hover:bg-teal-700 transition shadow-xs cursor-pointer"
            >
              <EditIcon className="w-3.5 h-3.5" />
              <span>{hasProfile ? 'Edit Profile' : 'Create Profile'}</span>
            </button>
          ) : (
            <div className="flex items-center gap-2">
              {hasProfile && (
                <button
                  type="button"
                  onClick={handleCancelEdit}
                  disabled={isSaving}
                  className="px-3.5 py-2 text-xs font-semibold text-slate-600 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 transition cursor-pointer disabled:opacity-50"
                >
                  Cancel
                </button>
              )}
              <button
                type="button"
                onClick={() => handleSaveProfile()}
                disabled={isSaving}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-teal-600 rounded-lg hover:bg-teal-700 transition shadow-xs cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed"
              >
                {isSaving ? (
                  <>
                    <svg className="animate-spin -ml-0.5 mr-1 h-3.5 w-3.5 text-white" fill="none" viewBox="0 0 24 24">
                      <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                      <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v4a4 4 0 00-4 4H4z" />
                    </svg>
                    <span>Saving...</span>
                  </>
                ) : (
                  <>
                    <SaveIcon className="w-3.5 h-3.5" />
                    <span>Save Profile</span>
                  </>
                )}
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Alerts */}
      {errorMessage && (
        <div className="p-3.5 text-xs text-rose-800 bg-rose-50 border border-rose-200 rounded-xl flex items-start justify-between gap-3">
          <div className="flex items-start gap-2">
            <span className="font-bold shrink-0">Error:</span>
            <span>{errorMessage}</span>
          </div>
          <button
            type="button"
            onClick={() => setErrorMessage(null)}
            className="text-rose-600 hover:text-rose-800 font-bold"
          >
            &times;
          </button>
        </div>
      )}

      {successMessage && (
        <div className="p-3.5 text-xs text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-xl flex items-center justify-between">
          <div className="flex items-center gap-2">
            <span className="p-0.5 bg-emerald-200 text-emerald-800 rounded-full">
              <CheckIcon className="w-3.5 h-3.5" />
            </span>
            <span className="font-medium">{successMessage}</span>
          </div>
          <button
            type="button"
            onClick={() => setSuccessMessage(null)}
            className="text-emerald-700 hover:text-emerald-900 font-bold"
          >
            &times;
          </button>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Form Container */}
        <div className="lg:col-span-2 space-y-6">
          <form onSubmit={handleSaveProfile} className="space-y-6">
            {/* Personal Details */}
            <Card
              title="Personal Information"
              subtitle="Basic patient details stored in public.profiles"
            >
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1" htmlFor="profile-full-name">
                    Full Name <span className="text-rose-500">*</span>
                  </label>
                  <input
                    id="profile-full-name"
                    type="text"
                    required
                    disabled={!isEditing || isSaving}
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="e.g. Jane Doe"
                    className={`w-full px-3.5 py-2.5 text-sm rounded-xl border transition ${
                      isEditing
                        ? 'bg-white border-slate-200 text-slate-800 focus:outline-hidden focus:ring-2 focus:ring-teal-500/20 focus:border-teal-500'
                        : 'bg-slate-50 border-slate-200 text-slate-700 cursor-default'
                    }`}
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1" htmlFor="profile-dob">
                    Date of Birth
                  </label>
                  <input
                    id="profile-dob"
                    type="date"
                    disabled={!isEditing || isSaving}
                    value={dateOfBirth}
                    onChange={(e) => setDateOfBirth(e.target.value)}
                    className={`w-full px-3.5 py-2.5 text-sm rounded-xl border transition ${
                      isEditing
                        ? 'bg-white border-slate-200 text-slate-800 focus:outline-hidden focus:ring-2 focus:ring-teal-500/20 focus:border-teal-500'
                        : 'bg-slate-50 border-slate-200 text-slate-700 cursor-default'
                    }`}
                  />
                </div>
              </div>
            </Card>

            {/* Medical Vitals */}
            <Card
              title="Clinical Parameters"
              subtitle="Blood group classification for emergency readiness"
            >
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1" htmlFor="profile-blood-group">
                    Blood Group
                  </label>
                  {isEditing ? (
                    <select
                      id="profile-blood-group"
                      value={bloodGroup}
                      disabled={isSaving}
                      onChange={(e) => setBloodGroup(e.target.value)}
                      className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-slate-200 bg-white text-slate-800 focus:outline-hidden focus:ring-2 focus:ring-teal-500/20 focus:border-teal-500 transition"
                    >
                      <option value="">Select Blood Group</option>
                      {bloodGroupOptions.map((bg) => (
                        <option key={bg} value={bg}>
                          {bg}
                        </option>
                      ))}
                    </select>
                  ) : (
                    <div className="px-3.5 py-2.5 text-sm rounded-xl border border-slate-200 bg-slate-50 text-slate-700">
                      {bloodGroup || <span className="text-slate-400 italic">Not set</span>}
                    </div>
                  )}
                </div>

                <div className="flex flex-col justify-center text-xs text-slate-500 pt-2 sm:pt-0">
                  <p className="font-medium text-slate-700">Why record blood group?</p>
                  <p className="mt-0.5 text-slate-400 leading-relaxed">
                    Essential for urgent hospital transfusions, clinical consultations, and emergency procedures.
                  </p>
                </div>
              </div>
            </Card>

            {/* Allergies & Emergency Contact */}
            <Card
              title="Emergency & Critical Care"
              subtitle="Allergies and primary contact information"
            >
              <div className="space-y-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1" htmlFor="profile-allergies">
                    Known Allergies
                  </label>
                  <textarea
                    id="profile-allergies"
                    rows={2}
                    disabled={!isEditing || isSaving}
                    value={allergies}
                    onChange={(e) => setAllergies(e.target.value)}
                    placeholder="e.g. Penicillin, Peanuts, Pollen, Latex (leave blank if none)"
                    className={`w-full px-3.5 py-2.5 text-sm rounded-xl border transition ${
                      isEditing
                        ? 'bg-white border-slate-200 text-slate-800 focus:outline-hidden focus:ring-2 focus:ring-teal-500/20 focus:border-teal-500'
                        : 'bg-slate-50 border-slate-200 text-slate-700 cursor-default'
                    }`}
                  />
                  <p className="text-[11px] text-slate-400 mt-1">
                    List any food, medication, or environmental allergens.
                  </p>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1" htmlFor="profile-emergency-contact">
                    Emergency Contact
                  </label>
                  <input
                    id="profile-emergency-contact"
                    type="text"
                    disabled={!isEditing || isSaving}
                    value={emergencyContact}
                    onChange={(e) => setEmergencyContact(e.target.value)}
                    placeholder="e.g. Jane Doe (Spouse) - +1 (555) 019-2831"
                    className={`w-full px-3.5 py-2.5 text-sm rounded-xl border transition ${
                      isEditing
                        ? 'bg-white border-slate-200 text-slate-800 focus:outline-hidden focus:ring-2 focus:ring-teal-500/20 focus:border-teal-500'
                        : 'bg-slate-50 border-slate-200 text-slate-700 cursor-default'
                    }`}
                  />
                  <p className="text-[11px] text-slate-400 mt-1">
                    Designated individual and phone number to contact in an emergency.
                  </p>
                </div>
              </div>
            </Card>

            {/* Bottom Form Actions for Edit Mode */}
            {isEditing && (
              <div className="flex items-center justify-end gap-3 pt-2">
                {hasProfile && (
                  <button
                    type="button"
                    onClick={handleCancelEdit}
                    disabled={isSaving}
                    className="px-4 py-2.5 text-xs font-semibold text-slate-600 bg-white border border-slate-200 rounded-xl hover:bg-slate-50 transition cursor-pointer disabled:opacity-50"
                  >
                    Cancel
                  </button>
                )}
                <button
                  type="submit"
                  disabled={isSaving}
                  className="inline-flex items-center gap-1.5 px-5 py-2.5 text-xs font-semibold text-white bg-teal-600 rounded-xl hover:bg-teal-700 transition shadow-xs cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed"
                >
                  {isSaving ? (
                    <>
                      <svg className="animate-spin -ml-0.5 mr-1.5 h-4 w-4 text-white" fill="none" viewBox="0 0 24 24">
                        <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                        <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v4a4 4 0 00-4 4H4z" />
                      </svg>
                      <span>Saving to Supabase...</span>
                    </>
                  ) : (
                    <>
                      <SaveIcon className="w-4 h-4" />
                      <span>{hasProfile ? 'Save Changes' : 'Create Profile'}</span>
                    </>
                  )}
                </button>
              </div>
            )}
          </form>
        </div>

        {/* Sidebar Summary Card */}
        <div className="space-y-6">
          <Card>
            <div className="text-center py-4">
              <div className="inline-flex items-center justify-center w-20 h-20 rounded-full bg-gradient-to-tr from-teal-600 to-emerald-500 text-white font-bold text-2xl mb-3 shadow-xs">
                {(fullName || user?.email || 'U')[0].toUpperCase()}
              </div>

              <h3 className="text-base font-bold text-slate-800">
                {fullName || 'Patient Profile'}
              </h3>
              <p className="text-xs text-slate-400 mt-0.5 truncate max-w-xs mx-auto">
                {user?.email}
              </p>

              <div className="mt-5 pt-4 border-t border-slate-100 text-left space-y-2.5 text-xs">
                <div className="flex justify-between py-1 border-b border-slate-50">
                  <span className="text-slate-500">Date of Birth:</span>
                  <span className="font-medium text-slate-800">
                    {dateOfBirth || <span className="text-slate-400 italic">Not set</span>}
                  </span>
                </div>

                <div className="flex justify-between py-1 border-b border-slate-50 items-center">
                  <span className="text-slate-500">Blood Group:</span>
                  {bloodGroup ? (
                    <span className="px-2 py-0.5 text-xs font-bold text-teal-800 bg-teal-100/80 rounded-md">
                      {bloodGroup}
                    </span>
                  ) : (
                    <span className="text-slate-400 italic">Not set</span>
                  )}
                </div>

                <div className="flex justify-between py-1 border-b border-slate-50">
                  <span className="text-slate-500">Emergency:</span>
                  <span className="font-medium text-slate-800 truncate max-w-[150px]" title={emergencyContact}>
                    {emergencyContact || <span className="text-slate-400 italic">None</span>}
                  </span>
                </div>

                <div className="flex justify-between py-1 border-b border-slate-50">
                  <span className="text-slate-500">Allergies:</span>
                  <span className="font-medium text-slate-800 truncate max-w-[150px]" title={allergies}>
                    {allergies || <span className="text-slate-400 italic">None logged</span>}
                  </span>
                </div>

                <div className="flex justify-between py-1 items-center">
                  <span className="text-slate-500">Profile Status:</span>
                  <span className="inline-flex items-center gap-1 font-semibold text-emerald-600">
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                    {hasProfile ? 'Saved in Supabase' : 'New Draft'}
                  </span>
                </div>
              </div>

              {lastUpdated && (
                <p className="mt-4 pt-3 border-t border-slate-100 text-[10px] text-slate-400">
                  Last updated: {new Date(lastUpdated).toLocaleDateString()}
                </p>
              )}
            </div>
          </Card>

          <Card title="Security & Privacy">
            <div className="flex items-start gap-2.5 text-xs text-slate-600">
              <ShieldHeartIcon className="w-5 h-5 text-teal-600 shrink-0 mt-0.5" />
              <p className="leading-relaxed">
                HealthVault enforces PostgreSQL <strong>Row-Level Security (RLS)</strong> using <code className="font-mono text-teal-700 bg-teal-50 px-1 py-0.5 rounded">auth.uid() = id</code> so that only you can view and update your medical records.
              </p>
            </div>
          </Card>
        </div>
      </div>
    </div>
  )
}

export default HealthProfilePage
