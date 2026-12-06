'use client';

import React from 'react';
import Link from 'next/link';

export interface SidebarNavItem {
  id: string;
  label: string;
  badge?: number | string;
  href?: string;
}

interface WorkspaceSidebarProps {
  title: string;
  items: SidebarNavItem[];
  activeId: string;
  onSelect?: (id: string) => void;
  footerAction?: React.ReactNode;
  children: React.ReactNode;
}

export default function WorkspaceSidebar({
  title,
  items,
  activeId,
  onSelect,
  footerAction,
  children,
}: WorkspaceSidebarProps) {
  return (
    <div className="flex flex-col lg:flex-row gap-6 items-start">
      {/* Left Sidebar Navigation */}
      <aside className="w-full lg:w-60 shrink-0 bg-white border border-slate-200 rounded-2xl p-3 shadow-sm lg:sticky lg:top-24">
        <div className="px-3 py-2 mb-1 text-[11px] font-bold uppercase tracking-wider text-slate-400">
          {title}
        </div>
        <nav aria-label={title} className="flex lg:flex-col gap-1.5 overflow-x-auto pb-1 lg:pb-0">
          {items.map((item) => {
            const isActive = item.id === activeId;
            const classes = `flex items-center justify-between gap-2 px-3.5 py-2.5 rounded-xl text-sm font-medium whitespace-nowrap transition ${
              isActive
                ? 'bg-emerald-600 text-white font-semibold shadow-sm'
                : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
            }`;

            const content = (
              <>
                <span>{item.label}</span>
                {item.badge !== undefined && (
                  <span
                    className={`text-[11px] px-2 py-0.5 rounded-full font-bold ${
                      isActive
                        ? 'bg-white/20 text-white'
                        : 'bg-slate-100 text-slate-600'
                    }`}
                  >
                    {item.badge}
                  </span>
                )}
              </>
            );

            if (item.href) {
              return (
                <Link key={item.id} href={item.href} className={classes}>
                  {content}
                </Link>
              );
            }

            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelect?.(item.id)}
                className={`${classes} text-left w-full`}
              >
                {content}
              </button>
            );
          })}
        </nav>

        {footerAction && (
          <div className="mt-3 pt-3 border-t border-slate-200">
            {footerAction}
          </div>
        )}
      </aside>

      {/* Main Workspace Content */}
      <div className="flex-1 min-w-0 w-full space-y-6">
        {children}
      </div>
    </div>
  );
}
