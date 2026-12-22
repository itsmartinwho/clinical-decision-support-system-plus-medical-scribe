'use client';

import React, { useState, useEffect } from 'react';
import { cn } from '@/lib/utils';
import { useModalManager } from '@/components/ui/modal-manager';
import { MinimizedModalData } from '@/types/modal';

interface MinimizedModalBarProps {
  className?: string;
}

/**
 * Component that displays minimized modals at the bottom of the screen
 */
export function MinimizedModalBar({ className }: MinimizedModalBarProps) {
  const { getMinimizedModals, restoreModal, subscribe } = useModalManager();
  const [minimizedModals, setMinimizedModals] = useState<MinimizedModalData[]>([]);

  // Subscribe to modal manager updates for immediate re-renders
  useEffect(() => {
    // Set initial state
    setMinimizedModals(getMinimizedModals());

    // Subscribe to updates - this ensures immediate re-renders when state changes
    const unsubscribe = subscribe(() => {
      setMinimizedModals(getMinimizedModals());
    });

    // Clean up subscription on unmount
    return unsubscribe;
  }, [subscribe, getMinimizedModals]);

  // Handle modal restore
  const handleRestoreModal = (modalId: string) => {
    restoreModal(modalId);
  };

  // Don't render anything if no minimized modals
  if (minimizedModals.length === 0) {
    return null;
  }

  return (
    <div
      className={cn(
        'minimized-modal-bar',
        'animate-in',
        className
      )}
      data-testid="minimized-modal-bar"
      role="toolbar"
      aria-label="Minimized modals"
    >
      {minimizedModals.map((modal) => {
        const Icon = modal.icon && typeof modal.icon !== 'string' && typeof (modal.icon as { render?: unknown }).render !== 'undefined' || typeof modal.icon === 'function'
          ? (modal.icon as React.ComponentType<{ className?: string }>) : null;
        return (
          <button key={modal.id} type="button" className="minimized-modal-item" onClick={() => handleRestoreModal(modal.id)} aria-label={`Restore ${modal.title}`} title={`Back to ${modal.title}`}>
            <span className="minimized-modal-icon" aria-hidden>{Icon ? <Icon className="h-full w-full" /> : typeof modal.icon === 'string' ? modal.icon : modal.title.charAt(0).toUpperCase()}</span>
            <span className="minimized-modal-title">{modal.title}</span>
          </button>
        );
      })}
    </div>
  );
}

/**
 * Hook to manage minimized modal bar visibility and state
 */
export function useMinimizedModalBar() {
  const { getMinimizedModals, restoreModal } = useModalManager();
  
  const getMinimizedCount = () => {
    return getMinimizedModals().length;
  };

  const restoreLastMinimized = () => {
    const modals = getMinimizedModals();
    if (modals.length > 0) {
      // Restore the most recently minimized (first in array)
      restoreModal(modals[0].id);
    }
  };

  const restoreAllMinimized = () => {
    const modals = getMinimizedModals();
    modals.forEach((modal) => {
      restoreModal(modal.id);
    });
  };

  return {
    getMinimizedCount,
    restoreLastMinimized,
    restoreAllMinimized,
    getMinimizedModals,
  };
} 