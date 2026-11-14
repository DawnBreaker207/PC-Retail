import { Component, ChangeDetectionStrategy } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { HeaderComponent } from './header/header.component';
import { MegaMenuComponent } from './mega-menu/mega-menu.component';
import { FooterComponent } from './footer/footer.component';
import { FloatingSupportComponent } from './floating-support/floating-support.component';
import { CommandPaletteComponent } from '@shared/components/command-palette/command-palette.component';

@Component({
  selector: 'app-main-layout',
  host: { class: 'bg-bg dark:bg-bg-dark' },
  imports: [
    RouterOutlet,
    HeaderComponent,
    MegaMenuComponent,
    FooterComponent,
    FloatingSupportComponent,
    CommandPaletteComponent,
  ],
  templateUrl: './main-layout.html',
  changeDetection: ChangeDetectionStrategy.Eager,
  styleUrl: './main-layout.css',
})
export class MainLayout {}
