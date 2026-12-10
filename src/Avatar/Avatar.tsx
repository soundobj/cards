import { getAvatarOption } from '../avatars'
import './Avatar.css'

type AvatarProps = {
  avatarId: string
  className?: string
}

export function Avatar({ avatarId, className }: AvatarProps) {
  const option = getAvatarOption(avatarId)

  return (
    <span className={['avatar', className].filter(Boolean).join(' ')} aria-hidden="true">
      {option?.image ? <img src={option.image} alt="" /> : option?.emoji ?? '❔'}
    </span>
  )
}

export default Avatar
