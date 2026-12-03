import { Link } from "react-router-dom";

/** Link de conteúdo do site: rota interna, âncora ou endereço externo (nova aba). */
export function LinkSite({ href, children, ...props }) {
  if (!href) return null;
  if (href.startsWith("/")) return <Link to={href} {...props}>{children}</Link>;
  if (href.startsWith("https://")) return <a href={href} target="_blank" rel="noopener noreferrer" {...props}>{children}</a>;
  return <a href={href} {...props}>{children}</a>;
}
