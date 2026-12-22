'use client';

import * as React from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import Mark from '@/components/brand/Mark';
import AccountMenu from '@/components/layout/AccountMenu';
import { NAV_ITEMS, isActive } from '@/components/layout/navItems';
import { PRODUCT_NAME } from '@/lib/brand';
import { cn } from '@/lib/utils';

// The navigation on wide screens: a slim rail of glass, an icon and one word
// each. It sets --actual-sidebar-width, which fixed panels start from.
export default function GlassSidebar() {
  const pathname = usePathname() ?? '/';

  React.useEffect(() => {
    const root = document.documentElement;
    const lg = window.matchMedia('(min-width: 1024px)');
    const apply = () => root.style.setProperty('--actual-sidebar-width', lg.matches ? '6rem' : '0rem');
    apply();
    lg.addEventListener('change', apply);
    return () => lg.removeEventListener('change', apply);
  }, []);

  return (
    <aside className="hidden w-24 shrink-0 p-2.5 pr-0 lg:block">
      <div className="glass-pane flex h-full flex-col items-center rounded-[1.75rem] py-5">
        <Link href="/" aria-label={PRODUCT_NAME} title={PRODUCT_NAME} className="mb-7 inline-flex h-10 w-10 items-center justify-center rounded-full text-iris">
          <Mark size={26} />
        </Link>
        <nav aria-label="Main">
          <ul className="flex flex-col gap-1.5">
            {NAV_ITEMS.map(({ href, label, icon: Icon }) => {
              const active = isActive(pathname, href);
              return (
                <li key={href}>
                  <Link
                    href={href}
                    aria-current={active ? 'page' : undefined}
                    className={cn('group flex w-[4.5rem] flex-col items-center gap-1 rounded-2xl py-1.5 text-xs font-medium transition-colors', active ? 'text-ink' : 'text-muted-foreground hover:text-ink')}
                  >
                    <span className={cn('inline-flex h-9 w-12 items-center justify-center rounded-full transition-colors', active ? 'bg-ink text-white' : 'group-hover:bg-iris/10')}>
                      <Icon size={20} weight={active ? 'fill' : 'regular'} aria-hidden />
                    </span>
                    {label}
                  </Link>
                </li>
              );
            })}
          </ul>
        </nav>
        <div className="mt-auto"><AccountMenu side="right" align="end" /></div>
      </div>
    </aside>
  );
}
