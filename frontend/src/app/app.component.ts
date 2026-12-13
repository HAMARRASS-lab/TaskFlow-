import { Component, computed, inject, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { AsyncPipe } from '@angular/common';
import { NavigationEnd, Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { BreakpointObserver } from '@angular/cdk/layout';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatMenuModule } from '@angular/material/menu';
import { MatTooltipModule } from '@angular/material/tooltip';
import { MatDialog } from '@angular/material/dialog';
import { MatSnackBar } from '@angular/material/snack-bar';
import { filter, map } from 'rxjs';
import { errorMessage } from './core/api';
import { User } from './core/auth/auth.models';
import { AuthService } from './core/auth/auth.service';
import { ThemeService } from './core/theme.service';
import { CalendarFeedDialogComponent } from './features/meetings/components/calendar-feed-dialog.component';
import { Store } from '@ngrx/store';
import { AuthActions } from './core/auth/store/auth.actions';
import { authFeature } from './core/auth/store/auth.reducer';
import { meetingsFeature } from './features/meetings/store/meetings.reducer';
import { NotificationBellComponent } from './features/notifications/notification-bell.component';

const COLLAPSED_KEY = 'tf-sidebar-collapsed';

interface NavItem {
  path: string;
  icon: string;
  label: string;
  cy: string;
}

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [AsyncPipe, RouterOutlet, RouterLink, RouterLinkActive, MatButtonModule, MatIconModule, MatMenuModule,
    MatTooltipModule, NotificationBellComponent],
  template: `
    @if (user$ | async; as user) {
      <div class="shell" [class.collapsed]="collapsed() && !mobile()" [class.mobile]="mobile()" [class.drawer-open]="drawerOpen()">
        @if (mobile() && drawerOpen()) {
          <div class="scrim" (click)="drawerOpen.set(false)" aria-hidden="true"></div>
        }
        <aside class="sidebar" aria-label="Main navigation">
          <div class="brand-row">
            <span class="logo"><mat-icon>task_alt</mat-icon></span>
            <span class="brand">TaskFlow</span>
            @if (!mobile()) {
              <app-notification-bell class="bell" />
            }
          </div>

          <nav class="nav">
            <span class="section">Workspace</span>
            @for (item of nav; track item.path) {
              <a [routerLink]="item.path" routerLinkActive="active" [attr.data-cy]="item.cy"
                 [matTooltip]="item.label" matTooltipPosition="right" [matTooltipDisabled]="!collapsed() || mobile()">
                <mat-icon fontSet="material-icons-outlined">{{ item.icon }}</mat-icon>
                <span class="label">{{ item.label }}</span>
                @if (item.path === '/calendar' && invitationCount()) {
                  <span class="badge" [attr.aria-label]="invitationCount() + ' pending invitations'"
                        data-cy="invitations-badge">{{ invitationCount() }}</span>
                }
              </a>
            }
            @if (isAdmin()) {
              <span class="section">Administration</span>
              <a routerLink="/admin" routerLinkActive="active" data-cy="nav-admin"
                 matTooltip="Admin" matTooltipPosition="right" [matTooltipDisabled]="!collapsed() || mobile()">
                <mat-icon fontSet="material-icons-outlined">admin_panel_settings</mat-icon>
                <span class="label">Admin</span>
              </a>
            }
          </nav>

          <div class="sidebar-foot">
            <button type="button" class="foot-btn" (click)="theme.toggle()" data-cy="theme-toggle"
                    [attr.aria-label]="isDark() ? 'Switch to light theme' : 'Switch to dark theme'"
                    [matTooltip]="isDark() ? 'Light theme' : 'Dark theme'" matTooltipPosition="right"
                    [matTooltipDisabled]="!collapsed() || mobile()">
              <mat-icon fontSet="material-icons-outlined">{{ isDark() ? 'light_mode' : 'dark_mode' }}</mat-icon>
              <span class="label">{{ isDark() ? 'Light theme' : 'Dark theme' }}</span>
            </button>
            @if (!mobile()) {
              <button type="button" class="foot-btn" (click)="toggleCollapsed()" data-cy="sidebar-collapse"
                      [attr.aria-label]="collapsed() ? 'Expand sidebar' : 'Collapse sidebar'"
                      [matTooltip]="'Expand sidebar'" matTooltipPosition="right" [matTooltipDisabled]="!collapsed()">
                <mat-icon>{{ collapsed() ? 'keyboard_double_arrow_right' : 'keyboard_double_arrow_left' }}</mat-icon>
                <span class="label">Collapse</span>
              </button>
            }
            <button type="button" class="account" [matMenuTriggerFor]="account" aria-label="Account settings"
                    data-cy="account-menu">
              <span class="avatar" aria-hidden="true">{{ initials(user.fullName) }}</span>
              <span class="who">
                <span class="name" data-cy="current-user">{{ user.fullName }}</span>
                <span class="email">{{ user.email }}</span>
              </span>
              <mat-icon class="more">unfold_more</mat-icon>
            </button>
            <mat-menu #account="matMenu" yPosition="above">
              <button mat-menu-item (click)="toggleDigest(user)" [disabled]="!user.emailVerified" data-cy="digest-toggle">
                <mat-icon>{{ user.digestEnabled ? 'check_box' : 'check_box_outline_blank' }}</mat-icon>
                <span>Daily email digest</span>
              </button>
              @if (!user.emailVerified) {
                <p class="menu-hint">Confirm your email to receive the digest.</p>
              }
              <a mat-menu-item routerLink="/calendar" (click)="openFeed()" data-cy="menu-calendar-sync">
                <mat-icon>sync</mat-icon><span>Sync with Google Calendar</span>
              </a>
              <button mat-menu-item (click)="logout()" data-cy="logout">
                <mat-icon>logout</mat-icon><span>Log out</span>
              </button>
            </mat-menu>
          </div>
        </aside>

        <div class="main">
          @if (mobile()) {
            <header class="mobile-bar">
              <button mat-icon-button (click)="drawerOpen.set(true)" aria-label="Open navigation" data-cy="open-nav">
                <mat-icon>menu</mat-icon>
              </button>
              <span class="logo small"><mat-icon>task_alt</mat-icon></span>
              <span class="brand">TaskFlow</span>
              <span class="spacer"></span>
              <app-notification-bell />
            </header>
          }
          @if (user.emailVerified === false) {
            <div class="verify-banner" role="status" data-cy="verify-banner">
              <mat-icon>mark_email_unread</mat-icon>
              <span>Please confirm your email: we sent a link to <strong>{{ user.email }}</strong>.</span>
              <button mat-button (click)="resendVerification()" [disabled]="resending()" data-cy="verify-resend">
                Resend email
              </button>
            </div>
          }
          <main class="content"><router-outlet /></main>
        </div>
      </div>
    } @else {
      <header class="guest-bar">
        <span class="logo small"><mat-icon>task_alt</mat-icon></span>
        <span class="brand">TaskFlow</span>
        <span class="spacer"></span>
        <button mat-icon-button (click)="theme.toggle()" data-cy="theme-toggle"
                [attr.aria-label]="isDark() ? 'Switch to light theme' : 'Switch to dark theme'">
          <mat-icon fontSet="material-icons-outlined">{{ isDark() ? 'light_mode' : 'dark_mode' }}</mat-icon>
        </button>
      </header>
      <router-outlet />
    }
  `,
  styles: [`
    :host { display: block; min-height: 100vh; }
    .shell { display: flex; min-height: 100vh; }

    /* Sidebar */
    .sidebar {
      position: sticky; top: 0; height: 100vh; width: var(--tf-sidebar-width); flex: none; box-sizing: border-box;
      display: flex; flex-direction: column; padding: 12px 10px;
      background: var(--tf-sidebar); border-right: 1px solid var(--tf-border);
      transition: width .18s ease, transform .2s ease; overflow: hidden; z-index: 20;
    }
    .collapsed .sidebar { width: 60px; }
    .brand-row { display: flex; align-items: center; gap: 10px; height: 40px; padding: 0 4px 0 6px; margin-bottom: 14px; }
    .logo {
      width: 28px; height: 28px; flex: none; border-radius: 8px; display: grid; place-items: center;
      background: var(--tf-accent); color: var(--tf-on-accent);
    }
    .logo mat-icon { font-size: 18px; width: 18px; height: 18px; }
    .brand { font-weight: 600; font-size: 15px; letter-spacing: -.01em; white-space: nowrap; }
    .brand-row .bell { margin-left: auto; }
    .collapsed .brand, .collapsed .brand-row .bell { display: none; }

    .nav { display: flex; flex-direction: column; gap: 2px; flex: 1; overflow-y: auto; }
    .section {
      padding: 14px 10px 6px; font-size: 11px; font-weight: 600; letter-spacing: .04em; text-transform: uppercase;
      color: var(--tf-faint); white-space: nowrap;
    }
    .section:first-child { padding-top: 0; }
    .collapsed .section { visibility: hidden; height: 6px; padding: 0; }
    .nav a, .foot-btn {
      position: relative; display: flex; align-items: center; gap: 10px; height: 34px; padding: 0 10px;
      border-radius: 8px; color: var(--tf-muted); font-size: 13.5px; font-weight: 500; text-decoration: none;
      white-space: nowrap; border: 0; background: none; font-family: inherit; cursor: pointer; text-align: left; width: 100%;
    }
    .nav a:hover, .foot-btn:hover { background: var(--tf-hover); color: var(--tf-text); text-decoration: none; }
    .nav a.active { background: var(--tf-surface); color: var(--tf-text); box-shadow: 0 0 0 1px var(--tf-border), var(--tf-shadow); }
    .nav a.active mat-icon { color: var(--tf-accent); }
    .nav mat-icon, .foot-btn mat-icon { font-size: 19px; width: 19px; height: 19px; flex: none; }
    .badge {
      margin-left: auto; min-width: 18px; height: 18px; padding: 0 5px; box-sizing: border-box; border-radius: 99px;
      text-align: center; line-height: 18px; font-size: 11px; font-weight: 600;
      background: var(--tf-accent); color: var(--tf-on-accent);
    }
    .collapsed .label { display: none; }
    .collapsed .badge { position: absolute; top: 2px; right: 2px; min-width: 14px; height: 14px; line-height: 14px; font-size: 9px; padding: 0 3px; }

    .sidebar-foot { display: flex; flex-direction: column; gap: 2px; padding-top: 10px; border-top: 1px solid var(--tf-border); }
    .account {
      display: flex; align-items: center; gap: 10px; margin-top: 6px; padding: 6px; border-radius: 8px;
      border: 0; background: none; color: inherit; font-family: inherit; cursor: pointer; text-align: left; width: 100%;
    }
    .account:hover { background: var(--tf-hover); }
    .avatar {
      width: 30px; height: 30px; flex: none; border-radius: 50%; display: grid; place-items: center;
      background: var(--tf-accent-soft); color: var(--tf-accent-text); font-size: 12px; font-weight: 600;
    }
    .who { display: flex; flex-direction: column; min-width: 0; flex: 1; }
    .who .name { font-size: 13px; font-weight: 500; color: var(--tf-text); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .who .email { font-size: 12px; color: var(--tf-muted); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .account .more { font-size: 18px; width: 18px; height: 18px; color: var(--tf-faint); }
    .collapsed .who, .collapsed .account .more { display: none; }
    .collapsed .account { padding: 6px 9px; }
    .menu-hint { margin: 0; padding: 0 16px 8px 56px; font-size: 12px; color: var(--tf-muted); max-width: 200px; }

    /* Main column */
    .main { flex: 1; min-width: 0; display: flex; flex-direction: column; }
    .content { flex: 1; min-width: 0; }
    .verify-banner {
      display: flex; align-items: center; gap: 10px; flex-wrap: wrap; padding: 8px 24px;
      background: var(--tf-warn-bg); border-bottom: 1px solid var(--tf-warn-border); color: var(--tf-warn-text); font-size: 13.5px;
    }
    .verify-banner mat-icon { font-size: 20px; width: 20px; height: 20px; }
    .verify-banner button { margin-left: auto; }

    /* Mobile: the sidebar becomes a drawer */
    .mobile .sidebar { position: fixed; left: 0; top: 0; bottom: 0; transform: translateX(-100%); box-shadow: var(--tf-shadow-pop); }
    .mobile.drawer-open .sidebar { transform: none; }
    .scrim { position: fixed; inset: 0; background: rgba(0, 0, 0, .4); z-index: 15; }
    .mobile-bar, .guest-bar {
      position: sticky; top: 0; z-index: 10; display: flex; align-items: center; gap: 8px; height: 56px; padding: 0 12px;
      background: color-mix(in srgb, var(--tf-bg) 85%, transparent); backdrop-filter: blur(8px);
      border-bottom: 1px solid var(--tf-border);
    }
    .guest-bar { padding: 0 20px; border-bottom-color: transparent; }
    .mobile-bar button, .guest-bar button { color: var(--tf-muted); }
    .logo.small { width: 26px; height: 26px; }
  `],
})
export class AppComponent {
  private readonly store = inject(Store);
  private readonly auth = inject(AuthService);
  private readonly dialog = inject(MatDialog);
  private readonly snackBar = inject(MatSnackBar);
  private readonly router = inject(Router);
  readonly theme = inject(ThemeService);
  readonly isDark = computed(() => this.theme.theme() === 'dark');
  readonly mobile = toSignal(
    inject(BreakpointObserver).observe('(max-width: 860px)').pipe(map((r) => r.matches)),
    { initialValue: false },
  );
  readonly collapsed = signal(readCollapsed());
  readonly drawerOpen = signal(false);
  readonly nav: NavItem[] = [
    { path: '/tasks', icon: 'checklist', label: 'Tasks', cy: 'nav-tasks' },
    { path: '/calendar', icon: 'calendar_month', label: 'Calendar', cy: 'nav-calendar' },
    { path: '/team', icon: 'group', label: 'Team', cy: 'nav-team' },
    { path: '/reports', icon: 'insights', label: 'Reports', cy: 'nav-reports' },
  ];

  constructor() {
    // Close the mobile drawer once the user has picked a page.
    this.router.events.pipe(filter((e) => e instanceof NavigationEnd)).subscribe(() => this.drawerOpen.set(false));
  }
  readonly resending = signal(false);
  readonly user$ = this.store.select(authFeature.selectUser);
  private readonly invitations = this.store.selectSignal(meetingsFeature.selectInvitations);
  readonly invitationCount = computed(() => this.invitations().length);
  private readonly user = this.store.selectSignal(authFeature.selectUser);
  readonly isAdmin = computed(() => this.user()?.role === 'ADMIN');

  toggleCollapsed(): void {
    const next = !this.collapsed();
    this.collapsed.set(next);
    try {
      localStorage.setItem(COLLAPSED_KEY, String(next));
    } catch {
      /* storage unavailable */
    }
  }

  initials(name: string): string {
    return name.split(/\s+/).filter(Boolean).slice(0, 2).map((p) => p[0].toUpperCase()).join('');
  }

  toggleDigest(user: User): void {
    this.auth.updatePreferences({ digestEnabled: !user.digestEnabled }).subscribe({
      next: (updated) => {
        this.store.dispatch(AuthActions.userUpdated({ user: updated }));
        this.snackBar.open(updated.digestEnabled ? 'Daily digest on' : 'Daily digest off', 'Close', { duration: 3000 });
      },
      error: (e) => this.snackBar.open(errorMessage(e), 'Close', { duration: 5000 }),
    });
  }

  resendVerification(): void {
    this.resending.set(true);
    this.auth.resendVerification().subscribe({
      next: () => {
        this.resending.set(false);
        this.snackBar.open('Confirmation email sent', 'Close', { duration: 3000 });
      },
      error: (e) => {
        this.resending.set(false);
        this.snackBar.open(errorMessage(e), 'Close', { duration: 5000 });
      },
    });
  }

  openFeed(): void {
    this.dialog.open(CalendarFeedDialogComponent, { width: '560px', maxWidth: '95vw' });
  }

  logout(): void {
    this.store.dispatch(AuthActions.logout());
  }
}

function readCollapsed(): boolean {
  try {
    return localStorage.getItem(COLLAPSED_KEY) === 'true';
  } catch {
    return false;
  }
}
