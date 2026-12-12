import { Building2, GraduationCap, NotebookPen, School } from "lucide-react";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import type { InstitutionType } from "@/lib/tenants/types";
import { cn } from "@/lib/utils";

// The icon shown when an institution has no logo, by its type.
const ICONS = {
  school: School,
  college: GraduationCap,
  coaching: NotebookPen,
  other: Building2,
};

type InstitutionAvatarProps = {
  type: InstitutionType;
  src?: string | null; // the logo; without it the icon of the type shows
  alt?: string;
  className?: string; // size and corners, for example "size-18 rounded-xl after:rounded-xl"
};

// The logo of an institution, or the icon of its type (school, college, coaching, other) as default.
const InstitutionAvatar = ({
  type,
  src,
  alt = "Institution logo",
  className,
}: InstitutionAvatarProps) => {
  const Icon = ICONS[type];
  return (
    <Avatar className={cn("rounded-lg after:rounded-lg", className)}>
      {src && (
        <AvatarImage
          src={src}
          alt={alt}
          className="rounded-[inherit] object-contain"
        />
      )}
      <AvatarFallback className="rounded-[inherit]">
        <Icon className="size-1/2" />
      </AvatarFallback>
    </Avatar>
  );
};

export default InstitutionAvatar;
