import { Component, EventEmitter, Input, Output } from '@angular/core';
import { DatePipe } from '@angular/common';
import { MatButtonModule } from '@angular/material/button';
import { MatCheckboxModule } from '@angular/material/checkbox';
import { MatIconModule } from '@angular/material/icon';
import { MatSelectModule } from '@angular/material/select';
import { MatTooltipModule } from '@angular/material/tooltip';
import { STATUS_LABELS, TASK_STATUSES, Task, TaskStatus, checklistProgress, isOverdue } from '../task.models';
import { LabelChipComponent } from './label-chip.component';
import { UserAvatarComponent } from './user-avatar.component';

export interface ChecklistToggle {
  itemId: number;
  done: boolean;
}

@Component({
  selector: 'app-task-card',
  standalone: true,
  imports: [DatePipe, MatButtonModule, MatCheckboxModule, MatIconModule, MatSelectModule, MatTooltipModule,
    LabelChipComponent, UserAvatarComponent],
  template: `
    <article class="card" [class.done]="task.status === 'DONE'" [attr.data-priority]="task.priority" data-cy="task-card">
      <div class="top">
        <span class="priority" [attr.data-priority]="task.priority">{{ task.priority }}</span>
        @if (task.dueDate) {
          <span class="due" [class.overdue]="isOverdue">
            <mat-icon>{{ isOverdue ? 'error_outline' : 'event' }}</mat-icon>
            {{ task.dueDate | date: 'MMM d' }}
          </span>
        }
        <span class="spacer"></span>
        @if (!readonly) {
          <button mat-icon-button class="icon-btn" (click)="edit.emit(task)" aria-label="Edit" data-cy="edit-task">
            <mat-icon>edit</mat-icon>
          </button>
          @if (canDelete) {
            <button mat-icon-button class="icon-btn delete" (click)="remove.emit(task.id)" aria-label="Delete" data-cy="delete-task">
              <mat-icon>delete_outline</mat-icon>
            </button>
          }
        } @else if (canUnwatch) {
          <button mat-icon-button class="icon-btn" (click)="unwatch.emit(task.id)" aria-label="Stop watching"
                  matTooltip="Stop watching" data-cy="unwatch-task">
            <mat-icon>visibility_off</mat-icon>
          </button>
        }
      </div>
      <h3 class="title">{{ task.title }}</h3>
      @if (task.description) { <p class="desc">{{ task.description }}</p> }
      @if (task.labels.length) {
        <div class="labels" data-cy="task-labels">
          @for (l of task.labels; track l) { <app-label-chip [label]="l" /> }
        </div>
      }
      @if (progress.total) {
        <button type="button" class="progress" [class.complete]="progress.done === progress.total"
                (click)="toggleChecklist($event)" (keydown.enter)="$event.stopPropagation()"
                (keydown.space)="$event.stopPropagation()"
                [attr.aria-expanded]="expanded" aria-label="Checklist" data-cy="checklist-progress">
          <mat-icon>checklist</mat-icon>
          <span class="count">{{ progress.done }}/{{ progress.total }} done</span>
          <span class="bar"><span class="fill" [style.width.%]="progress.percent"></span></span>
          <mat-icon class="chevron">{{ expanded ? 'expand_less' : 'expand_more' }}</mat-icon>
        </button>
        @if (expanded) {
          <ul class="checklist" data-cy="checklist" (click)="$event.stopPropagation()">
            @for (item of task.checklist; track item.id) {
              <li>
                <mat-checkbox [checked]="item.done" [disabled]="readonly"
                              (change)="checklistToggle.emit({ itemId: item.id, done: $event.checked })"
                              data-cy="checklist-item">
                  <span [class.checked]="item.done">{{ item.title }}</span>
                </mat-checkbox>
              </li>
            }
          </ul>
        }
      }
      <div class="bottom">
        @if (readonly) {
          <span class="status static" [attr.data-status]="task.status" data-cy="task-status">{{ labels[task.status] }}</span>
        } @else {
        <mat-select class="status" [attr.data-status]="task.status" [value]="task.status"
                    (selectionChange)="statusChange.emit($event.value)" aria-label="Status" data-cy="status-select"
                    panelWidth="">
          @for (s of statuses; track s) { <mat-option [value]="s">{{ labels[s] }}</mat-option> }
        </mat-select>
        }
        <span class="spacer"></span>
        @if (task.watchers.length) {
          <span class="watchers" [matTooltip]="watcherNames" data-cy="task-watchers">
            <mat-icon>visibility</mat-icon>{{ task.watchers.length }}
          </span>
        }
        @if (task.assignee; as assignee) {
          <app-user-avatar [user]="assignee" tooltip="Assigned to " data-cy="task-assignee" />
        }
      </div>
    </article>
  `,
  styles: [`
    :host { display: block; }
    .card {
      position: relative; height: 100%; box-sizing: border-box; display: flex; flex-direction: column;
      padding: 12px 12px 12px 16px; overflow: hidden;
      background: var(--tf-surface); border: 1px solid var(--tf-border); border-radius: var(--tf-radius);
      box-shadow: var(--tf-shadow); transition: border-color .15s ease, box-shadow .15s ease;
    }
    .card:hover { border-color: var(--tf-border-strong); box-shadow: var(--tf-shadow-hover); }
    .card::before { content: ''; position: absolute; left: 0; top: 10px; bottom: 10px; width: 3px; border-radius: 0 3px 3px 0; background: var(--stripe); }
    .card[data-priority='HIGH'] { --stripe: var(--tf-high); }
    .card[data-priority='MEDIUM'] { --stripe: var(--tf-medium); }
    .card[data-priority='LOW'] { --stripe: var(--tf-low); }

    .top { display: flex; align-items: center; gap: 8px; margin: -4px -6px 6px 0; }
    .priority {
      font-size: 10.5px; font-weight: 600; letter-spacing: .05em; padding: 3px 7px; border-radius: 6px;
    }
    .priority[data-priority='HIGH'] { color: var(--tf-high-text); background: var(--tf-high-soft); }
    .priority[data-priority='MEDIUM'] { color: var(--tf-progress-text); background: var(--tf-progress-soft); }
    .priority[data-priority='LOW'] { color: var(--tf-done-text); background: var(--tf-done-soft); }
    .due { display: inline-flex; align-items: center; gap: 4px; font-size: 12px; color: var(--tf-muted); }
    .due mat-icon { font-size: 15px; width: 15px; height: 15px; }
    .due.overdue { color: var(--tf-high); font-weight: 500; }
    .icon-btn { --mdc-icon-button-state-layer-size: 34px; padding: 5px; color: var(--tf-faint); }
    .icon-btn mat-icon { font-size: 20px; width: 20px; height: 20px; }
    .icon-btn:hover { color: var(--tf-text); }
    .icon-btn.delete:hover { color: var(--tf-high); }

    .title { margin: 0; font-size: 14.5px; font-weight: 600; line-height: 1.35; word-break: break-word; }
    .desc {
      margin: 4px 0 0; color: var(--tf-muted); font-size: 13px; line-height: 1.5;
      display: -webkit-box; -webkit-line-clamp: 3; -webkit-box-orient: vertical; overflow: hidden;
    }
    .labels { display: flex; flex-wrap: wrap; gap: 5px; margin-top: 10px; }

    .progress {
      display: flex; align-items: center; gap: 8px; width: 100%; margin-top: 12px; padding: 6px 8px;
      border: 0; border-radius: 8px; background: var(--tf-surface-2); color: var(--tf-muted); font: inherit; font-size: 12px;
      cursor: pointer; text-align: left;
    }
    .progress:hover { background: var(--tf-surface-2); }
    .progress mat-icon { font-size: 17px; width: 17px; height: 17px; flex: none; }
    .progress .count { flex: none; font-weight: 500; }
    .progress .bar { flex: 1; height: 6px; border-radius: 99px; background: var(--tf-border); overflow: hidden; }
    .progress .fill { display: block; height: 100%; border-radius: 99px; background: var(--tf-accent); transition: width .3s ease; }
    .progress.complete .fill { background: var(--tf-done); }
    .progress.complete .count { color: var(--tf-done); }
    .checklist { list-style: none; margin: 4px 0 0; padding: 0; }
    .checklist li { margin-left: -8px; font-size: 13.5px; }
    .checklist .checked { text-decoration: line-through; color: var(--tf-muted); }

    .card.done .title { text-decoration: line-through; color: var(--tf-muted); }
    .card.done { background: var(--tf-bg); }

    .bottom { margin-top: auto; padding-top: 12px; display: flex; align-items: center; gap: 10px; }
    .spacer { flex: 1; }
    .watchers { display: inline-flex; align-items: center; gap: 3px; font-size: 12px; color: var(--tf-muted); }
    .watchers mat-icon { font-size: 16px; width: 16px; height: 16px; }
    .status {
      width: auto; min-width: 120px; padding: 5px 10px; border-radius: 6px; font-size: 12.5px; font-weight: 500;
      --mat-select-enabled-trigger-text-color: currentColor; --mat-select-enabled-arrow-color: currentColor;
    }
    .status.static { min-width: 0; }
    .status[data-status='TODO'] { background: var(--tf-todo-soft); color: var(--tf-todo-text); }
    .status[data-status='IN_PROGRESS'] { background: var(--tf-progress-soft); color: var(--tf-progress-text); }
    .status[data-status='DONE'] { background: var(--tf-done-soft); color: var(--tf-done-text); }
  `],
})
export class TaskCardComponent {
  @Input({ required: true }) task!: Task;
  /** Hides edit/delete and shows the status as a label (a task the user can't change). */
  @Input() readonly = false;
  /** Shows delete (owner only); ignored when readonly. */
  @Input() canDelete = true;
  /** Read-only card of a watched task: offers "Stop watching". */
  @Input() canUnwatch = false;
  @Output() statusChange = new EventEmitter<TaskStatus>();
  @Output() edit = new EventEmitter<Task>();
  @Output() remove = new EventEmitter<number>();
  @Output() checklistToggle = new EventEmitter<ChecklistToggle>();
  @Output() unwatch = new EventEmitter<number>();

  readonly statuses = TASK_STATUSES;
  readonly labels = STATUS_LABELS;
  expanded = false;

  get progress(): { done: number; total: number; percent: number } {
    return checklistProgress(this.task);
  }

  /** Doesn't bubble, so a clickable card (Team page) doesn't open its details. */
  toggleChecklist(event: Event): void {
    event.stopPropagation();
    this.expanded = !this.expanded;
  }

  get watcherNames(): string {
    return 'Watched by ' + this.task.watchers.map((w) => w.fullName).join(', ');
  }

  get isOverdue(): boolean {
    return isOverdue(this.task);
  }
}
