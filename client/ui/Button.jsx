import { forwardRef } from 'react'

export const Button = forwardRef(function Button(
  { variant = 'primary', size = 'md', busy = false, disabled = false, type = 'button', className = '', children, ...rest },
  ref,
) {
  return (
    <button
      ref={ref}
      type={type}
      className={`btn btn-${variant} btn-${size} ${busy ? 'is-busy' : ''} ${className}`}
      disabled={disabled || busy}
      aria-busy={busy || undefined}
      {...rest}
    >
      <span className="btn-label">{children}</span>
      {busy && (
        <span className="btn-dots" aria-hidden="true">
          <i />
          <i />
          <i />
        </span>
      )}
    </button>
  )
})

export default Button
