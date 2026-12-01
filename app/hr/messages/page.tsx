"use client"

import { useState, useMemo, Suspense } from "react"
import { HRLayout } from "@/components/hr-layout"
import { MessagingProvider, useMessagingContext } from "@/contexts/messaging-context"
import { MessagingLayout } from "@/components/messaging/MessagingLayout"
import { ConversationList } from "@/components/messaging/ConversationList"
import { ChatArea } from "@/components/messaging/ChatArea"
import { MessageSquare } from "lucide-react"

function HRInternalMessagesTab() {
  const {
    contacts,
    conversations,
    activeConversationId,
    messages,
    hasMore,
    loadingMessages,
    loadingConversations,
    searchQuery,
    sending,
    typingUsers,
    actions,
  } = useMessagingContext()

  const [mobileShowChat, setMobileShowChat] = useState(false)

  const activeConv = useMemo(
    () => conversations.find((c) => c.conversation_id === activeConversationId),
    [conversations, activeConversationId]
  )

  const activeContact = useMemo(() => {
    if (activeConv) return null
    return contacts.find((c) => {
      const conv = conversations.find((cv) => cv.other_user_id === c.user_id)
      return conv?.conversation_id === activeConversationId
    })
  }, [activeConv, contacts, conversations, activeConversationId])

  const otherUserName = activeConv?.other_user_name ?? activeContact?.name ?? ""
  const otherUserRole = activeConv?.other_user_role ?? activeContact?.role ?? "employee"
  const otherUserOnline = activeConv?.other_user_online ?? activeContact?.online_status ?? false

  const handleSelect = async (userId: string, conversationId?: string | null) => {
    await actions.openConversation(userId, conversationId)
    setMobileShowChat(true)
  }

  return (
    <MessagingLayout
      showChat={mobileShowChat}
      leftPanel={
        <ConversationList
          contacts={contacts}
          conversations={conversations}
          activeConversationId={activeConversationId}
          searchQuery={searchQuery}
          onSearchChange={actions.setSearchQuery}
          onSelect={handleSelect}
          loading={loadingConversations}
        />
      }
      rightPanel={
        <ChatArea
          conversationId={activeConversationId}
          otherUserName={otherUserName}
          otherUserRole={otherUserRole}
          otherUserOnline={otherUserOnline}
          messages={messages}
          hasMore={hasMore}
          loadingMessages={loadingMessages}
          sending={sending}
          typingUsers={typingUsers}
          onSend={actions.sendMessage}
          onLoadMore={actions.loadMoreMessages}
          onTyping={actions.sendTyping}
          onBack={() => setMobileShowChat(false)}
        />
      }
    />
  )
}

export default function HRMessagesPage() {
  return (
    <HRLayout noPadding>
      <MessagingProvider>
        <div className="flex flex-col h-full w-full overflow-hidden">
          <div className="flex items-center gap-2.5 px-5 py-3 border-b bg-background shrink-0">
            <MessageSquare className="h-4 w-4 text-primary" />
            <h1 className="text-sm font-semibold text-foreground tracking-tight">HR Team Messaging</h1>
          </div>
          <div className="flex-1 min-h-0 overflow-hidden">
            <Suspense fallback={<div className="p-8 text-center text-xs font-medium text-muted-foreground">Loading HR messages...</div>}>
              <HRInternalMessagesTab />
            </Suspense>
          </div>
        </div>
      </MessagingProvider>
    </HRLayout>
  )
}
