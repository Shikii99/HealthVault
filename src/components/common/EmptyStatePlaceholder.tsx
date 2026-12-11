import React from 'react'

interface EmptyStateProps {
  icon: React.ReactNode
  title: string
  description: string
  actionLabel?: string
  onAction?: () => void
  helperNote?: string
}

export const EmptyStatePlaceholder: React.FC<EmptyStateProps> = ({
  icon,
  title,
  description,
  actionLabel,
  onAction,
  helperNote,
}) => {
  return (
    <div className="flex flex-col items-center justify-center p-10 text-center border-2 border-dashed border-slate-200 rounded-2xl bg-slate-50/50">
      <div className="p-3.5 mb-4 text-teal-600 bg-teal-50 rounded-2xl ring-8 ring-teal-50/50">
        {icon}
      </div>
      <h4 className="text-base font-semibold text-slate-800">{title}</h4>
      <p className="max-w-md mt-1.5 text-sm text-slate-500 leading-relaxed">{description}</p>
      
      {actionLabel && (
        <button
          type="button"
          onClick={onAction}
          className="mt-5 inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-teal-600 rounded-lg shadow-xs hover:bg-teal-700 transition cursor-pointer"
        >
          {actionLabel}
        </button>
      )}

      {helperNote && (
        <span className="mt-4 inline-flex items-center gap-1.5 px-3 py-1 text-xs text-amber-700 bg-amber-50 rounded-full border border-amber-200/60 font-medium">
          {helperNote}
        </span>
      )}
    </div>
  )
}
