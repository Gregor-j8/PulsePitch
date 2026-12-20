import { useState } from 'react'
import { Inbox as InboxIcon, MessageSquare, Trophy } from 'lucide-react'
import { Messages } from './Messages'
import { MatchRequest } from './MatchRequest'
import { Card, PageHeader, TabItem, Tabs } from '../ui'
import { UserProfileDTO } from '../../types'

interface InboxProps {
  loggedInUser: UserProfileDTO;
}

type InboxTab = 'messages' | 'match-requests'

const INBOX_TABS: TabItem<InboxTab>[] = [
  { key: 'messages', label: 'Messages', icon: MessageSquare },
  { key: 'match-requests', label: 'Match requests', icon: Trophy },
]

export const Inbox = ({ loggedInUser }: InboxProps) => {
  const [activeTab, setActiveTab] = useState<InboxTab>('messages')
  return (
    <>
      <PageHeader title="Inbox" subtitle="Conversations and match invitations" icon={InboxIcon}>
        <Tabs items={INBOX_TABS} activeKey={activeTab} onChange={setActiveTab} ariaLabel="Inbox sections" />
      </PageHeader>
      <Card>
        {activeTab === 'messages' && <Messages loggedInUser={loggedInUser} />}
        {activeTab === 'match-requests' && <MatchRequest loggedInUser={loggedInUser} />}
      </Card>
    </>
  )
}
