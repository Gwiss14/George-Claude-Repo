import React from "react";
export default function Link({ href, children, ...rest }: React.AnchorHTMLAttributes<HTMLAnchorElement>) {
  return <a {...rest} href="#" onClick={(e) => e.preventDefault()} data-href={href}>{children}</a>;
}
