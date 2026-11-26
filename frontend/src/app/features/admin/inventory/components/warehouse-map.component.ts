import {
  Component,
  signal,
  computed,
  inject,
  OnInit,
  OnDestroy,
  ChangeDetectionStrategy,
} from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { DragDropModule, CdkDragDrop } from '@angular/cdk/drag-drop';
import { HlmButtonDirective } from '@shared/ui/button';
import { HlmInputDirective } from '@shared/ui/input';
import { HlmSelectDirective } from '@shared/ui/select';
import { HlmBadgeDirective } from '@shared/ui/badge';
import {
  HlmDialogOverlayDirective,
  HlmDialogContentDirective,
  HlmDialogHeaderDirective,
  HlmDialogTitleDirective,
  HlmDialogDescriptionDirective,
  HlmDialogFooterDirective,
} from '@shared/ui/dialog';
import {
  HlmSheetOverlayDirective,
  HlmSheetContentDirective,
  HlmSheetHeaderDirective,
  HlmSheetTitleDirective,
  HlmSheetDescriptionDirective,
  HlmSheetFooterDirective,
} from '@shared/ui/sheet';
import { HlmProgressComponent } from '@shared/ui/progress';
import { ToastService } from '@core/services/toast.service';
import {
  WarehouseMapService,
  ZoneItem,
  ShelfItem,
  BinItem,
  ProductInBin,
} from '../services/warehouse-map.service';
import {
  LucideAngularModule,
  Warehouse,
  Layers,
  Search,
  Move,
  DoorOpen,
  Info,
  CheckCircle2,
  AlertTriangle,
  RotateCcw,
  Sparkles,
  Package,
  Boxes,
  Barcode,
  SlidersHorizontal,
  X,
  ExternalLink,
  Settings2,
  Plus,
  Minus,
  Undo2,
  ArrowLeft,
  GripVertical,
  ChevronRight,
  ChevronDown,
  Trash2,
  Clock,
  ArrowRight,
  Loader2,
} from 'lucide-angular';

export type { ProductInBin, BinItem, ShelfItem, ZoneItem };

@Component({
  selector: 'app-warehouse-map',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    DragDropModule,
    HlmButtonDirective,
    HlmInputDirective,
    HlmSelectDirective,
    HlmBadgeDirective,
    HlmDialogOverlayDirective,
    HlmDialogContentDirective,
    HlmDialogHeaderDirective,
    HlmDialogTitleDirective,
    HlmDialogDescriptionDirective,
    HlmDialogFooterDirective,
    HlmSheetOverlayDirective,
    HlmSheetContentDirective,
    HlmSheetHeaderDirective,
    HlmSheetTitleDirective,
    HlmSheetDescriptionDirective,
    HlmSheetFooterDirective,
    HlmProgressComponent,
    LucideAngularModule,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './warehouse-map.component.html',
})
export class WarehouseMapComponent implements OnInit, OnDestroy {
  private toast = inject(ToastService);
  private mapService = inject(WarehouseMapService);

  readonly Warehouse = Warehouse;
  readonly Layers = Layers;
  readonly Search = Search;
  readonly Move = Move;
  readonly DoorOpen = DoorOpen;
  readonly Info = Info;
  readonly CheckCircle2 = CheckCircle2;
  readonly AlertTriangle = AlertTriangle;
  readonly RotateCcw = RotateCcw;
  readonly Sparkles = Sparkles;
  readonly Package = Package;
  readonly Boxes = Boxes;
  readonly Barcode = Barcode;
  readonly SlidersHorizontal = SlidersHorizontal;
  readonly X = X;
  readonly ExternalLink = ExternalLink;
  readonly Settings2 = Settings2;
  readonly Plus = Plus;
  readonly Minus = Minus;
  readonly Undo2 = Undo2;
  readonly ArrowLeft = ArrowLeft;
  readonly GripVertical = GripVertical;
  readonly ChevronRight = ChevronRight;
  readonly ChevronDown = ChevronDown;
  readonly Trash2 = Trash2;
  readonly Clock = Clock;
  readonly ArrowRight = ArrowRight;
  readonly Loader2 = Loader2;

  // View & Mode State
  viewMode = signal<'zone' | 'overview'>('zone');
  managingMode = signal<boolean>(false);
  selectedZoneCode = signal<string>('A');
  zoomedShelf = signal<{ zoneCode: string; shelfCode: string } | null>(null);
  loading = signal<boolean>(true);
  saving = signal<boolean>(false);

  // Filter & Search
  filterStatus = signal<'all' | 'empty' | 'stocked' | 'full'>('all');
  searchQuery = signal<string>('');

  // Core Warehouse State (backed by PostgreSQL dawn_inventory_db)
  zones = signal<ZoneItem[]>([]);

  // Drawer detail state
  drawerVisible = signal<boolean>(false);
  selectedBin = signal<BinItem | null>(null);
  editingCapacity = signal<number>(10);
  expandedProductKeys = signal<Set<string>>(new Set());

  // Relocation Modal State (With Countdown Timer 20s)
  relocateModalVisible = signal<boolean>(false);
  relocateSource = signal<BinItem | null>(null);
  relocateTarget = signal<BinItem | null>(null);
  relocateQuantity = signal<number>(1);
  relocateCountdown = signal<number>(20);
  private countdownTimer: ReturnType<typeof setInterval> | null = null;

  ngOnInit(): void {
    this.loadMap();
  }

  ngOnDestroy(): void {
    this.clearCountdown();
  }

  loadMap(): void {
    this.loading.set(true);
    this.mapService.getMap().subscribe({
      next: (zones) => {
        this.zones.set(zones);
        if (zones.length > 0 && !zones.some((z) => z.zoneCode === this.selectedZoneCode())) {
          this.selectedZoneCode.set(zones[0].zoneCode);
        }
        this.loading.set(false);
      },
      error: () => {
        this.loading.set(false);
        this.toast.error('Không thể tải sơ đồ kho từ máy chủ.');
      },
    });
  }

  // Computed metrics
  allBins = computed(() => this.zones().flatMap((z) => z.shelves.flatMap((s) => s.bins)));
  totalBinsCount = computed(() => this.allBins().length);
  emptyBinsCount = computed(() => this.allBins().filter((b) => b.productCount === 0).length);
  fullBinsCount = computed(() => this.allBins().filter((b) => b.productCount >= b.maxCapacity).length);
  totalProductsCount = computed(() => this.allBins().reduce((sum, b) => sum + b.productCount, 0));
  overallCapacityPercent = computed(() => {
    const totalMax = this.allBins().reduce((sum, b) => sum + b.maxCapacity, 0);
    return totalMax > 0 ? Math.round((this.totalProductsCount() / totalMax) * 100) : 0;
  });

  matchedBins = computed(() => {
    const q = this.searchQuery().trim().toLowerCase();
    if (!q) return [];
    return this.allBins().filter((b) => this.binMatchesQuery(b, q));
  });

  activeZone = computed(() => {
    return this.zones().find((z) => z.zoneCode === this.selectedZoneCode()) || this.zones()[0] || null;
  });

  activeZoomedShelf = computed(() => {
    const target = this.zoomedShelf();
    if (!target) return null;
    const zone = this.zones().find((z) => z.zoneCode === target.zoneCode);
    if (!zone) return null;
    const shelf = zone.shelves.find((s) => s.shelfCode === target.shelfCode);
    return shelf ? { zone, shelf } : null;
  });

  filteredZones = computed(() => {
    if (this.viewMode() === 'zone') {
      const az = this.activeZone();
      return az ? [az] : [];
    }
    return this.zones();
  });

  onSearchChange(val: string): void {
    this.searchQuery.set(val);
    const q = val.trim().toLowerCase();
    if (!q) return;

    const firstMatch = this.allBins().find((b) => this.binMatchesQuery(b, q));
    if (!firstMatch) return;

    // Auto-jump to matching zone when in zone view
    if (this.viewMode() === 'zone' && firstMatch.zoneCode !== this.selectedZoneCode()) {
      this.selectedZoneCode.set(firstMatch.zoneCode);
    }

    // Smooth scroll to highlighted bin
    setTimeout(() => {
      const el = document.getElementById('bin-' + firstMatch.id);
      el?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }, 60);
  }

  switchView(mode: 'zone' | 'overview'): void {
    this.viewMode.set(mode);
    this.zoomedShelf.set(null);
  }

  openShelfZoom(zoneCode: string, shelfCode: string): void {
    this.zoomedShelf.set({ zoneCode, shelfCode });
  }

  closeShelfZoom(): void {
    this.zoomedShelf.set(null);
  }

  toggleManagingMode(): void {
    const next = !this.managingMode();
    this.managingMode.set(next);
    if (next) {
      this.toast.info(
        'Đã bật chế độ Quản lý vị trí: Kéo-thả giữa các ô/kệ để điều chuyển, hoặc thêm/ẩn ô kệ.',
      );
    } else {
      this.toast.success('Đã hoàn tất cấu hình vị trí kho.');
    }
  }

  toggleProductExpand(key: string): void {
    this.expandedProductKeys.update((set) => {
      const next = new Set(set);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  }

  isBinVisible(bin: BinItem): boolean {
    const filter = this.filterStatus();
    if (filter === 'empty' && bin.productCount > 0) return false;
    if (filter === 'stocked' && (bin.productCount === 0 || bin.productCount >= bin.maxCapacity)) return false;
    if (filter === 'full' && bin.productCount < bin.maxCapacity) return false;
    return true;
  }

  isBinHighlighted(bin: BinItem): boolean {
    const q = this.searchQuery().trim().toLowerCase();
    return q ? this.binMatchesQuery(bin, q) : false;
  }

  private binMatchesQuery(bin: BinItem, q: string): boolean {
    if (bin.fullCode.toLowerCase().includes(q) || bin.binCode.toLowerCase().includes(q)) return true;
    return bin.products.some(
      (p) =>
        p.name.toLowerCase().includes(q) ||
        p.skuCode.toLowerCase().includes(q) ||
        p.serials.some((s) => s.toLowerCase().includes(q)),
    );
  }

  getFillLevel(bin: BinItem): 'empty' | 'low' | 'medium' | 'full' {
    if (bin.productCount === 0) return 'empty';
    const pct = bin.productCount / bin.maxCapacity;
    if (pct < 0.5) return 'low';
    if (pct < 0.9) return 'medium';
    return 'full';
  }

  getBinBgClass(bin: BinItem): string {
    if (!bin.isActive) {
      return 'bg-slate-100 dark:bg-slate-900/60 border border-red-300 dark:border-red-900/60 opacity-40 saturate-0 ring-1 ring-red-400/40 text-muted';
    }
    switch (this.getFillLevel(bin)) {
      case 'empty':
        return 'bg-bg/60 dark:bg-bg-dark/60 border border-dashed border-border dark:border-border-dark text-muted hover:border-primary/50';
      case 'low':
        return 'bg-blue-50/90 dark:bg-blue-950/40 border border-blue-300 dark:border-blue-800 text-blue-950 dark:text-blue-100 hover:border-blue-500';
      case 'medium':
        return 'bg-amber-50/90 dark:bg-amber-950/40 border-2 border-amber-400 dark:border-amber-700 text-amber-950 dark:text-amber-100 hover:border-amber-500';
      case 'full':
        return 'bg-rose-500 border-2 border-rose-600 text-white font-semibold hover:border-rose-700 shadow-xs';
    }
  }

  getCapacityPercent(bin: BinItem): number {
    return bin.maxCapacity > 0 ? Math.min(100, Math.round((bin.productCount / bin.maxCapacity) * 100)) : 0;
  }

  getZoneMatchCount(zone: ZoneItem): number {
    const q = this.searchQuery().trim().toLowerCase();
    if (!q) return 0;
    return zone.shelves.flatMap((s) => s.bins).filter((b) => this.binMatchesQuery(b, q)).length;
  }

  getBinTooltip(bin: BinItem): string {
    const base = `${bin.fullCode} • ${bin.productCount}/${bin.maxCapacity} (${this.getCapacityPercent(bin)}%)`;
    if (bin.products.length === 0) return `${base} — Trống`;
    return `${base}\n${bin.products.map((p) => `${p.skuCode}: ${p.quantity}`).join(', ')}`;
  }

  openBinDetail(bin: BinItem): void {
    this.selectedBin.set(bin);
    this.editingCapacity.set(bin.maxCapacity);
    this.expandedProductKeys.set(new Set());
    this.drawerVisible.set(true);
  }

  closeDrawer(): void {
    this.drawerVisible.set(false);
    this.selectedBin.set(null);
  }

  saveCapacity(): void {
    const bin = this.selectedBin();
    if (!bin) return;
    const newCap = Number(this.editingCapacity());
    if (newCap < bin.productCount) {
      this.toast.error(
        `Sức chứa tối đa (${newCap}) không được nhỏ hơn số lượng hiện có (${bin.productCount})!`,
      );
      return;
    }

    this.saving.set(true);
    this.mapService.updateBin(bin.id, { maxCapacity: newCap }).subscribe({
      next: (updated) => {
        this.updateBinProperty(bin.id, updated);
        this.saving.set(false);
        this.toast.success(`Đã cập nhật sức chứa ô ${bin.fullCode} thành ${newCap} đơn vị!`);
      },
      error: (err) => {
        this.saving.set(false);
        this.toast.error(err?.error?.message || 'Cập nhật sức chứa thất bại.');
      },
    });
  }

  autoAddShelf(zoneCode: string): void {
    this.mapService.addShelf(zoneCode).subscribe({
      next: (newShelf) => {
        this.zones.update((zones) =>
          zones.map((z) => (z.zoneCode === zoneCode ? { ...z, shelves: [...z.shelves, newShelf] } : z)),
        );
        this.toast.success(`Đã thêm Kệ ${newShelf.shelfCode} vào Phân khu ${zoneCode}!`);
      },
      error: (err) => this.toast.error(err?.error?.message || 'Không thể thêm kệ mới.'),
    });
  }

  autoAddBin(zoneCode: string, shelfCode: string): void {
    this.mapService.addBin(zoneCode, shelfCode).subscribe({
      next: (newBin) => {
        this.zones.update((zones) =>
          zones.map((z) =>
            z.zoneCode !== zoneCode
              ? z
              : {
                  ...z,
                  shelves: z.shelves.map((s) =>
                    s.shelfCode === shelfCode ? { ...s, bins: [...s.bins, newBin] } : s,
                  ),
                },
          ),
        );
        this.toast.success(`Đã thêm Ô ${newBin.binCode} vào Kệ ${shelfCode} (Khu ${zoneCode})!`);
      },
      error: (err) => this.toast.error(err?.error?.message || 'Không thể thêm ô mới.'),
    });
  }

  deactivateBin(bin: BinItem): void {
    if (bin.productCount > 0) {
      this.toast.warning(`Ô ${bin.fullCode} đang chứa hàng hóa, không thể vô hiệu hóa!`);
      return;
    }
    this.mapService.updateBin(bin.id, { isActive: false }).subscribe({
      next: () => {
        this.updateBinProperty(bin.id, { isActive: false });
        this.toast.info(`Đã ngưng hoạt động vị trí ${bin.fullCode}.`);
      },
      error: (err) => this.toast.error(err?.error?.message || 'Không thể ngưng hoạt động ô.'),
    });
  }

  reactivateBin(bin: BinItem): void {
    this.mapService.updateBin(bin.id, { isActive: true }).subscribe({
      next: () => {
        this.updateBinProperty(bin.id, { isActive: true });
        this.toast.success(`Đã kích hoạt lại vị trí ${bin.fullCode}.`);
      },
      error: (err) => this.toast.error(err?.error?.message || 'Không thể kích hoạt lại ô.'),
    });
  }

  deleteBin(bin: BinItem): void {
    if (bin.productCount > 0) {
      this.toast.error(`Không thể xóa ô ${bin.fullCode} vì vẫn còn ${bin.productCount} sản phẩm.`);
      return;
    }
    this.mapService.deleteBin(bin.id).subscribe({
      next: () => {
        this.zones.update((zones) =>
          zones.map((z) => ({
            ...z,
            shelves: z.shelves.map((s) => ({
              ...s,
              bins: s.bins.filter((b) => b.id !== bin.id),
            })),
          })),
        );
        this.toast.success(`Đã xóa ô vị trí ${bin.fullCode}.`);
      },
      error: (err) => this.toast.error(err?.error?.message || 'Không thể xóa ô.'),
    });
  }

  handleAddZone(): void {
    const currentCodes = this.zones().map((z) => z.zoneCode);
    const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
    const nextChar = alphabet.split('').find((ch) => !currentCodes.includes(ch));
    if (!nextChar) {
      this.toast.warning('Đã đạt tối đa 26 phân khu (A-Z).');
      return;
    }

    this.mapService
      .addZone({
        zoneCode: nextChar,
        zoneName: `Khu ${nextChar} — Thiết bị mạng & Phụ kiện`,
        category: 'Network & Accessories',
        description: 'Phân khu bổ sung quản lý thiết bị ngoại vi và switch router',
      })
      .subscribe({
        next: (newZone) => {
          this.zones.update((list) => [...list, newZone]);
          this.selectedZoneCode.set(newZone.zoneCode);
          this.toast.success(`Đã tạo mới Phân khu ${newZone.zoneCode} thành công!`);
        },
        error: (err) => this.toast.error(err?.error?.message || 'Không thể tạo phân khu.'),
      });
  }

  deleteZone(zoneCode: string): void {
    const zone = this.zones().find((z) => z.zoneCode === zoneCode);
    if (!zone) return;
    const hasProducts = zone.shelves.some((s) => s.bins.some((b) => b.productCount > 0));
    if (hasProducts) {
      this.toast.error(`Không thể xóa Khu ${zoneCode} vì vẫn còn hàng tồn kho bên trong!`);
      return;
    }
    this.mapService.deleteZone(zoneCode).subscribe({
      next: () => {
        this.zones.update((list) => list.filter((z) => z.zoneCode !== zoneCode));
        const remaining = this.zones();
        if (remaining.length > 0) {
          this.selectedZoneCode.set(remaining[0].zoneCode);
        }
        this.toast.success(`Đã xóa Phân khu ${zoneCode}.`);
      },
      error: (err) => this.toast.error(err?.error?.message || 'Không thể xóa phân khu.'),
    });
  }

  private updateBinProperty(binId: string, patch: Partial<BinItem>): void {
    this.zones.update((zones) =>
      zones.map((z) => ({
        ...z,
        shelves: z.shelves.map((s) => ({
          ...s,
          bins: s.bins.map((b) => (b.id === binId ? { ...b, ...patch } : b)),
        })),
      })),
    );
    if (this.selectedBin()?.id === binId) {
      this.selectedBin.update((b) => (b ? { ...b, ...patch } : null));
    }
  }

  // --- Cross-Shelf / Cross-Zone Drag & Drop Relocation with 20s Countdown ---

  onDropBin(event: CdkDragDrop<BinItem[]>): void {
    const sourceBin = event.item.data as BinItem | undefined;
    const targetList = event.container.data;
    if (!sourceBin || !Array.isArray(targetList) || targetList.length === 0) return;

    const clampedIdx = Math.min(Math.max(event.currentIndex, 0), targetList.length - 1);
    let targetBin = targetList[clampedIdx];
    if (!targetBin || targetBin.id === sourceBin.id) {
      targetBin = targetList.find(
        (b) => b.id !== sourceBin.id && b.isActive && b.productCount < b.maxCapacity,
      ) ?? targetBin;
    }
    if (!targetBin || sourceBin.id === targetBin.id) return;

    this.openRelocateModal(sourceBin, targetBin);
  }

  openRelocateModal(source: BinItem, target?: BinItem): void {
    if (source.productCount === 0) {
      this.toast.warning(`Ô ${source.fullCode} không có hàng hóa để điều chuyển.`);
      return;
    }

    if (!target) {
      const zone = this.zones().find((z) => z.zoneCode === source.zoneCode);
      const candidates = (zone?.shelves.flatMap((s) => s.bins) || []).filter(
        (b) => b.id !== source.id && b.isActive && b.productCount < b.maxCapacity,
      );
      if (candidates.length === 0) {
        this.toast.warning('Không tìm thấy ô trống khả dụng trong phân khu để điều chuyển tới.');
        return;
      }
      target = candidates[0];
    }

    if (!target.isActive) {
      this.toast.error(`Ô đích ${target.fullCode} đang ngưng hoạt động.`);
      return;
    }

    if (source.zoneCode !== target.zoneCode) {
      this.toast.warning(
        `Lưu ý: Bạn đang điều chuyển giữa 2 Phân khu khác nhau (${source.zoneCode} ➔ ${target.zoneCode}).`,
      );
    }

    if (target.productCount >= target.maxCapacity) {
      this.toast.error(`Ô đích ${target.fullCode} đã đạt sức chứa tối đa (${target.maxCapacity}).`);
      return;
    }

    this.closeDrawer();
    this.relocateSource.set(source);
    this.relocateTarget.set(target);
    this.relocateQuantity.set(1);
    this.relocateCountdown.set(20);
    this.relocateModalVisible.set(true);
    this.startCountdown();
  }

  private startCountdown(): void {
    this.clearCountdown();
    this.countdownTimer = setInterval(() => {
      const next = this.relocateCountdown() - 1;
      if (next <= 0) {
        this.clearCountdown();
        this.handleRelocateCancel();
        this.toast.info('Đã tự động hủy lệnh điều chuyển do hết thời gian chờ an toàn (20s).');
      } else {
        this.relocateCountdown.set(next);
      }
    }, 1000);
  }

  private clearCountdown(): void {
    if (this.countdownTimer) {
      clearInterval(this.countdownTimer);
      this.countdownTimer = null;
    }
  }

  handleRelocateCancel(): void {
    this.clearCountdown();
    this.relocateModalVisible.set(false);
    this.relocateSource.set(null);
    this.relocateTarget.set(null);
  }

  stepRelocateQty(delta: number): void {
    const src = this.relocateSource();
    const tgt = this.relocateTarget();
    if (!src || !tgt) return;
    const maxAllowed = Math.min(src.productCount, tgt.maxCapacity - tgt.productCount);
    const nextVal = Math.max(1, Math.min(maxAllowed, this.relocateQuantity() + delta));
    this.relocateQuantity.set(nextVal);
  }

  setMaxRelocateQty(): void {
    const src = this.relocateSource();
    const tgt = this.relocateTarget();
    if (!src || !tgt) return;
    const maxAllowed = Math.min(src.productCount, tgt.maxCapacity - tgt.productCount);
    this.relocateQuantity.set(Math.max(1, maxAllowed));
  }

  handleRelocateConfirm(): void {
    const sourceBin = this.relocateSource();
    const targetBin = this.relocateTarget();
    const qty = this.relocateQuantity();

    if (!sourceBin || !targetBin || qty <= 0) {
      this.handleRelocateCancel();
      return;
    }

    const productToMove = sourceBin.products[0];
    if (!productToMove) {
      this.handleRelocateCancel();
      return;
    }

    this.saving.set(true);
    this.mapService
      .relocate({ sourceBinId: sourceBin.id, targetBinId: targetBin.id, quantity: qty })
      .subscribe({
        next: () => {
          this.clearCountdown();
          this.relocateModalVisible.set(false);
          this.saving.set(false);
          this.loadMap();
          this.toast.success(
            `Đã chuyển ${qty} linh kiện "${productToMove.name}" từ ${sourceBin.fullCode} sang ${targetBin.fullCode}!`,
          );
        },
        error: (err) => {
          this.saving.set(false);
          this.toast.error(err?.error?.message || 'Điều chuyển hàng hóa thất bại.');
        },
      });
  }

  resetLayout(): void {
    this.searchQuery.set('');
    this.filterStatus.set('all');
    this.zoomedShelf.set(null);
    this.managingMode.set(false);
    this.loadMap();
    this.toast.info('Đã đồng bộ lại dữ liệu sơ đồ kho từ máy chủ.');
  }
}
