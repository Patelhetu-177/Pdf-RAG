"use client";

import { useState, useRef, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { UserAvatar } from "./user-avatar";
import { BotAvatar } from "./bot-avatar";
import { cn } from "@/lib/utils";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";

interface Doc {
  pageContent?: string;
  metadata?: {
    loc?: {
      pageNumber?: number;
    };
    source?: string;
  };
}

interface IMessage {
  id?: string;
  role: "assistant" | "user";
  content?: string;
  documents?: Doc[];
  isLoading?: boolean;
  isError?: boolean;
}

export const ChatMessage = ({ message }: { message: IMessage }) => {
  const { role, content, isLoading, isError } = message;

  return (
    <div
      className={cn(
        "group flex items-start gap-x-3 py-3 w-full",
        role === "user" && "justify-end"
      )}
    >
      {role === "assistant" && !isLoading && <BotAvatar src="" />}
      <div
        className={cn(
          "rounded-md px-4 py-2 text-sm shadow-md max-w-sm prose dark:prose-invert",
          role === "user"
            ? "bg-primary/10"
            : "bg-neutral-200 dark:bg-neutral-700",
          isError && "bg-red-200 dark:bg-red-800 text-red-100"
        )}
      >
        {isLoading ? (
          <span className="text-xs opacity-60">Thinking...</span>
        ) : (
          <div className="prose-sm">
            <ReactMarkdown
              remarkPlugins={[remarkGfm]}
              components={{
                pre: ({ children }) => (
                  <pre className="overflow-x-auto my-2 bg-gray-800 text-white p-2 rounded-md">
                    {children}
                  </pre>
                ),
                code: ({ children }) => (
                  <code className="bg-gray-200 dark:bg-gray-700 px-1 rounded text-sm">
                    {children}
                  </code>
                ),
              }}
            >
              {content || ""}
            </ReactMarkdown>
          </div>
        )}
      </div>
      {role === "user" && <UserAvatar />}
    </div>
  );
};

export const ChatMessages = ({
  messages,
  isLoading,
}: {
  messages: IMessage[];
  isLoading: boolean;
}) => {
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    scrollRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, isLoading]);

  return (
    <div className="flex-1 overflow-auto pr-4">
      {messages.map((msg, i) => (
        <ChatMessage key={msg.id || i} message={msg} />
      ))}
      {isLoading && (
        <ChatMessage message={{ role: "assistant", isLoading: true }} />
      )}
      <div ref={scrollRef} />
    </div>
  );
};

const ChatComponent: React.FC = () => {
  const [message, setMessage] = useState<string>("");
  const [messages, setMessages] = useState<IMessage[]>([]);
  const [isLoading, setIsLoading] = useState(false);

  const handleSendChatMessage = async () => {
    const userMsg: IMessage = { role: "user", content: message };
    setMessages((prev) => [...prev, userMsg]);
    setMessage("");
    setIsLoading(true);

    try {
      const res = await fetch(
        `http://localhost:8000/chat?message=${encodeURIComponent(message)}`
      );
      const data = await res.json();

      const aiMsg: IMessage = {
        role: "assistant",
        content: data?.message,
        documents: data?.docs,
      };

      setMessages((prev) => [...prev, aiMsg]);
    } catch (err) {
      setMessages((prev) => [
        ...prev,
        {
          role: "assistant",
          content: "⚠️ Error fetching response.",
          isError: true,
        },
      ]);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="flex flex-col h-screen p-4">
      {/* Chat messages container with padding at bottom */}
      <div className="flex-1 overflow-auto pr-4 pb-24">
        <ChatMessages messages={messages} isLoading={isLoading} />
      </div>

      {/* Bottom Input Bar shifted right by 30% */}
      <div className="fixed bottom-4 left-[30%] right-0 px-4 flex gap-2">
        <Input
          value={message}
          onChange={(e) => setMessage(e.target.value)}
          placeholder="Type your message here..."
          onKeyDown={(e) => e.key === "Enter" && handleSendChatMessage()}
        />
        <Button onClick={handleSendChatMessage} disabled={!message.trim()}>
          Send
        </Button>
      </div>
    </div>
  );
};

export default ChatComponent;
