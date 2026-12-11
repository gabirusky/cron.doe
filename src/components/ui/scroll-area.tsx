import * as React from "react";
import { cn } from "@/lib/utils";

/**
 * Área com rolagem estilizada.
 * O projeto não inclui @radix-ui/react-scroll-area, então usamos um contêiner nativo.
 */
const ScrollArea = React.forwardRef<HTMLDivElement, React.HTMLAttributes<HTMLDivElement>>(
  ({ className, children, ...props }, ref) => (
    <div
      ref={ref}
      className={cn("relative overflow-y-auto overscroll-contain", className)}
      {...props}
    >
      {children}
    </div>
  ),
);
ScrollArea.displayName = "ScrollArea";

export { ScrollArea };
