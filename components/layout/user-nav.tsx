"use client";

import { LogOut } from "lucide-react";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { initials } from "@/utils/text";

export type NavUser = { name: string; email: string };

// The avatar in the top bar and the menu behind it: who is signed in, and sign out.
const UserNav = ({
  user,
  onSignOut,
}: {
  user: NavUser | null;
  onSignOut: () => void;
}) => (
  <DropdownMenu>
    <DropdownMenuTrigger
      render={
        <Button
          variant="ghost"
          size="icon"
          className="rounded-full"
          aria-label="User menu"
        />
      }
    >
      <Avatar>
        <AvatarFallback className="text-xs font-bold">
          {user ? initials(user.name) : ""}
        </AvatarFallback>
      </Avatar>
    </DropdownMenuTrigger>
    <DropdownMenuContent align="end" className="min-w-56">
      <DropdownMenuGroup>
        <DropdownMenuLabel className="flex flex-col">
          <span className="text-sm font-semibold text-foreground">
            {user?.name}
          </span>
          <span className="font-normal">{user?.email}</span>
        </DropdownMenuLabel>
      </DropdownMenuGroup>
      <DropdownMenuSeparator />
      <DropdownMenuItem onClick={onSignOut}>
        <LogOut /> Sign out
      </DropdownMenuItem>
    </DropdownMenuContent>
  </DropdownMenu>
);

export default UserNav;
