import { Component, OnInit } from '@angular/core';
import { Router } from '@angular/router';
import { ApiService } from 'src/app/services/api.service';
import { GlobalService } from 'src/app/services/global.service';

@Component({
  selector: 'app-edit-user',
  standalone: false,
  templateUrl: './edit-user.component.html',
  styleUrls: ['./edit-user.component.css'],
})
export class EditUserComponent {
  readonly mode = localStorage.getItem('mp.mode') || 'System';
  readonly accent = localStorage.getItem('mp.appearance') || '0';
  user: any = {};

  isLoading: boolean = false;

  constructor(
    public gs: GlobalService,
    private api: ApiService,
    private router: Router,
  ) {}

  ngOnInit() {
    this.gs.user$.subscribe((response: any) => {
      const userName = response?.userName || sessionStorage.getItem('userName');
      if (userName) {
        this.getUserByUserName(userName);
      }
    });
  }

  getUserByUserName(userName: string) {
    const route = `user/get_user/${userName}`;
    this.isLoading = true;
    this.api.get(route).subscribe({
      next: (response) => {
        this.user = response;
        this.isLoading = false;
      },
      error: (err) => {
        this.gs.showMessage('error', 'Could not load your account.');
        this.isLoading = false;
      },
    });
  }

  saveUser() {
    const userName = this.user?.userName || sessionStorage.getItem('userName');
    const route = `user/update_user/${userName}`;
    if (this.isLoading) return;
    this.isLoading = true;
    this.api.update(route, this.user).subscribe({
      next: () => {
        this.isLoading = false;
        this.gs.showMessage('success', 'Account changes saved');
      },
      error: (error) => {
        this.isLoading = false;
        this.gs.showMessage('error', 'Unable to save changes. Check your details and try again.');
      },
    });
  }
  viewOut() {
    this.router.navigate(['viewUser']);
  }

  goBack() {
    this.router.navigate(['/candidate/view-account']);
  }
}
