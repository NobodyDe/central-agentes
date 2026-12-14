import { cn } from "cn";
import { BotIcon } from "lucide-react";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { agentInitials } from "../agent-avatars";

type AgentAvatarProps = {
  name: string;
  avatarUrl: string | null;
  className?: string;
  imageClassName?: string;
  fallbackIcon?: boolean;
};

export function AgentAvatar({
  name,
  avatarUrl,
  className,
  imageClassName,
  fallbackIcon = false,
}: AgentAvatarProps) {
  return (
    <Avatar className={cn("size-10 bg-muted/60", className)}>
      {avatarUrl && (
        <AvatarImage
          src={avatarUrl}
          alt={`Foto do agente ${name}`}
          className={cn("object-contain p-0.5", imageClassName)}
        />
      )}
      <AvatarFallback className="bg-muted font-medium text-muted-foreground">
        {fallbackIcon ? <BotIcon className="size-5" /> : agentInitials(name)}
      </AvatarFallback>
    </Avatar>
  );
}
