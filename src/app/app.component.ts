import { Component } from '@angular/core';
import { Router } from '@angular/router';
import { DeviceServiceService } from './services/device.service.service';
import { GlobalService } from './services/global.service';
@Component({
  standalone: false, 
  selector: 'app-root',
  templateUrl: './app.component.html',
  styleUrl: './app.component.css',
})
export class AppComponent {
  title = 'make-profile';
  

  constructor(private router: Router,private deviceServiceService:DeviceServiceService,private gs:GlobalService) {}

  ngOnInit() {
    const [route, query] = window.location.hash.slice(1).split('?', 2);
    const oauth = new URLSearchParams(query);
    const token = oauth.get('token');
    const name = oauth.get('userName');
    const id = oauth.get('userId');
    if (token && name && id && /^\d+$/.test(id)) {
      sessionStorage.setItem('token', token);
      sessionStorage.setItem('userName', name);
      sessionStorage.setItem('userId', id);
      sessionStorage.setItem('authType', 'google');
      window.history.replaceState(window.history.state, '', window.location.pathname + window.location.search + '#' + route);
    }
    this.gs.loadData();
  }

}
