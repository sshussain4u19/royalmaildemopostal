import { ShoppingCart, Menu } from 'lucide-react';

export default function Header() {
  return (
    <header className="bg-rm-red text-white">
      <div className="max-w-[1200px] mx-auto px-4 py-2 flex items-center justify-between">
        <div className="flex items-center gap-4">
          <div className="flex items-center gap-2">
            <div className="bg-white text-rm-red font-bold text-xs px-2 py-1 rounded">
              Royal Mail
            </div>
            <span className="text-white text-sm font-light tracking-wider">
              PARCEL<span className="font-bold">FORCE</span>
            </span>
            <span className="text-[10px] text-white/70 uppercase tracking-widest">
              Worldwide
            </span>
          </div>
        </div>
        <div className="flex items-center gap-4">
          <a href="#" className="text-sm hover:underline">Log in</a>
          <span className="text-white/50">|</span>
          <a href="#" className="text-sm hover:underline">Register</a>
          <button className="bg-white text-rm-red font-bold text-sm px-4 py-1.5 rounded flex items-center gap-1">
            <Menu size={16} />
            Menu
          </button>
        </div>
      </div>
      <div className="max-w-[1200px] mx-auto px-4 pb-2 flex items-center justify-between">
        <span className="text-white font-semibold text-sm">Send an item</span>
        <div className="flex items-center gap-1 text-sm">
          <ShoppingCart size={18} />
          <span className="bg-white text-rm-red rounded-full w-5 h-5 flex items-center justify-center text-xs font-bold">
            0
          </span>
          <span className="ml-1">£0.00</span>
        </div>
      </div>
    </header>
  );
}
