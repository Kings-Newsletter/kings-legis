import React from "react";
export default function Link({ href, scroll: _scroll, ...props }: React.AnchorHTMLAttributes<HTMLAnchorElement> & { href: string; scroll?: boolean }) {
  return <a href={href} {...props} />;
}
