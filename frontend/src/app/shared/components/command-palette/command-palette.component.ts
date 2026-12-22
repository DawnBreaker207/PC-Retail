import {
  Component,
  ChangeDetectionStrategy,
  signal,
  computed,
  inject,
  HostListener,
  ElementRef,
  viewChild,
} from '@angular/core';
import { Router } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { NgClass } from '@angular/common';
import {
  LucideAngularModule,
  Search,
  Wrench,
  ShoppingCart,
  SearchCheck,
  LayoutDashboard,
  Package,
  Boxes,
  Users,
  Store,
  ShieldCheck,
  ArrowRight,
  Sparkles,
  Command,
  type LucideIconData,
} from 'lucide-angular';

export interface CommandItem {
  id: string;
  title: string;
  description: string;
  icon: LucideIconData;
  category: 'Điều hướng' | 'Quản trị' | 'Công cụ';
  route: string;
  badge?: string;
  keywords: string[];
}

@Component({
  selector: 'app-command-palette',
  standalone: true,
  imports: [FormsModule, NgClass, LucideAngularModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (isOpen()) {
      <!-- Backdrop -->
      <div
        role="presentation"
        class="fixed inset-0 z-[9999] bg-black/60 backdrop-blur-xs flex items-start justify-center pt-20 px-4 animate-in fade-in duration-150"
        (click)="close()"
      >
        <!-- Modal Dialog Box -->
        <div
          role="presentation"
          class="w-full max-w-xl bg-card dark:bg-card border border-border/80 dark:border-border-dark rounded-2xl shadow-2xl overflow-hidden text-foreground flex flex-col max-h-[520px] animate-in zoom-in-95 duration-150"
          (click)="$event.stopPropagation()"
        >
          <!-- Search Header Input Bar -->
          <div class="flex items-center px-4 py-3.5 border-b border-border/80 dark:border-border-dark gap-3 bg-muted/20">
            <lucide-angular [img]="SearchIcon" class="w-5 h-5 text-muted-foreground shrink-0" />
            <input
              #searchInput
              type="text"
              placeholder="Tìm kiếm chức năng, trang hoặc điều hướng nhanh... (gõ để lọc)"
              [ngModel]="query()"
              (ngModelChange)="query.set($event)"
              (keydown)="handleKeyDown($event)"
              class="w-full bg-transparent border-0 outline-none text-sm font-medium text-foreground placeholder:text-muted-foreground placeholder:text-xs"
            />
            <span class="px-2 py-0.5 rounded text-[10px] font-mono bg-muted/50 border border-border/60 text-muted-foreground select-none shrink-0">
              ESC để đóng
            </span>
          </div>

          <!-- Command Results List -->
          <div class="flex-1 overflow-y-auto p-2 space-y-1">
            @if (filteredCommands().length === 0) {
              <div class="py-12 text-center text-xs text-muted-foreground space-y-1.5">
                <p class="font-medium text-foreground">Không tìm thấy lệnh hoặc trang phù hợp</p>
                <p>Thử tìm kiếm với từ khóa khác như "builder", "giỏ hàng", "sản phẩm"...</p>
              </div>
            } @else {
              @for (item of filteredCommands(); track item.id; let i = $index) {
                <div
                  role="button"
                  tabindex="0"
                  (click)="execute(item)"
                  (keydown.enter)="execute(item)"
                  (mouseenter)="selectedIndex.set(i)"
                  class="flex items-center justify-between px-3 py-2.5 rounded-xl cursor-pointer transition-colors text-xs"
                  [ngClass]="selectedIndex() === i ? 'bg-primary text-white shadow-2xs font-semibold' : 'hover:bg-muted/40 text-foreground'"
                >
                  <div class="flex items-center gap-3 min-w-0">
                    <div
                      class="w-7 h-7 rounded-lg flex items-center justify-center shrink-0"
                      [ngClass]="selectedIndex() === i ? 'bg-white/20 text-white' : 'bg-primary/10 text-primary'"
                    >
                      <lucide-angular [img]="item.icon" class="w-4 h-4" />
                    </div>
                    <div class="min-w-0">
                      <div class="flex items-center gap-2">
                        <span class="truncate font-semibold">{{ item.title }}</span>
                        @if (item.badge) {
                          <span
                            class="text-[9px] uppercase font-bold px-1.5 py-0.2 rounded-full"
                            [ngClass]="selectedIndex() === i ? 'bg-white/30 text-white' : 'bg-primary/15 text-primary'"
                          >
                            {{ item.badge }}
                          </span>
                        }
                      </div>
                      <p
                        class="text-[11px] truncate mt-0.5"
                        [ngClass]="selectedIndex() === i ? 'text-white/80' : 'text-muted-foreground'"
                      >
                        {{ item.description }}
                      </p>
                    </div>
                  </div>

                  <div class="flex items-center gap-2 shrink-0 pl-2">
                    <span
                      class="text-[10px] uppercase font-mono px-1.5 py-0.5 rounded border select-none"
                      [ngClass]="selectedIndex() === i ? 'border-white/30 bg-white/10 text-white' : 'border-border bg-muted/20 text-muted-foreground'"
                    >
                      {{ item.category }}
                    </span>
                    <lucide-angular
                      [img]="ArrowRightIcon"
                      class="w-3.5 h-3.5 transition-transform"
                      [ngClass]="selectedIndex() === i ? 'translate-x-0.5 text-white' : 'text-muted-foreground/40'"
                    />
                  </div>
                </div>
              }
            }
          </div>

          <!-- Bottom Footer Quick Guide -->
          <div class="px-4 py-2 bg-muted/30 border-t border-border/80 dark:border-border-dark flex items-center justify-between text-[11px] text-muted-foreground select-none">
            <div class="flex items-center gap-3">
              <span class="flex items-center gap-1">
                <kbd class="px-1.5 py-0.5 rounded bg-muted/60 border border-border/60 font-mono text-[9px]">↑</kbd>
                <kbd class="px-1.5 py-0.5 rounded bg-muted/60 border border-border/60 font-mono text-[9px]">↓</kbd>
                <span>Di chuyển</span>
              </span>
              <span class="flex items-center gap-1">
                <kbd class="px-1.5 py-0.5 rounded bg-muted/60 border border-border/60 font-mono text-[9px]">↵</kbd>
                <span>Chọn</span>
              </span>
            </div>
            <span class="flex items-center gap-1">
              <lucide-angular [img]="SparklesIcon" class="w-3 h-3 text-amber-500" />
              <span>DAWN Command Palette</span>
            </span>
          </div>
        </div>
      </div>
    }
  `,
})
export class CommandPaletteComponent {
  private router = inject(Router);

  readonly SearchIcon = Search;
  readonly ArrowRightIcon = ArrowRight;
  readonly SparklesIcon = Sparkles;
  readonly CommandIcon = Command;

  isOpen = signal(false);
  query = signal('');
  selectedIndex = signal(0);

  searchInput = viewChild<ElementRef<HTMLInputElement>>('searchInput');

  readonly commands: CommandItem[] = [
    {
      id: 'pc-builder',
      title: 'Tự Build Cấu Hình PC',
      description: 'Lắp ráp PC tùy biến với kiểm tra tương thích tự động và tính toán công suất PSU',
      icon: Wrench,
      category: 'Công cụ',
      route: '/pc-builder/custom',
      badge: 'Hot',
      keywords: ['builder', 'build', 'pc', 'lap rap', 'may tinh', 'cau hinh', 'cpu', 'gpu'],
    },
    {
      id: 'pc-templates',
      title: 'Cấu Hình PC Mẫu Có Sẵn',
      description: 'Khám phá các bộ máy tính chơi game, đồ họa và văn phòng tối ưu theo ngân sách',
      icon: Sparkles,
      category: 'Công cụ',
      route: '/pc-builder/templates',
      keywords: ['mau', 'template', 'gaming', 'do hoa', 'van phong', 'bo may'],
    },
    {
      id: 'cart',
      title: 'Giỏ Hàng Của Bạn',
      description: 'Xem các sản phẩm đã chọn và tiến hành đặt hàng',
      icon: ShoppingCart,
      category: 'Điều hướng',
      route: '/gio-hang',
      keywords: ['gio hang', 'cart', 'thanh toan', 'mua'],
    },
    {
      id: 'order-lookup',
      title: 'Tra Cứu Đơn Hàng & Vận Chuyển',
      description: 'Kiểm tra trạng thái đơn hàng theo số điện thoại hoặc mã đơn',
      icon: SearchCheck,
      category: 'Điều hướng',
      route: '/tra-cuu-don-hang',
      keywords: ['don hang', 'tra cuu', 'ship', 'van chuyen', 'tracking'],
    },
    {
      id: 'warranty-lookup',
      title: 'Tra Cứu Bảo Hành (RMA)',
      description: 'Kiểm tra thời hạn bảo hành linh kiện và tạo phiếu yêu cầu hỗ trợ kỹ thuật',
      icon: ShieldCheck,
      category: 'Điều hướng',
      route: '/tra-cuu-bao-hanh',
      keywords: ['bao hanh', 'rma', 'sua chua', 'doi tra', 'linh kien'],
    },
    {
      id: 'showrooms',
      title: 'Hệ Thống Showroom & Chi Nhánh',
      description: 'Tìm kiếm cửa hàng bán lẻ và showroom trải nghiệm gần bạn nhất',
      icon: Store,
      category: 'Điều hướng',
      route: '/he-thong-showroom',
      keywords: ['showroom', 'cua hang', 'chi nhanh', 'dia chi', 'hotline'],
    },
    {
      id: 'admin-dashboard',
      title: 'Admin Dashboard',
      description: 'Xem tổng quan doanh thu, thống kê đơn hàng và hàng đợi công việc',
      icon: LayoutDashboard,
      category: 'Quản trị',
      route: '/admin',
      badge: 'Admin',
      keywords: ['admin', 'dashboard', 'doanh thu', 'tong quan', 'quan tri'],
    },
    {
      id: 'admin-products',
      title: 'Quản Lý Sản Phẩm (Admin)',
      description: 'Danh mục linh kiện, cấu hình giá bán và kiểm soát trạng thái',
      icon: Package,
      category: 'Quản trị',
      route: '/admin/products',
      keywords: ['admin san pham', 'product list', 'gia ban', 'them san pham'],
    },
    {
      id: 'admin-inventory',
      title: 'Quản Lý Kho Hàng & Bản Đồ Kho',
      description: 'Theo dõi tồn kho, nhập hàng và trực quan hóa sơ đồ vị trí lưu trữ',
      icon: Boxes,
      category: 'Quản trị',
      route: '/admin/inventory',
      keywords: ['kho', 'ton kho', 'warehouse', 'nhap hang', 'ban do kho'],
    },
    {
      id: 'admin-users',
      title: 'Quản Lý Người Dùng & Phân Quyền',
      description: 'Quản lý tài khoản, phân quyền hệ thống và trạng thái truy cập',
      icon: Users,
      category: 'Quản trị',
      route: '/admin/users',
      keywords: ['user', 'nguoi dung', 'tai khoan', 'phan quyen', 'nhan vien'],
    },
  ];

  filteredCommands = computed(() => {
    const q = this.query().trim().toLowerCase();
    if (!q) return this.commands;
    return this.commands.filter((cmd) => {
      return (
        cmd.title.toLowerCase().includes(q) ||
        cmd.description.toLowerCase().includes(q) ||
        cmd.category.toLowerCase().includes(q) ||
        cmd.keywords.some((k) => k.includes(q))
      );
    });
  });

  @HostListener('window:keydown', ['$event'])
  onGlobalKeyDown(event: KeyboardEvent) {
    if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k') {
      event.preventDefault();
      this.toggle();
    }
  }

  toggle() {
    if (this.isOpen()) {
      this.close();
    } else {
      this.open();
    }
  }

  open() {
    this.query.set('');
    this.selectedIndex.set(0);
    this.isOpen.set(true);
    setTimeout(() => {
      this.searchInput()?.nativeElement.focus();
    }, 50);
  }

  close() {
    this.isOpen.set(false);
  }

  handleKeyDown(event: KeyboardEvent) {
    const items = this.filteredCommands();
    if (event.key === 'Escape') {
      event.preventDefault();
      this.close();
      return;
    }

    if (event.key === 'ArrowDown') {
      event.preventDefault();
      if (items.length > 0) {
        this.selectedIndex.update((i) => (i + 1) % items.length);
      }
      return;
    }

    if (event.key === 'ArrowUp') {
      event.preventDefault();
      if (items.length > 0) {
        this.selectedIndex.update((i) => (i - 1 + items.length) % items.length);
      }
      return;
    }

    if (event.key === 'Enter') {
      event.preventDefault();
      const current = items[this.selectedIndex()];
      if (current) {
        this.execute(current);
      }
    }
  }

  execute(item: CommandItem) {
    this.close();
    this.router.navigateByUrl(item.route);
  }
}
