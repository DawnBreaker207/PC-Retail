import { Component, input, output, signal, effect, ChangeDetectionStrategy } from '@angular/core';
import { CommonModule } from '@angular/common';
import { DragDropModule, CdkDragDrop, moveItemInArray } from '@angular/cdk/drag-drop';
import {
  LucideAngularModule,
  Cpu,
  Layers,
  Zap,
  HardDrive,
  Monitor,
  Box,
  Fan,
  Keyboard,
  Mouse,
  Headphones,
  Pencil,
  Trash2,
  Plus,
  AlertCircle,
  MemoryStick,
  GripVertical,
  LucideIconData,
} from 'lucide-angular';
import { HlmButtonDirective } from '@shared/ui/button';
import { HlmBadgeDirective } from '@shared/ui/badge';
import { HlmTooltipDirective } from '@shared/ui/tooltip';
import {
  BuilderSlot,
  BuilderSelection,
  BuilderConflict,
  Sku,
  BuilderSlotType,
} from '@core/models/common.model';
import { CurrencyFormatPipe } from '@shared/pipes/currency-format.pipe';
import { ProductPickerModalComponent } from './product-picker-modal.component';

@Component({
  selector: 'app-slot-list',
  standalone: true,
  imports: [
    CommonModule,
    DragDropModule,
    LucideAngularModule,
    HlmButtonDirective,
    HlmBadgeDirective,
    HlmTooltipDirective,
    CurrencyFormatPipe,
    ProductPickerModalComponent,
  ],
  templateUrl: './slot-list.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrl: './slot-list.component.css',
})
export class SlotListComponent {
  slots = input<BuilderSlot[]>([]);
  selections = input<Map<string, BuilderSelection>>(new Map());
  conflicts = input<BuilderConflict[]>([]);

  selectSlot = output<BuilderSelection>();
  removeSlot = output<string>();

  showPicker = false;
  pickerSlotType: string | null = null;

  readonly PencilIcon = Pencil;
  readonly Trash2Icon = Trash2;
  readonly PlusIcon = Plus;
  readonly AlertCircleIcon = AlertCircle;
  readonly GripVerticalIcon = GripVertical;

  orderedSlots = signal<BuilderSlot[]>([]);

  constructor() {
    effect(() => {
      this.orderedSlots.set([...this.slots()]);
    });
  }

  onSlotReorder(event: CdkDragDrop<BuilderSlot[]>) {
    const items = [...this.orderedSlots()];
    moveItemInArray(items, event.previousIndex, event.currentIndex);
    this.orderedSlots.set(items);
  }

  private iconMap: Record<string, LucideIconData> = {
    CPU: Cpu,
    MAINBOARD: Layers,
    RAM: MemoryStick,
    VGA: Monitor,
    PSU: Zap,
    CASE: Box,
    STORAGE: HardDrive,
    COOLER: Fan,
    MONITOR: Monitor,
    KEYBOARD: Keyboard,
    MOUSE: Mouse,
    HEADPHONE: Headphones,
  };

  getSlotIcon(slotType: string): LucideIconData {
    return this.iconMap[slotType.toUpperCase()] || Cpu;
  }

  getConflict(slotType: string): BuilderConflict | undefined {
    return this.conflicts().find((c) => c.slotType === slotType);
  }

  getSelection(slotType: string): BuilderSelection | undefined {
    return this.selections().get(slotType);
  }

  openPicker(slotType: string) {
    this.pickerSlotType = slotType;
    this.showPicker = true;
  }

  closePicker() {
    this.showPicker = false;
    this.pickerSlotType = null;
  }

  onProductPicked(sku: Sku) {
    if (this.pickerSlotType) {
      this.selectSlot.emit({
        slotType: this.pickerSlotType as BuilderSlotType,
        slotName: this.slots().find((s) => s.slotType === this.pickerSlotType)?.slotName ?? '',
        sku,
      });
      this.closePicker();
    }
  }

  confirmRemove(slotType: string) {
    this.removeSlot.emit(slotType);
  }
}
