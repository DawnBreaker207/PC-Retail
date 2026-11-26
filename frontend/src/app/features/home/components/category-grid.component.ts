import { Component, inject, ChangeDetectionStrategy } from '@angular/core';
import { RouterLink } from '@angular/router';
import {
  LucideAngularModule,
  Cpu,
  Monitor,
  Laptop,
  Gamepad2,
  Headphones,
  HardDrive,
  Keyboard,
  Mouse,
} from 'lucide-angular';
import { MockDataService } from '@core/services/mock-data.service';

@Component({
  selector: 'app-category-grid',
  imports: [RouterLink, LucideAngularModule],
  templateUrl: './category-grid.component.html',
  changeDetection: ChangeDetectionStrategy.Eager,
  styleUrl: './category-grid.component.css',
})
export class CategoryGridComponent {
  private mock = inject(MockDataService);
  categories = this.mock.categories;

  getCategoryIcon(slug: string) {
    const s = (slug || '').toLowerCase();
    if (s.includes('monitor') || s.includes('man-hinh')) return Monitor;
    if (s.includes('laptop')) return Laptop;
    if (s.includes('gear') || s.includes('gaming') || s.includes('chuot')) return Gamepad2;
    if (s.includes('ban-phim')) return Keyboard;
    if (s.includes('mouse')) return Mouse;
    if (s.includes('am-thanh') || s.includes('tai-nghe') || s.includes('mang')) return Headphones;
    if (s.includes('linh-kien') || s.includes('cpu') || s.includes('pc')) return Cpu;
    return HardDrive;
  }
}
