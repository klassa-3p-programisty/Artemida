export type NotificationType = 'task' | 'review' | 'chat' | 'deadline' | 'note' | 'admin'
export interface Notification {
  id: number
  type: NotificationType
  recovery: boolean
  title: string
  text: string
  date: string
  isRead: boolean
  link: string | null
}
