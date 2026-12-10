import { appBaseUrl } from './appConfig'

export const avatarOptions = [
  { id: 'photo-1', label: 'Pichi', image: `${appBaseUrl}avatars/Screenshot%202026-12-10%20at%2009.36.47.jpg` },
  { id: 'photo-2', label: 'David', image: `${appBaseUrl}avatars/Screenshot%202026-12-10%20at%2009.38.49.jpg` },
  { id: 'photo-3', label: 'Petri', image: `${appBaseUrl}avatars/Screenshot%202026-12-10%20at%2009.39.03.jpg` },
  { id: 'cat', label: 'Cat', emoji: '🐱' },
  { id: 'pirate', label: 'Pirate', emoji: '🏴‍☠️' },
  { id: 'robot', label: 'Robot', emoji: '🤖' },
  { id: 'pumpkin', label: 'Halloween', emoji: '🎃' },
  { id: 'ninja', label: 'Ninja', emoji: '🥷' },
] as const

export type AvatarId = (typeof avatarOptions)[number]['id']
export type AvatarOption = (typeof avatarOptions)[number]

export const getAvatarOption = (id: AvatarId): AvatarOption | undefined =>
  avatarOptions.find((option) => option.id === id)
