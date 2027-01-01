import React from 'react';
import { Menu, Users } from 'lucide-react';
import { useUIStore } from '../../store/useUIStore';

interface MobileNavProps {
  title: string;
  subtitle?: string;
}

export const MobileNav: React.FC<MobileNavProps> = ({ title, subtitle }) => {
  const mobileDrawer = useUIStore((s) => s.mobileDrawer);
  const setMobileDrawer = useUIStore((s) => s.setMobileDrawer);

  return (
    <div className="md:hidden safe-top min-h-12 px-2.5 bg-hearth-sidebar border-b border-hearth-border flex items-center justify-between gap-2 shrink-0">
      <button
        type="button"
        onClick={() => setMobileDrawer(mobileDrawer === 'left' ? 'none' : 'left')}
        aria-label="Open communities and chats"
        className="p-2 rounded-lg text-hearth-muted hover:text-hearth-text hover:bg-hearth-hover"
      >
        <Menu className="w-5 h-5" />
      </button>
      <div className="min-w-0 flex-1 text-center">
        <div className="text-sm font-semibold truncate">{title}</div>
        {subtitle && <div className="text-[10px] text-hearth-muted truncate">{subtitle}</div>}
      </div>
      <button
        type="button"
        onClick={() => setMobileDrawer(mobileDrawer === 'right' ? 'none' : 'right')}
        aria-label="Open members and safety drawer"
        className="p-2 rounded-lg text-hearth-muted hover:text-hearth-text hover:bg-hearth-hover"
      >
        <Users className="w-5 h-5" />
      </button>
    </div>
  );
};
