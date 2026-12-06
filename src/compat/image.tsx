import React from "react";
export default function Image(props: React.ImgHTMLAttributes<HTMLImageElement> & { src: string; alt: string }) {
  return <img {...props} />;
}
