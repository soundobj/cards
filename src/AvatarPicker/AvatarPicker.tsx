import { useState } from 'react'
import { createPortal } from 'react-dom'
import { avatarOptions } from '../avatars'
import Avatar from '../Avatar/Avatar'
import './AvatarPicker.css'

type AvatarPickerProps = {
  unavailableAvatarIds: string[]
  disabled?: boolean
  onSelect: (avatarId: (typeof avatarOptions)[number]['id']) => void
}

export function AvatarPicker({ unavailableAvatarIds, disabled = false, onSelect }: AvatarPickerProps) {
  const [isOpen, setIsOpen] = useState(false)

  return createPortal(
    <div className="avatar-picker">
      <button
        aria-expanded={isOpen}
        aria-haspopup="listbox"
        className="avatar-picker__trigger"
        disabled={disabled}
        onClick={() => setIsOpen((open) => !open)}
        type="button"
      >
        Choose your avatar
      </button>
      {isOpen && createPortal(
        <div aria-label="Available avatars" className="avatar-picker__options" role="listbox">
          {avatarOptions.map((option) => {
            const unavailable = unavailableAvatarIds.includes(option.id)

            return (
              <button
                aria-disabled={unavailable}
                aria-label={`${option.label}${unavailable ? ', already chosen' : ''}`}
                className="avatar-picker__option"
                key={option.id}
                onClick={() => {
                  if (unavailable || disabled) return
                  setIsOpen(false)
                  onSelect(option.id)
                }}
                role="option"
                type="button"
              >
                <Avatar avatarId={option.id} />
              </button>
            )
          })}
        </div>,
        document.body,
      )}
    </div>,
    document.body,
  )
}

export default AvatarPicker
