/**
 * Core health domain type definitions for HealthVault.
 * These match the anticipated schema for Supabase PostgreSQL tables.
 */

export interface HealthProfile {
  id: string
  userId: string
  fullName: string
  bloodGroup?: string
  dateOfBirth?: string
  gender?: 'male' | 'female' | 'other' | 'prefer_not_to_say'
  contactNumber?: string
  emergencyContactName?: string
  emergencyContactPhone?: string
  allergies?: string[]
  chronicConditions?: string[]
  currentMedications?: string[]
  updatedAt?: string
}

export interface UserProfileRow {
  id: string
  full_name: string | null
  date_of_birth: string | null
  blood_group: string | null
  allergies: string | null
  emergency_contact: string | null
  updated_at?: string | null
}

export interface MedicalRecordRow {
  id: string
  patient_id: string
  record_date: string
  record_type: string
  diagnosis: string | null
  notes: string | null
  created_at?: string | null
  updated_at?: string | null
}

export interface MedicalRecord {
  id: string
  userId: string
  title: string
  recordType: 'consultation' | 'lab_result' | 'procedure' | 'vaccination' | 'other'
  doctorName?: string
  facilityName?: string
  recordDate: string
  diagnosis?: string
  treatmentNotes?: string
  createdAt?: string
}

export type AppointmentStatus = 'scheduled' | 'completed' | 'cancelled'
export type AppointmentDisplayStatus = 'Scheduled' | 'Completed' | 'Cancelled'

export interface AppointmentRow {
  id: string
  patient_id: string
  doctor_name: string
  appointment_date: string
  reason: string | null
  status: AppointmentStatus | string
  created_at?: string | null
  updated_at?: string | null
}

export interface Appointment {
  id: string
  userId: string
  doctorName: string
  specialty?: string
  facilityName: string
  appointmentDate: string
  appointmentTime: string
  status: 'scheduled' | 'completed' | 'cancelled'
  reason?: string
  createdAt?: string
}

export interface MedicalDocument {
  id: string
  userId: string
  title: string
  category: 'lab_report' | 'prescription' | 'scan_imaging' | 'discharge_summary' | 'insurance' | 'other'
  storagePath: string
  mimeType: string
  sizeBytes: number
  uploadedAt: string
}

export interface MedicalDocumentRow {
  id: string
  patient_id: string
  file_name: string
  file_path: string
  document_type: string
  uploaded_at: string
  created_at?: string | null
}

