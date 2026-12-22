'use client';

import React, { useEffect, useRef } from 'react';
import { cn } from '@/lib/utils';
import { useModalDragAndMinimize } from '@/hooks/useModalDragAndMinimize';
import { ModalDragAndMinimizeConfig } from '@/types/modal';
import { X, Minus } from '@phosphor-icons/react';
import { IconButton } from '@/components/visit/parts';

/** A panel that is the whole screen, on the page's own ground. */
export const WORKSPACE = 'workspace flex flex-col overflow-hidden outline-none';

/** The slim bar over a workspace: what it is, and the ways out of it. */
export function WorkspaceBar({ id, title, onMinimize, onClose }: { id: string; title: string; onMinimize?: () => void; onClose?: () => void }) {
  return (
    <div className="shrink-0" data-testid="modal-title-bar">
      <div className="mx-auto flex h-14 w-full max-w-[1280px] items-center justify-between px-4 sm:px-6 lg:px-10">
        <h3 id={`${id}-title`} className="text-sm font-medium text-muted-foreground">{title}</h3>
        <div className="-mr-2 flex items-center gap-1">
          {onMinimize ? <IconButton label="Minimize modal" title="Minimize" onClick={onMinimize}><Minus size={18} /></IconButton> : null}
          {onClose ? <IconButton label="Close modal" title="Close" onClick={onClose}><X size={18} /></IconButton> : null}
        </div>
      </div>
    </div>
  );
}

interface DraggableModalWrapperProps {
  config: ModalDragAndMinimizeConfig;
  onClose?: () => void;
  showMinimizeButton?: boolean;
  showCloseButton?: boolean;
  allowDragging?: boolean;
  /** Fill the screen, as a page of its own, rather than float over it. */
  fill?: boolean;
  /** What the bar of a filling panel says; the title names it once minimised. */
  heading?: string;
  className?: string;
  children: React.ReactNode;
  'data-testid'?: string;
}

// Remove forwardRef to prevent ref composition conflicts
export const DraggableModalWrapper: React.FC<DraggableModalWrapperProps> = ({
  config, 
  onClose, 
  showMinimizeButton = true, 
  showCloseButton = true,
  allowDragging = true,
  fill = false,
  heading,
  className,
  children,
  'data-testid': testId,
  ...props 
}) => {
  const {
    isMinimized,
    isDragging,
    minimize,
    containerProps,
    dragHandleProps,
  } = useModalDragAndMinimize(config, allowDragging);

  // Opened, or restored: the keyboard starts inside it
  const fillRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (fill && !isMinimized && !fillRef.current?.contains(document.activeElement)) fillRef.current?.focus();
  }, [fill, isMinimized]);

  // Don't render if minimized
  if (isMinimized) {
    return null;
  }

  // Use position style from containerProps directly
  const positionStyle = containerProps.style;

  if (fill) {
    const { zIndex, opacity } = containerProps.style;
    return (
      <div {...containerProps} ref={fillRef} tabIndex={-1} aria-describedby={undefined} className={cn(WORKSPACE, className)} style={{ position: 'fixed', inset: 0, zIndex, opacity }} data-testid={testId}>
        <WorkspaceBar id={config.id} title={heading ?? config.title} onMinimize={showMinimizeButton ? minimize : undefined} onClose={showCloseButton ? onClose : undefined} />
        <div className="min-h-0 flex-1 overflow-y-auto">{children}</div>
      </div>
    );
  }

  return (
    <div 
      {...containerProps}
      className={cn(
        "draggable-modal-container modal-glass rounded-xl overflow-hidden flex flex-col",
        isDragging && "modal-dragging",
        className
      )}
      data-testid={testId}
      {...props}
      style={positionStyle}
    >
      {/* Title bar with drag handle */}
      <div 
        {...dragHandleProps}
        className={cn(
          "modal-title-bar flex items-center justify-between p-4 border-b border-border",
          allowDragging ? "cursor-move" : "cursor-default", // Make the entire title bar show move cursor only if dragging is allowed
          dragHandleProps.className
        )}
        data-testid="modal-title-bar"
      >
        {/* Title */}
        <div className="flex items-center gap-2">
          <h3 id={`${config.id}-title`} className="text-lg font-semibold pointer-events-none">
            {config.title}
          </h3>
        </div>
        
        {/* Buttons - positioned with higher z-index and pointer-events */}
        <div className="flex items-center gap-2 relative z-20">
          {showMinimizeButton && (
            <button
              onClick={(e) => {
                e.stopPropagation(); // Prevent triggering drag
                minimize();
              }}
              className="modal-minimize-btn pointer-events-auto"
              aria-label="Minimize modal"
              title="Minimize"
            >
              <Minus className="w-4 h-4" />
            </button>
          )}
          {showCloseButton && onClose && (
            <button
              onClick={(e) => {
                e.stopPropagation(); // Prevent triggering drag
                onClose();
              }}
              className="modal-minimize-btn pointer-events-auto"
              aria-label="Close modal"
              title="Close"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>

      {/* Modal content */}
      <div className="flex-1 overflow-auto">
        {children}
      </div>

      {/* Screen reader instructions */}
      <div id={`${config.id}-drag-instructions`} className="sr-only">
        Drag the title bar to move this modal. Press Control+M to minimize or Escape to close.
      </div>
    </div>
  );
};

DraggableModalWrapper.displayName = 'DraggableModalWrapper'; 