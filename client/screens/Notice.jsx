import { useEffect, useRef } from 'react'
import { Mascot } from '../art/Mascot.jsx'
import { Button } from '../ui/Button.jsx'
import { Card } from '../ui/Card.jsx'
import { noticeText } from '../net/messages.js'

export function Notice({ notice, actions }) {
  const btn = useRef(null)
  useEffect(() => {
    btn.current?.focus()
  }, [])
  const text = noticeText(notice)
  return (
    <main className="screen center-screen">
      <Card className="status-card">
        <div className="status-art">
          <Mascot mood="wow" size={150} className="is-popping" />
        </div>
        <h1 className="status-title" role="status">
          {text}
        </h1>
        <Button ref={btn} variant="primary" size="lg" onClick={actions.home}>
          Ana sayfaya dön
        </Button>
      </Card>
    </main>
  )
}

export default Notice
