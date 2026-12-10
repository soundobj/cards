import { getAvatarOption, type AvatarId } from '../avatars'
import './Avatar.css'

type AvatarProps = {
  avatarId: AvatarId
  className?: string
}

export function Avatar({ avatarId, className }: AvatarProps) {
  const option = getAvatarOption(avatarId)
  const isEmoji = option !== undefined && 'emoji' in option

  return (
    <span className={['avatar', isEmoji && 'avatar--emoji', className].filter(Boolean).join(' ')} aria-hidden="true">
      {option && 'image' in option && <img src={option.image} alt="" />}
      {option && 'emoji' in option && <span>{option.emoji}</span>}
    </span>
  )
}

export default Avatar
