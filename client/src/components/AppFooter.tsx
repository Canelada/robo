'use client';

type AppFooterProps = {
  withSidebar?: boolean;
};

export default function AppFooter({ withSidebar = false }: AppFooterProps) {
  return (
    <footer
      className={`fixed bottom-0 right-0 z-40 border-t border-slate-200 bg-white/95 px-4 py-3 text-xs text-slate-500 shadow-sm backdrop-blur ${
        withSidebar ? 'left-0 lg:left-64' : 'left-0'
      }`}
    >
      <div className="flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between">
        <span>ROBO v1.0</span>
        <span>© 2025 ROBO</span>
      </div>
    </footer>
  );
}
