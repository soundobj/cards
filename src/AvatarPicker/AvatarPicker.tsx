import { avatarOptions } from '../avatars'
import Avatar from '../Avatar/Avatar'
import './AvatarPicker.css'

type AvatarPickerProps = {
  unavailableAvatarIds: string[]
  disabled?: boolean
  onSelect: (avatarId: (typeof avatarOptions)[number]['id']) => void
}

export function AvatarPicker({ unavailableAvatarIds, disabled = false, onSelect }: AvatarPickerProps) {
  return (
    <div className="avatar-picker">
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
                  onSelect(option.id)
                }}
                role="option"
                type="button"
              >
                <Avatar avatarId={option.id} />
              </button>
            )
          })}
        </div>
    </div>
  )
}

export default AvatarPicker
