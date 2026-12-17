import type { ReactNode } from 'react'
import { ShareButton } from './ShareButton.tsx'

type Props = { children: ReactNode; streak: number; shareText?: string }

export function Result({ children, streak, shareText }: Props) {
  return (
    <div className="result" role="status">
      <p>
        {children}
        {streak > 1 && ` ${streak} days in a row.`}
      </p>
      {shareText && <ShareButton text={shareText} />}
    </div>
  )
}
