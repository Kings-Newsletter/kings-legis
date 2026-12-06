import { useEffect, useState } from "react";
export function usePathname() {
  const [path, setPath] = useState(typeof window === "undefined" ? "/" : window.location.pathname);
  useEffect(() => {
    const update = () => setPath(window.location.pathname);
    window.addEventListener("popstate", update);
    return () => window.removeEventListener("popstate", update);
  }, []);
  return path;
}
export function notFound(): never { throw Object.assign(new Error("Not found"), { status: 404 }); }
export function permanentRedirect(destination: string): never { throw Object.assign(new Error("Redirect"), { status: 308, destination }); }
