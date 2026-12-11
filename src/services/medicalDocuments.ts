import { supabase } from '../lib/supabase'
import type { MedicalDocumentRow } from '../types'

export const STORAGE_BUCKET = 'medical-documents'
export const MAX_FILE_SIZE_BYTES = 10 * 1024 * 1024 // 10 MB matching bucket limit

export const ALLOWED_MIME_TYPES = [
  'application/pdf',
  'image/jpeg',
  'image/jpg',
  'image/png',
]

export const ALLOWED_FILE_EXTENSIONS = ['.pdf', '.jpg', '.jpeg', '.png']

export const DOCUMENT_TYPE_OPTIONS = [
  'Lab Report',
  'Prescription',
  'Imaging & Scan',
  'Discharge Summary',
  'Insurance & Claim',
  'Other',
] as const

export type DocumentType = (typeof DOCUMENT_TYPE_OPTIONS)[number]

/**
 * Validates a file against allowed MIME types, extensions, and the 10 MB size limit.
 */
export function validateDocumentFile(file: File): { valid: boolean; error?: string } {
  if (!file) {
    return { valid: false, error: 'No file selected. Please choose a file to upload.' }
  }

  // Size validation
  if (file.size > MAX_FILE_SIZE_BYTES) {
    const sizeInMb = (file.size / (1024 * 1024)).toFixed(2)
    return {
      valid: false,
      error: `File size (${sizeInMb} MB) exceeds the maximum limit of 10 MB.`,
    }
  }

  if (file.size === 0) {
    return { valid: false, error: 'The selected file is empty (0 bytes).' }
  }

  // Extension validation
  const lowerName = file.name.toLowerCase()
  const hasValidExtension = ALLOWED_FILE_EXTENSIONS.some((ext) => lowerName.endsWith(ext))

  // MIME type validation (fallback to extension check if browser didn't resolve mime type)
  const hasValidMime =
    ALLOWED_MIME_TYPES.includes(file.type.toLowerCase()) ||
    (file.type === '' && hasValidExtension)

  if (!hasValidExtension || !hasValidMime) {
    return {
      valid: false,
      error: 'Unsupported file format. Please upload a PDF, JPG/JPEG, or PNG file.',
    }
  }

  return { valid: true }
}

/**
 * Helper to auto-suggest a document type based on the filename.
 */
export function suggestDocumentType(fileName: string): DocumentType {
  const name = fileName.toLowerCase()
  if (
    name.includes('lab') ||
    name.includes('blood') ||
    name.includes('test') ||
    name.includes('panel') ||
    name.includes('cbc') ||
    name.includes('lipid')
  ) {
    return 'Lab Report'
  }
  if (
    name.includes('rx') ||
    name.includes('prescription') ||
    name.includes('med') ||
    name.includes('pharmacy')
  ) {
    return 'Prescription'
  }
  if (
    name.includes('scan') ||
    name.includes('xray') ||
    name.includes('x-ray') ||
    name.includes('mri') ||
    name.includes('ct') ||
    name.includes('ultrasound') ||
    name.includes('imaging')
  ) {
    return 'Imaging & Scan'
  }
  if (
    name.includes('discharge') ||
    name.includes('summary') ||
    name.includes('hospital') ||
    name.includes('admit')
  ) {
    return 'Discharge Summary'
  }
  if (
    name.includes('insurance') ||
    name.includes('claim') ||
    name.includes('policy') ||
    name.includes('coverage')
  ) {
    return 'Insurance & Claim'
  }
  return 'Other'
}

/**
 * Fetches all medical documents belonging strictly to the authenticated user.
 */
export async function fetchUserDocuments(userId: string): Promise<MedicalDocumentRow[]> {
  if (!userId) {
    throw new Error('User ID is required to fetch medical documents.')
  }

  const { data, error } = await supabase
    .from('medical_documents')
    .select('*')
    .eq('patient_id', userId)
    .order('uploaded_at', { ascending: false })

  if (error) {
    throw new Error(error.message)
  }

  return (data as MedicalDocumentRow[]) || []
}

export interface UploadDocumentParams {
  file: File
  documentType: string
  userId: string
}

/**
 * Uploads a medical document:
 * 1. Validates file requirements
 * 2. Uploads file to private bucket under `<userId>/<unique-file-name>`
 * 3. Inserts record into `medical_documents` table
 * 4. Rolls back (deletes) the uploaded Storage file if the database insert fails
 */
export async function uploadMedicalDocument({
  file,
  documentType,
  userId,
}: UploadDocumentParams): Promise<MedicalDocumentRow> {
  if (!userId) {
    throw new Error('Authentication required. Cannot upload without authenticated user.')
  }

  const validation = validateDocumentFile(file)
  if (!validation.valid) {
    throw new Error(validation.error || 'Invalid file.')
  }

  // Construct a safe, collision-resistant unique filename
  const timestamp = Date.now()
  const randomSuffix = Math.random().toString(36).substring(2, 9)
  const sanitizedOriginalName = file.name
    .replace(/[^a-zA-Z0-9._-]/g, '_')
    .replace(/_{2,}/g, '_')
  const uniqueFileName = `${timestamp}_${randomSuffix}_${sanitizedOriginalName}`
  const storagePath = `${userId}/${uniqueFileName}`

  // 1. Upload to Supabase Storage private bucket
  const { error: storageError } = await supabase.storage
    .from(STORAGE_BUCKET)
    .upload(storagePath, file, {
      cacheControl: '3600',
      upsert: false,
      contentType: file.type || undefined,
    })

  if (storageError) {
    throw new Error(`Storage upload failed: ${storageError.message}`)
  }

  // 2. Insert row into existing medical_documents table
  const newRow = {
    patient_id: userId,
    file_name: file.name,
    file_path: storagePath,
    document_type: documentType,
    uploaded_at: new Date().toISOString(),
  }

  const { data: dbData, error: dbError } = await supabase
    .from('medical_documents')
    .insert([newRow])
    .select()
    .single()

  // 3. Rollback Storage upload if database insertion fails to prevent orphan files
  if (dbError || !dbData) {
    try {
      await supabase.storage.from(STORAGE_BUCKET).remove([storagePath])
    } catch (cleanupErr) {
      console.error('Failed to cleanup orphan storage file after DB error:', cleanupErr)
    }
    throw new Error(
      `Database record creation failed: ${dbError?.message || 'Failed to retrieve inserted document.'}`
    )
  }

  return dbData as MedicalDocumentRow
}

/**
 * Generates a signed URL for a private Storage file.
 * Private bucket files must never use public URLs.
 */
export async function getDocumentSignedUrl(
  filePath: string,
  expiresInSeconds = 120
): Promise<string> {
  if (!filePath) {
    throw new Error('File path is required to generate signed URL.')
  }

  const { data, error } = await supabase.storage
    .from(STORAGE_BUCKET)
    .createSignedUrl(filePath, expiresInSeconds)

  if (error || !data?.signedUrl) {
    throw new Error(error?.message || 'Failed to generate secure signed URL for document.')
  }

  return data.signedUrl
}

/**
 * Deletes a medical document:
 * 1. Removes the object from private Storage first
 * 2. Deletes the corresponding database row
 */
export async function deleteMedicalDocument(
  docId: string,
  filePath: string,
  userId: string
): Promise<void> {
  if (!docId || !userId) {
    throw new Error('Document ID and user ID are required to delete a document.')
  }

  // 1. Delete Storage object if file path exists
  if (filePath) {
    const { error: storageError } = await supabase.storage
      .from(STORAGE_BUCKET)
      .remove([filePath])

    if (storageError) {
      console.warn('Storage file deletion error:', storageError.message)
      // Continue to DB delete or throw based on requirement
    }
  }

  // 2. Delete database row for authenticated user only
  const { error: dbError } = await supabase
    .from('medical_documents')
    .delete()
    .eq('id', docId)
    .eq('patient_id', userId)

  if (dbError) {
    throw new Error(`Database record deletion failed: ${dbError.message}`)
  }
}
