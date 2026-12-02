import { NavLink, useLocation } from "react-router-dom"

export const SidebarOptions = ({ to, icon, text, onClick, end = false, ativoEm }) => {
  const IconComponent = icon
  const { pathname } = useLocation()

  return (
    <NavLink to={to} end={end} onClick={onClick}>
      {({ isActive: ativoPelaRota }) => {
        // ativoEm: lista de rotas que também marcam o item (ex.: abas de uma área)
        const isActive = ativoPelaRota || Boolean(ativoEm?.some((rota) => pathname === rota || pathname.startsWith(`${rota}/`)))
        return (
        <div
          className={`relative flex items-center gap-2 p-2 text-base leading-6 font-normal cursor-pointer group ${isActive
            ? "bg-green-700 dark:bg-green-800 text-white rounded-xl"
            : "text-gray-700 hover:text-green-800 dark:text-slate-400 dark:hover:text-green-700 rounded-xl"
            }`}
        >
          <IconComponent />
          <p className="text-base leading-6 font-normal">{text}</p>

          <span
            className={`absolute left-0 bottom-0 h-0.5 w-full bg-green-700 dark:bg-green-800 origin-left ${isActive
              ? "scale-x-0"
              : "scale-x-0 group-hover:scale-x-100 transition-transform duration-300"
              }`}
          ></span>
        </div>
        )
      }}
    </NavLink>
  )
}