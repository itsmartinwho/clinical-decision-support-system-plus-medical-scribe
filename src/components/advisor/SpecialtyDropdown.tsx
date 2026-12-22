'use client';

import React, { useState, useEffect } from 'react';
import { CaretDown as ChevronDown, Check, Stethoscope } from '@phosphor-icons/react';
import { cn } from '@/lib/utils';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { GuidelineUIService } from '@/services/guidelines/guidelineUIService';
import { SpecialtyCategory, Specialty } from '@/types/guidelines';

interface SpecialtyDropdownProps {
  selectedSpecialty: Specialty;
  onSpecialtyChange: (specialty: Specialty) => void;
  disabled?: boolean;
  className?: string;
}

export default function SpecialtyDropdown({
  selectedSpecialty,
  onSpecialtyChange,
  disabled = false,
  className
}: SpecialtyDropdownProps) {
  const [specialtyCategories, setSpecialtyCategories] = useState<SpecialtyCategory[]>([]);
  const [isOpen, setIsOpen] = useState(false);

  useEffect(() => {
    const loadSpecialties = async () => {
      try {
        const uiService = new GuidelineUIService();
        const categories = await uiService.getSpecialtyCategories();
        setSpecialtyCategories(categories);
      } catch (error) {
        console.error('Error loading specialty categories:', error);
        // Set default categories as fallback
        setSpecialtyCategories([
          { id: 'All', displayName: 'All Specialties', icon: '🏥', description: 'All clinical guidelines', guidelineCount: 0, color: '#6B7280' },
          { id: 'Primary Care', displayName: 'Primary Care', icon: '👩‍⚕️', description: 'General practice and family medicine', guidelineCount: 0, color: '#059669' },
          { id: 'Cardiology', displayName: 'Cardiology', icon: '❤️', description: 'Heart and cardiovascular system', guidelineCount: 0, color: '#DC2626' },
          { id: 'Oncology', displayName: 'Oncology', icon: '🎗️', description: 'Cancer diagnosis and treatment', guidelineCount: 0, color: '#7C3AED' },
        ]);
      }
    };

    loadSpecialties();
  }, []);

  const selectedCategory = specialtyCategories.find(cat => cat.id === selectedSpecialty);

  const handleSpecialtySelect = (specialty: Specialty) => {
    onSpecialtyChange(specialty);
    setIsOpen(false);
  };

  const label = selectedSpecialty === 'All' ? 'All specialties' : selectedCategory?.displayName ?? selectedSpecialty;

  return (
    <DropdownMenu open={isOpen} onOpenChange={setIsOpen}>
      <DropdownMenuTrigger asChild>
        <button
          type="button"
          disabled={disabled}
          aria-label={`Specialty: ${label}`}
          title={`Specialty: ${label}`}
          className={cn(
            "inline-flex h-10 min-w-10 items-center justify-center gap-1.5 rounded-full px-3 text-[0.8125rem] font-medium transition-colors disabled:opacity-50",
            selectedSpecialty === 'All' ? "text-ink-2 hover:bg-well" : "bg-iris-soft text-iris",
            className
          )}
        >
          <Stethoscope size={17} aria-hidden />
          <span className="hidden max-w-40 truncate md:inline">{label}</span>
          <ChevronDown size={12} className="hidden md:inline" aria-hidden />
        </button>
      </DropdownMenuTrigger>

      <DropdownMenuContent align="start" className="max-h-[50vh] w-64 overflow-y-auto rounded-2xl p-1.5">
        {specialtyCategories.map((category) => (
          <DropdownMenuItem
            key={category.id}
            onSelect={() => handleSpecialtySelect(category.id)}
            title={category.description}
            className="min-h-10 cursor-pointer gap-2 rounded-xl px-3 text-sm"
          >
            <span className="min-w-0 flex-1 truncate">{category.id === 'All' ? 'All specialties' : category.displayName}</span>
            {category.guidelineCount > 0 && <span className="text-xs tabular-nums text-ink-muted">{category.guidelineCount}</span>}
            <Check size={15} className={cn("shrink-0 text-iris", selectedSpecialty !== category.id && "invisible")} aria-hidden />
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
