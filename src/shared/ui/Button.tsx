import type { ComponentPropsWithoutRef } from "react";

type Props = ComponentPropsWithoutRef<"button"> & {
  variant?: "primary" | "secondary";
};

export function Button({ variant = "primary", type = "button", className, ...props }: Props) {
  const classes = className ? `button ${variant} ${className}` : `button ${variant}`;

  return <button {...props} type={type} className={classes} />;
}
